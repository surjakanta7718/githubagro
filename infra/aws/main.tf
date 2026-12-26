locals {
  tags = { Project = "AgroConnect", Environment = "staging", ManagedBy = "Terraform" }
}
resource "aws_ecr_repository" "images" {
  for_each             = toset(["app", "pricing"])
  name                 = "${var.name}-${each.key}"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration {
    scan_on_push = true
  }
  encryption_configuration {
    encryption_type = "AES256"
  }
  tags = local.tags
}
resource "aws_cloudwatch_log_group" "app" {
  name              = "/ecs/${var.name}"
  retention_in_days = 30
  tags              = local.tags
}
resource "aws_ecs_cluster" "app" {
  name = var.name
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
  tags = local.tags
}
resource "aws_security_group" "alb" {
  name_prefix = "${var.name}-alb-"
  vpc_id      = var.vpc_id
  tags        = local.tags
}
resource "aws_security_group" "tasks" {
  name_prefix = "${var.name}-tasks-"
  vpc_id      = var.vpc_id
  tags        = local.tags
}
resource "aws_vpc_security_group_ingress_rule" "https" {
  for_each          = toset(var.allowed_client_cidrs)
  security_group_id = aws_security_group.alb.id
  cidr_ipv4         = each.value
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}
resource "aws_vpc_security_group_egress_rule" "alb_tasks" {
  security_group_id            = aws_security_group.alb.id
  referenced_security_group_id = aws_security_group.tasks.id
  ip_protocol                  = "tcp"
  from_port                    = 5050
  to_port                      = 5050
}
resource "aws_vpc_security_group_ingress_rule" "tasks_alb" {
  security_group_id            = aws_security_group.tasks.id
  referenced_security_group_id = aws_security_group.alb.id
  ip_protocol                  = "tcp"
  from_port                    = 5050
  to_port                      = 5050
}
resource "aws_vpc_security_group_egress_rule" "tasks_out" {
  security_group_id = aws_security_group.tasks.id
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}
resource "aws_lb" "app" {
  name               = var.name
  internal           = false
  load_balancer_type = "application"
  subnets            = var.public_subnet_ids
  security_groups    = [aws_security_group.alb.id]
  idle_timeout       = 180
  tags               = local.tags
}
resource "aws_lb_target_group" "app" {
  name        = var.name
  port        = 5050
  protocol    = "HTTP"
  target_type = "ip"
  vpc_id      = var.vpc_id
  health_check {
    path                = "/health/ready"
    matcher             = "200"
    interval            = 30
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
  tags = local.tags
}
resource "aws_lb_listener" "https" {
  load_balancer_arn = aws_lb.app.arn
  port              = 443
  protocol          = "HTTPS"
  certificate_arn   = var.certificate_arn
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.app.arn
  }
}
data "aws_iam_policy_document" "assume_ecs" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}
resource "aws_iam_role" "execution" {
  name               = "${var.name}-execution"
  assume_role_policy = data.aws_iam_policy_document.assume_ecs.json
  tags               = local.tags
}
resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
resource "aws_iam_role_policy" "secrets" {
  name = "read-staging-secret"
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = concat([
      { Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = var.secret_arn }
      ], var.secret_kms_key_arn == null ? [] : [
      { Effect = "Allow", Action = ["kms:Decrypt"], Resource = var.secret_kms_key_arn }
    ])
  })
}
resource "aws_ecs_task_definition" "app" {
  count                    = var.enable_service ? 1 : 0
  family                   = var.name
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "1024"
  memory                   = "3072"
  execution_role_arn       = aws_iam_role.execution.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }
  lifecycle {
    precondition {
      condition     = can(regex("^sha256:[a-f0-9]{64}$", var.app_image_digest)) && can(regex("^sha256:[a-f0-9]{64}$", var.pricing_image_digest))
      error_message = "Service requires two reviewed immutable image digests."
    }
  }
  container_definitions = jsonencode([
    {
      name = "pricing", image = "${aws_ecr_repository.images["pricing"].repository_url}@${var.pricing_image_digest}", essential = true,
      cpu = 384, memory = 1024,
      healthCheck = { command = ["CMD-SHELL", "python -c \"import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health',timeout=3)\""], interval = 30, timeout = 5, retries = 3, startPeriod = 20 },
      logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.app.name, awslogs-region = var.region, awslogs-stream-prefix = "pricing" } }
    },
    {
      name = "app", image = "${aws_ecr_repository.images["app"].repository_url}@${var.app_image_digest}", essential = true,
      cpu = 640, memory = 2048,
      portMappings = [{ containerPort = 5050, protocol = "tcp" }],
      dependsOn = [{ containerName = "pricing", condition = "HEALTHY" }],
      environment = [
        { name = "NODE_ENV", value = "production" },
        { name = "PORT", value = "5050" },
        { name = "BOOTSTRAP_ADMIN", value = "false" },
        { name = "TRUST_PROXY_HOPS", value = "1" },
        { name = "CORS_ORIGINS", value = var.origin },
        { name = "PRICING_SERVICE_URL", value = "http://127.0.0.1:8000" }
      ],
      secrets = [for key in ["MONGODB_URI", "JWT_SECRET", "OTP_SECRET"] : { name = key, valueFrom = "${var.secret_arn}:${key}::" }],
      healthCheck = { command = ["CMD-SHELL", "wget -q --spider http://127.0.0.1:5050/health/ready || exit 1"], interval = 30, timeout = 5, retries = 3, startPeriod = 30 },
      stopTimeout = 30,
      logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.app.name, awslogs-region = var.region, awslogs-stream-prefix = "app" } }
    }
  ])
  tags = local.tags
}
resource "aws_ecs_service" "app" {
  count                              = var.enable_service ? 1 : 0
  name                               = var.name
  cluster                            = aws_ecs_cluster.app.id
  task_definition                    = aws_ecs_task_definition.app[0].arn
  desired_count                      = var.desired_count
  lifecycle {
    ignore_changes = [desired_count]
  }
  launch_type                        = "FARGATE"
  platform_version                   = "1.4.0"
  health_check_grace_period_seconds = 90
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets          = var.private_subnet_ids
    security_groups  = [aws_security_group.tasks.id]
    assign_public_ip = false
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.app.arn
    container_name   = "app"
    container_port   = 5050
  }
  depends_on = [aws_lb_listener.https, aws_iam_role_policy_attachment.execution, aws_iam_role_policy.secrets]
  tags       = local.tags
}

variable "enable_worker" {
  type = bool
  default = false
}
variable "worker_secret_arn" {
  type = string
  default = ""
}
variable "alarm_topic_arn" {
  type = string
  default = ""
}
resource "aws_appautoscaling_target" "app" {
  count = var.enable_service ? 1 : 0
  min_capacity = 1
  max_capacity = 4
  resource_id = "service/${aws_ecs_cluster.app.name}/${aws_ecs_service.app[0].name}"
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace = "ecs"
}
resource "aws_appautoscaling_policy" "cpu" {
  count = var.enable_service ? 1 : 0
  name = "${var.name}-cpu"
  policy_type = "TargetTrackingScaling"
  resource_id = aws_appautoscaling_target.app[0].resource_id
  scalable_dimension = aws_appautoscaling_target.app[0].scalable_dimension
  service_namespace = aws_appautoscaling_target.app[0].service_namespace
  target_tracking_scaling_policy_configuration {
    target_value = 65
    scale_in_cooldown = 300
    scale_out_cooldown = 60
    predefined_metric_specification {
      predefined_metric_type = "ECSServiceAverageCPUUtilization"
    }
  }
}
resource "aws_cloudwatch_metric_alarm" "unhealthy" {
  count = var.enable_service ? 1 : 0
  alarm_name = "${var.name}-no-healthy-targets"
  namespace = "AWS/ApplicationELB"
  metric_name = "HealthyHostCount"
  statistic = "Minimum"
  period = 60
  evaluation_periods = 3
  threshold = 1
  comparison_operator = "LessThanThreshold"
  treat_missing_data = "breaching"
  dimensions = { LoadBalancer = aws_lb.app.arn_suffix, TargetGroup = aws_lb_target_group.app.arn_suffix }
  alarm_actions = var.alarm_topic_arn == "" ? [] : [var.alarm_topic_arn]
}
resource "aws_cloudwatch_metric_alarm" "errors" {
  count = var.enable_service ? 1 : 0
  alarm_name = "${var.name}-target-errors"
  namespace = "AWS/ApplicationELB"
  metric_name = "HTTPCode_Target_5XX_Count"
  statistic = "Sum"
  period = 60
  evaluation_periods = 3
  threshold = 5
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data = "notBreaching"
  dimensions = { LoadBalancer = aws_lb.app.arn_suffix, TargetGroup = aws_lb_target_group.app.arn_suffix }
  alarm_actions = var.alarm_topic_arn == "" ? [] : [var.alarm_topic_arn]
}
resource "aws_iam_role" "worker_execution" {
  count = var.enable_worker ? 1 : 0
  name = "${var.name}-worker-execution"
  assume_role_policy = data.aws_iam_policy_document.assume_ecs.json
  tags = local.tags
}
resource "aws_iam_role_policy_attachment" "worker_execution" {
  count = var.enable_worker ? 1 : 0
  role = aws_iam_role.worker_execution[0].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
resource "aws_iam_role_policy" "worker_secret" {
  count = var.enable_worker ? 1 : 0
  role = aws_iam_role.worker_execution[0].id
  policy = jsonencode({Version="2012-10-17",Statement=concat([{Effect="Allow",Action=["secretsmanager:GetSecretValue"],Resource=var.worker_secret_arn}],var.secret_kms_key_arn==null?[]:[{Effect="Allow",Action=["kms:Decrypt"],Resource=var.secret_kms_key_arn}])})
}
resource "aws_security_group" "worker" {
  count = var.enable_worker ? 1 : 0
  name_prefix = "${var.name}-worker-"
  vpc_id = var.vpc_id
  tags = local.tags
}
resource "aws_vpc_security_group_egress_rule" "worker" {
  count = var.enable_worker ? 1 : 0
  security_group_id = aws_security_group.worker[0].id
  cidr_ipv4 = "0.0.0.0/0"
  ip_protocol = "-1"
}
resource "aws_ecs_task_definition" "worker" {
  count = var.enable_worker ? 1 : 0
  family = "${var.name}-worker"
  network_mode = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu = "256"
  memory = "512"
  execution_role_arn = aws_iam_role.worker_execution[0].arn
  lifecycle {
    precondition {
      condition = var.enable_service && var.worker_secret_arn != "" && can(regex("^sha256:[a-f0-9]{64}$",var.app_image_digest))
      error_message = "Worker requires enabled staging service, separate secret and reviewed app digest."
    }
  }
  container_definitions = jsonencode([{
    name="market-worker", image="${aws_ecr_repository.images["app"].repository_url}@${var.app_image_digest}", essential=true,
    command=["node","workers/marketImportWorker.js"],
    environment=[{name="MARKET_IMPORT_MAX_PAGES",value="20"}],
    secrets=[for k in ["MONGODB_URI","OGD_API_KEY","OGD_RESOURCE_ID"]:{name=k,valueFrom="${var.worker_secret_arn}:${k}::"}],
    stopTimeout=120,
    logConfiguration={logDriver="awslogs",options={awslogs-group=aws_cloudwatch_log_group.app.name,awslogs-region=var.region,awslogs-stream-prefix="worker"}}
  }])
}
resource "aws_ecs_service" "worker" {
  count = var.enable_worker ? 1 : 0
  name = "${var.name}-worker"
  cluster = aws_ecs_cluster.app.id
  task_definition = aws_ecs_task_definition.worker[0].arn
  desired_count = 1
  launch_type = "FARGATE"
  platform_version = "1.4.0"
  deployment_circuit_breaker {
    enable = true
    rollback = true
  }
  network_configuration {
    subnets = var.private_subnet_ids
    security_groups = [aws_security_group.worker[0].id]
    assign_public_ip = false
  }
  depends_on = [aws_iam_role_policy_attachment.worker_execution,aws_iam_role_policy.worker_secret]
}

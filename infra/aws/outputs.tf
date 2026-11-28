output "load_balancer_dns" {
  value = aws_lb.app.dns_name
}
output "repositories" {
  value = { for k, v in aws_ecr_repository.images : k => v.repository_url }
}
output "cluster_name" {
  value = aws_ecs_cluster.app.name
}

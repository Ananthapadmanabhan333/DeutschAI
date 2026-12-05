output "cloudfront_domain_name" {
  description = "Point the web, api and admin domains here."
  value       = module.edge.distribution_domain_name
}

output "cloudfront_distribution_id" {
  value = module.edge.distribution_id
}

output "alb_dns_name" {
  description = "Point origin_domain (CNAME) here."
  value       = module.alb.dns_name
}

output "ecr_repositories" {
  value = module.ecr.repository_urls
}

output "deploy_role_arn" {
  description = "AWS_DEPLOY_ROLE_ARN for the GitHub environment."
  value       = module.github_oidc.role_arn
}

output "cluster_name" {
  value = aws_ecs_cluster.this.name
}

output "services" {
  description = "ECS service names, keyed as the deploy workflow expects."
  value = {
    api       = module.api.service_name
    scheduler = module.scheduler.service_name
    web       = module.web.service_name
    admin     = module.admin.service_name
  }
}

output "migration_task_family" {
  value = module.migrate.task_definition_family
}

output "task_network" {
  description = "Subnets and security group for one-off tasks (aws ecs run-task)."
  value = {
    subnets         = module.network.private_subnet_ids
    security_groups = [aws_security_group.worker.id]
  }
}

output "secret_names" {
  description = "Secrets to fill before the first deploy."
  value       = [for s in aws_secretsmanager_secret.api : s.name]
}

output "nat_public_ips" {
  value = module.network.nat_public_ips
}

output "alarm_topic_arn" {
  value = module.monitoring.alarm_topic_arn
}

output "buckets" {
  value = {
    media      = module.storage.media_bucket
    recordings = module.storage.recordings_bucket
    backups    = module.storage.backup_bucket
  }
}

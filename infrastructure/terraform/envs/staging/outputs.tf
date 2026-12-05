output "stack" {
  value = {
    cloudfront_domain_name     = module.stack.cloudfront_domain_name
    cloudfront_distribution_id = module.stack.cloudfront_distribution_id
    alb_dns_name               = module.stack.alb_dns_name
    ecr_repositories           = module.stack.ecr_repositories
    deploy_role_arn            = module.stack.deploy_role_arn
    cluster_name               = module.stack.cluster_name
    services                   = module.stack.services
    migration_task_family      = module.stack.migration_task_family
    task_network               = module.stack.task_network
    secret_names               = module.stack.secret_names
    nat_public_ips             = module.stack.nat_public_ips
    alarm_topic_arn            = module.stack.alarm_topic_arn
    buckets                    = module.stack.buckets
  }
}

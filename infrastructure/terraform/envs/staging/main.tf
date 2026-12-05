# Staging: the production modules at smaller sizes, two zones and one NAT gateway. Used for
# the load test, security test and the beta's release candidates.

module "stack" {
  source = "../../modules/stack"
  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  environment                = "staging"
  web_domain                 = var.web_domain
  api_domain                 = var.api_domain
  admin_domain               = var.admin_domain
  origin_domain              = var.origin_domain
  alb_certificate_arn        = var.alb_certificate_arn
  cloudfront_certificate_arn = var.cloudfront_certificate_arn
  supabase_url               = var.supabase_url
  github_repository          = var.github_repository
  create_oidc_provider       = var.create_oidc_provider
  image_tag                  = var.image_tag
  admin_allowed_cidrs        = var.admin_allowed_cidrs
  alarm_emails               = var.alarm_emails
  api_environment            = var.api_environment
  web_environment            = var.web_environment
  ecr_pull_account_ids       = var.ecr_pull_account_ids

  billing_web_provider = "sandbox"
  az_count             = 2
  single_nat_gateway   = true
  redis_node_type      = "cache.t4g.micro"
  redis_replicas       = 0
  force_destroy        = true
  deletion_protection  = false
  log_retention_days   = 14

  sizes = {
    api       = { cpu = 1024, memory = 2048, min = 1, max = 3 }
    scheduler = { cpu = 512, memory = 1024, min = 1, max = 1 }
    web       = { cpu = 512, memory = 1024, min = 1, max = 2 }
    admin     = { cpu = 256, memory = 512, min = 1, max = 1 }
    migrate   = { cpu = 512, memory = 1024, min = 0, max = 0 }
  }
}

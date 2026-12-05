# Production: three zones, a NAT gateway per zone, Redis with a replica and failover, Razorpay
# for web payments. Sizes follow docs/SYSTEM_ARCHITECTURE.md 10.2; revisit after the staging
# load test (docs/PERFORMANCE.md).

module "stack" {
  source = "../../modules/stack"
  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  environment                      = "production"
  web_domain                       = var.web_domain
  api_domain                       = var.api_domain
  admin_domain                     = var.admin_domain
  origin_domain                    = var.origin_domain
  alb_certificate_arn              = var.alb_certificate_arn
  cloudfront_certificate_arn       = var.cloudfront_certificate_arn
  supabase_url                     = var.supabase_url
  github_repository                = var.github_repository
  create_oidc_provider             = var.create_oidc_provider
  image_tag                        = var.image_tag
  admin_allowed_cidrs              = var.admin_allowed_cidrs
  alarm_emails                     = var.alarm_emails
  api_environment                  = var.api_environment
  web_environment                  = var.web_environment
  promote_from_ecr_repository_arns = var.promote_from_ecr_repository_arns

  billing_web_provider = "razorpay"
  az_count             = 3
  single_nat_gateway   = false
  redis_node_type      = "cache.t4g.small"
  redis_replicas       = 1
  force_destroy        = false
  deletion_protection  = true
  log_retention_days   = 90

  # Production also needs the Razorpay and RevenueCat secrets. S3 access comes from the task
  # role (DEUTSCHAI_OBJECT_STORE=s3), so no static keys.
  api_secret_names = [
    "DEUTSCHAI_DATABASE_URL",
    "DEUTSCHAI_AI_PSEUDONYM_KEY",
    "DEUTSCHAI_MEDIA_SIGNING_KEY",
    "DEUTSCHAI_GEMINI_API_KEY",
    "DEUTSCHAI_OPENAI_API_KEY",
    "DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY",
    "DEUTSCHAI_RAZORPAY_KEY_ID",
    "DEUTSCHAI_RAZORPAY_KEY_SECRET",
    "DEUTSCHAI_RAZORPAY_WEBHOOK_SECRET",
    "DEUTSCHAI_REVENUECAT_WEBHOOK_AUTH",
  ]

  sizes = {
    api       = { cpu = 1024, memory = 2048, min = 3, max = 20 }
    scheduler = { cpu = 512, memory = 1024, min = 1, max = 1 }
    web       = { cpu = 512, memory = 1024, min = 2, max = 8 }
    admin     = { cpu = 256, memory = 512, min = 2, max = 2 }
    migrate   = { cpu = 512, memory = 1024, min = 0, max = 0 }
  }
}

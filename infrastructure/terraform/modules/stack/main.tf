# One DeutschAI environment on AWS (docs/DEPLOYMENT.md): network, storage, Redis, image
# repositories, ECS services (api, scheduler, web, admin) and the migration task, the ALB,
# CloudFront with WAF, alarms and the GitHub deploy role. Postgres and Auth are Supabase.

locals {
  name = "${var.project}-${var.environment}"
  tags = {
    Project     = var.project
    Environment = var.environment
    ManagedBy   = "terraform"
  }
  image      = { for k, url in module.ecr.repository_urls : k => "${url}:${var.image_tag}" }
  namespace  = "${local.name}.internal"
  api_url_in = "http://api.${local.namespace}:8000"
  web_url    = "https://${var.web_domain}"
  admin_url  = "https://${var.admin_domain}"

  api_environment = merge(
    {
      DEUTSCHAI_ENVIRONMENT               = var.environment
      DEUTSCHAI_LOG_FORMAT                = "json"
      DEUTSCHAI_SUPABASE_URL              = var.supabase_url
      DEUTSCHAI_REDIS_URL                 = module.redis.url
      DEUTSCHAI_S3_REGION                 = "ap-south-1"
      DEUTSCHAI_OBJECT_STORE              = "s3" # task role credentials, no static keys
      DEUTSCHAI_CLIENT_IP_HEADER          = "cloudfront-viewer-address"
      DEUTSCHAI_S3_SERVER_SIDE_ENCRYPTION = "aws:kms"
      DEUTSCHAI_SPEECH_BUCKET             = module.storage.recordings_bucket
      DEUTSCHAI_CONTENT_AUDIO_BUCKET      = module.storage.media_bucket
      # The image runs as a non-root user without a writable /app; the speech model downloads
      # here on first use.
      DEUTSCHAI_SPEECH_WHISPER_DIR   = "/tmp/whisper"
      DEUTSCHAI_CORS_ALLOWED_ORIGINS = "${local.web_url},${local.admin_url}"
      DEUTSCHAI_WEB_APP_URL          = local.web_url
      DEUTSCHAI_BILLING_WEB_PROVIDER = var.billing_web_provider
    },
    var.api_environment,
  )

  api_secrets = { for n in var.api_secret_names : n => aws_secretsmanager_secret.api[n].arn }

  web_environment = merge(
    {
      APP_ENV          = var.environment
      LOG_FORMAT       = "json"
      LOG_LEVEL        = "info"
      API_INTERNAL_URL = local.api_url_in
      HOSTNAME         = "0.0.0.0"
    },
    var.web_environment,
  )

  # uvicorn trusts X-Forwarded-* only from inside the VPC, that is from the ALB
  # (docs/SECURITY.md F-04).
  api_command = [
    "uvicorn", "--factory", "deutschai.main:create_app", "--host", "0.0.0.0", "--port", "8000",
    "--proxy-headers", "--forwarded-allow-ips", module.network.cidr_block, "--no-access-log",
  ]
}

module "network" {
  source             = "../network"
  name               = local.name
  az_count           = var.az_count
  single_nat_gateway = var.single_nat_gateway
  tags               = local.tags
}

module "storage" {
  source        = "../storage"
  name          = local.name
  force_destroy = var.force_destroy
  tags          = local.tags
}

module "ecr" {
  source           = "../ecr"
  name             = local.name
  kms_key_arn      = module.storage.data_key_arn
  pull_account_ids = var.ecr_pull_account_ids
  tags             = local.tags
}

module "redis" {
  source                    = "../redis"
  name                      = local.name
  vpc_id                    = module.network.vpc_id
  subnet_ids                = module.network.private_subnet_ids
  client_security_group_ids = [aws_security_group.api.id, aws_security_group.worker.id]
  node_type                 = var.redis_node_type
  replicas                  = var.redis_replicas
  kms_key_arn               = module.storage.data_key_arn
  tags                      = local.tags
}

module "alb" {
  source              = "../alb"
  name                = local.name
  vpc_id              = module.network.vpc_id
  subnet_ids          = module.network.public_subnet_ids
  certificate_arn     = var.alb_certificate_arn
  api_domain          = var.api_domain
  admin_domain        = var.admin_domain
  deletion_protection = var.deletion_protection
  tags                = local.tags
}

module "edge" {
  source = "../edge"
  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }
  name                 = local.name
  web_domain           = var.web_domain
  api_domain           = var.api_domain
  admin_domain         = var.admin_domain
  origin_domain        = var.origin_domain
  certificate_arn      = var.cloudfront_certificate_arn
  rate_limit_per_5_min = var.waf_rate_limit_per_5_min
  admin_allowed_cidrs  = var.admin_allowed_cidrs
  tags                 = local.tags
}

# --- Secrets (names only; values are set outside Terraform) --------------------------------

resource "aws_secretsmanager_secret" "api" {
  for_each = toset(var.api_secret_names)

  name                    = "${var.project}/${var.environment}/${each.value}"
  kms_key_id              = module.storage.data_key_arn
  recovery_window_in_days = 7
  tags                    = local.tags
}

# --- Security groups ------------------------------------------------------------------------

resource "aws_security_group" "api" {
  name        = "${local.name}-api"
  description = "API tasks: from the ALB and the web servers"
  vpc_id      = module.network.vpc_id
  tags        = local.tags
}

resource "aws_security_group" "web" {
  name        = "${local.name}-web"
  description = "Web and admin tasks: from the ALB"
  vpc_id      = module.network.vpc_id
  tags        = local.tags
}

resource "aws_security_group" "worker" {
  name        = "${local.name}-worker"
  description = "Scheduler and one-off tasks: no inbound traffic"
  vpc_id      = module.network.vpc_id
  tags        = local.tags
}

resource "aws_vpc_security_group_ingress_rule" "api_from_alb" {
  security_group_id            = aws_security_group.api.id
  referenced_security_group_id = module.alb.security_group_id
  ip_protocol                  = "tcp"
  from_port                    = 8000
  to_port                      = 8000
}

resource "aws_vpc_security_group_ingress_rule" "api_from_web" {
  security_group_id            = aws_security_group.api.id
  referenced_security_group_id = aws_security_group.web.id
  ip_protocol                  = "tcp"
  from_port                    = 8000
  to_port                      = 8000
}

resource "aws_vpc_security_group_ingress_rule" "web_from_alb" {
  security_group_id            = aws_security_group.web.id
  referenced_security_group_id = module.alb.security_group_id
  ip_protocol                  = "tcp"
  from_port                    = 3000
  to_port                      = 3001
}

resource "aws_vpc_security_group_egress_rule" "all" {
  for_each = {
    api    = aws_security_group.api.id
    web    = aws_security_group.web.id
    worker = aws_security_group.worker.id
  }
  security_group_id = each.value
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}

# --- Private DNS so the web servers call the API inside the VPC ------------------------------

resource "aws_service_discovery_private_dns_namespace" "this" {
  name = local.namespace
  vpc  = module.network.vpc_id
  tags = local.tags
}

resource "aws_service_discovery_service" "api" {
  name = "api"

  dns_config {
    namespace_id   = aws_service_discovery_private_dns_namespace.this.id
    routing_policy = "MULTIVALUE"
    dns_records {
      type = "A"
      ttl  = 10
    }
  }

  tags = local.tags
}

# --- Cluster and services ---------------------------------------------------------------

resource "aws_ecs_cluster" "this" {
  name = local.name

  setting {
    name  = "containerInsights"
    value = "enabled"
  }

  tags = local.tags
}

module "api" {
  source               = "../ecs_service"
  name                 = "${local.name}-api"
  container_name       = "api"
  cluster_arn          = aws_ecs_cluster.this.arn
  image                = local.image["api"]
  command              = local.api_command
  cpu                  = var.sizes["api"].cpu
  memory               = var.sizes["api"].memory
  container_port       = 8000
  environment          = local.api_environment
  secrets              = local.api_secrets
  execution_role_arn   = aws_iam_role.execution.arn
  task_role_arn        = aws_iam_role.api.arn
  health_check_command = "python -c \"import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health/live', timeout=2)\""
  desired_count        = var.sizes["api"].min
  autoscaling          = { min = var.sizes["api"].min, max = var.sizes["api"].max, cpu_target = 60 }
  subnet_ids           = module.network.private_subnet_ids
  security_group_ids   = [aws_security_group.api.id]
  target_group_arn     = module.alb.target_group_arns["api"]
  service_registry_arn = aws_service_discovery_service.api.arn
  log_retention_days   = var.log_retention_days
  tags                 = local.tags
}

module "scheduler" {
  source             = "../ecs_service"
  name               = "${local.name}-scheduler"
  container_name     = "scheduler"
  cluster_arn        = aws_ecs_cluster.this.arn
  image              = local.image["api"]
  command            = ["python", "-m", "deutschai.scheduler"]
  cpu                = var.sizes["scheduler"].cpu
  memory             = var.sizes["scheduler"].memory
  environment        = local.api_environment
  secrets            = local.api_secrets
  execution_role_arn = aws_iam_role.execution.arn
  task_role_arn      = aws_iam_role.api.arn
  desired_count      = 1
  singleton          = true
  subnet_ids         = module.network.private_subnet_ids
  security_group_ids = [aws_security_group.worker.id]
  log_retention_days = var.log_retention_days
  tags               = local.tags
}

module "migrate" {
  source             = "../ecs_service"
  name               = "${local.name}-migrate"
  container_name     = "migrate"
  cluster_arn        = aws_ecs_cluster.this.arn
  image              = local.image["api"]
  command            = ["alembic", "upgrade", "head"]
  cpu                = var.sizes["migrate"].cpu
  memory             = var.sizes["migrate"].memory
  environment        = local.api_environment
  secrets            = local.api_secrets
  execution_role_arn = aws_iam_role.execution.arn
  task_role_arn      = aws_iam_role.app.arn
  create_service     = false
  subnet_ids         = module.network.private_subnet_ids
  security_group_ids = [aws_security_group.worker.id]
  log_retention_days = var.log_retention_days
  tags               = local.tags
}

module "web" {
  source               = "../ecs_service"
  name                 = "${local.name}-web"
  container_name       = "web"
  cluster_arn          = aws_ecs_cluster.this.arn
  image                = local.image["web"]
  cpu                  = var.sizes["web"].cpu
  memory               = var.sizes["web"].memory
  container_port       = 3000
  environment          = merge(local.web_environment, { PORT = "3000" })
  execution_role_arn   = aws_iam_role.execution.arn
  task_role_arn        = aws_iam_role.app.arn
  health_check_command = "node -e \"fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))\""
  desired_count        = var.sizes["web"].min
  autoscaling          = { min = var.sizes["web"].min, max = var.sizes["web"].max, cpu_target = 60 }
  subnet_ids           = module.network.private_subnet_ids
  security_group_ids   = [aws_security_group.web.id]
  target_group_arn     = module.alb.target_group_arns["web"]
  log_retention_days   = var.log_retention_days
  tags                 = local.tags
}

module "admin" {
  source               = "../ecs_service"
  name                 = "${local.name}-admin"
  container_name       = "admin"
  cluster_arn          = aws_ecs_cluster.this.arn
  image                = local.image["admin"]
  cpu                  = var.sizes["admin"].cpu
  memory               = var.sizes["admin"].memory
  container_port       = 3001
  environment          = merge(local.web_environment, { PORT = "3001" })
  execution_role_arn   = aws_iam_role.execution.arn
  task_role_arn        = aws_iam_role.app.arn
  health_check_command = "node -e \"fetch('http://127.0.0.1:3001/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))\""
  desired_count        = var.sizes["admin"].min
  autoscaling          = { min = var.sizes["admin"].min, max = var.sizes["admin"].max, cpu_target = 60 }
  subnet_ids           = module.network.private_subnet_ids
  security_group_ids   = [aws_security_group.web.id]
  target_group_arn     = module.alb.target_group_arns["admin"]
  log_retention_days   = var.log_retention_days
  tags                 = local.tags
}

module "monitoring" {
  source                     = "../monitoring"
  name                       = local.name
  alb_arn_suffix             = module.alb.arn_suffix
  target_group_arn_suffixes  = module.alb.target_group_arn_suffixes
  cluster_name               = aws_ecs_cluster.this.name
  redis_replication_group_id = module.redis.replication_group_id
  alarm_emails               = var.alarm_emails
  service_names = {
    api       = module.api.service_name
    scheduler = module.scheduler.service_name
    web       = module.web.service_name
    admin     = module.admin.service_name
  }
  tags = local.tags
}

module "github_oidc" {
  source                     = "../github_oidc"
  name                       = local.name
  github_repository          = var.github_repository
  github_environment         = var.environment
  create_oidc_provider       = var.create_oidc_provider
  ecr_repository_arns        = module.ecr.repository_arns
  source_ecr_repository_arns = var.promote_from_ecr_repository_arns
  cluster_arn                = aws_ecs_cluster.this.arn
  pass_role_arns             = [aws_iam_role.execution.arn, aws_iam_role.api.arn, aws_iam_role.app.arn]
  tags                       = local.tags
}

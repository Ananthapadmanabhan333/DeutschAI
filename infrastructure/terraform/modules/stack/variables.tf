variable "environment" {
  description = "staging or production (also DEUTSCHAI_ENVIRONMENT and APP_ENV)."
  type        = string

  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "environment must be staging or production."
  }
}

variable "project" {
  type    = string
  default = "deutschai"
}

# --- Domains and certificates ---------------------------------------------------------------

variable "web_domain" {
  description = "Learner web app, for example app.example.com."
  type        = string
}

variable "api_domain" {
  type = string
}

variable "admin_domain" {
  type = string
}

variable "origin_domain" {
  description = "Name CloudFront uses to reach the ALB (CNAME to the ALB's DNS name)."
  type        = string
}

variable "alb_certificate_arn" {
  description = "ACM certificate in ap-south-1 for origin_domain."
  type        = string
}

variable "cloudfront_certificate_arn" {
  description = "ACM certificate in us-east-1 for the web, api and admin domains."
  type        = string
}

# --- External services ----------------------------------------------------------------------

variable "supabase_url" {
  description = "Supabase project URL (Postgres connection string goes into Secrets Manager)."
  type        = string
}

variable "billing_web_provider" {
  description = "sandbox (staging only) or razorpay."
  type        = string
  default     = "sandbox"
}

variable "api_secret_names" {
  description = "API environment variables read from Secrets Manager. Terraform creates empty secrets; fill each value before the first deploy."
  type        = list(string)
  default = [
    "DEUTSCHAI_DATABASE_URL",
    "DEUTSCHAI_AI_PSEUDONYM_KEY",
    "DEUTSCHAI_MEDIA_SIGNING_KEY",
    "DEUTSCHAI_GEMINI_API_KEY",
    "DEUTSCHAI_OPENAI_API_KEY",
    "DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY",
    "DEUTSCHAI_BILLING_SANDBOX_SECRET",
  ]
}

variable "api_environment" {
  description = "Extra plain (non-secret) API settings, for example DEUTSCHAI_SENTRY_DSN or feature switches."
  type        = map(string)
  default     = {}
}

variable "web_environment" {
  description = "Extra runtime settings for the web and admin servers."
  type        = map(string)
  default     = {}
}

# --- Images ---------------------------------------------------------------------------------

variable "image_tag" {
  description = "Image tag the services start with (a commit SHA pushed during bootstrap). Later deploys go through the workflow; Terraform ignores image changes."
  type        = string
}

# --- Sizes ----------------------------------------------------------------------------------

variable "sizes" {
  description = "Fargate size and task counts per service."
  type = map(object({
    cpu    = number
    memory = number
    min    = number
    max    = number
  }))
  default = {
    api       = { cpu = 1024, memory = 2048, min = 2, max = 6 }
    scheduler = { cpu = 512, memory = 1024, min = 1, max = 1 }
    web       = { cpu = 512, memory = 1024, min = 2, max = 4 }
    admin     = { cpu = 256, memory = 512, min = 1, max = 2 }
    migrate   = { cpu = 512, memory = 1024, min = 0, max = 0 }
  }
}

variable "az_count" {
  type    = number
  default = 3
}

variable "single_nat_gateway" {
  type    = bool
  default = false
}

variable "redis_node_type" {
  type    = string
  default = "cache.t4g.small"
}

variable "redis_replicas" {
  type    = number
  default = 1
}

# --- Delivery, edge, alarms -----------------------------------------------------------------

variable "github_repository" {
  description = "owner/name allowed to deploy through OIDC."
  type        = string
}

variable "ecr_pull_account_ids" {
  description = "Accounts allowed to pull this environment's images (set on staging: the production account ID)."
  type        = list(string)
  default     = []
}

variable "promote_from_ecr_repository_arns" {
  description = "Staging repositories the production deploy role may copy images from."
  type        = list(string)
  default     = []
}

variable "create_oidc_provider" {
  type    = bool
  default = true
}

variable "admin_allowed_cidrs" {
  type    = list(string)
  default = []
}

variable "waf_rate_limit_per_5_min" {
  type    = number
  default = 3000
}

variable "alarm_emails" {
  type    = list(string)
  default = []
}

variable "log_retention_days" {
  type    = number
  default = 30
}

variable "force_destroy" {
  description = "Let terraform destroy empty buckets (staging only)."
  type        = bool
  default     = false
}

variable "deletion_protection" {
  type    = bool
  default = true
}

variable "web_domain" {
  type = string
}

variable "api_domain" {
  type = string
}

variable "admin_domain" {
  type = string
}

variable "origin_domain" {
  type = string
}

variable "alb_certificate_arn" {
  type = string
}

variable "cloudfront_certificate_arn" {
  type = string
}

variable "supabase_url" {
  type = string
}

variable "github_repository" {
  type = string
}

variable "image_tag" {
  description = "Commit SHA of the images pushed during bootstrap."
  type        = string
}

variable "create_oidc_provider" {
  type    = bool
  default = true
}

variable "admin_allowed_cidrs" {
  type    = list(string)
  default = []
}

variable "alarm_emails" {
  type    = list(string)
  default = []
}

variable "api_environment" {
  type    = map(string)
  default = {}
}

variable "web_environment" {
  type    = map(string)
  default = {}
}

variable "ecr_pull_account_ids" {
  description = "Production account ID(s) that may pull staging images to promote them."
  type        = list(string)
  default     = []
}

variable "name" {
  type = string
}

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
  description = "Name CloudFront connects to; a CNAME to the ALB, covered by the ALB's certificate."
  type        = string
}

variable "certificate_arn" {
  description = "ACM certificate in us-east-1 covering the web, api and admin domains."
  type        = string
}

variable "rate_limit_per_5_min" {
  description = "Requests per client IP per 5 minutes before the WAF blocks it (an edge backstop; the API has finer per-route limits)."
  type        = number
  default     = 3000
}

variable "admin_allowed_cidrs" {
  description = "If set, only these addresses can reach the admin domain (office or VPN ranges)."
  type        = list(string)
  default     = []
}

variable "price_class" {
  description = "PriceClass_200 includes India edge locations."
  type        = string
  default     = "PriceClass_200"
}

variable "tags" {
  type    = map(string)
  default = {}
}

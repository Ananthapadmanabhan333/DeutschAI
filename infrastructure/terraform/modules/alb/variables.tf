variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  description = "Public subnets."
  type        = list(string)
}

variable "certificate_arn" {
  description = "ACM certificate in this region covering origin_domain (the name CloudFront connects to)."
  type        = string
}

variable "api_domain" {
  type = string
}

variable "admin_domain" {
  type = string
}

variable "deletion_protection" {
  type    = bool
  default = true
}

variable "tags" {
  type    = map(string)
  default = {}
}

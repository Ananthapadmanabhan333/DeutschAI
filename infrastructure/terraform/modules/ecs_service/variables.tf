variable "name" {
  description = "Service name, for example deutschai-staging-api."
  type        = string
}

variable "container_name" {
  description = "Container name inside the task (the deploy workflow swaps its image)."
  type        = string
}

variable "cluster_arn" {
  type = string
}

variable "image" {
  description = "Initial image. Deploys register new task definitions from the workflow, so Terraform ignores later image changes."
  type        = string
}

variable "command" {
  type    = list(string)
  default = null
}

variable "cpu" {
  type = number
}

variable "memory" {
  type = number
}

variable "container_port" {
  type    = number
  default = null
}

variable "environment" {
  type    = map(string)
  default = {}
}

variable "secrets" {
  description = "Environment variable name => Secrets Manager secret ARN."
  type        = map(string)
  default     = {}
}

variable "execution_role_arn" {
  type = string
}

variable "task_role_arn" {
  type = string
}

variable "health_check_command" {
  description = "Container health check (CMD-SHELL form without the prefix); null for none."
  type        = string
  default     = null
}

variable "create_service" {
  description = "false creates only the task definition (one-off tasks such as migrations)."
  type        = bool
  default     = true
}

variable "desired_count" {
  type    = number
  default = 1
}

variable "singleton" {
  description = "Never run two copies, even during a deploy (the scheduler)."
  type        = bool
  default     = false
}

variable "autoscaling" {
  description = "CPU target tracking; null for a fixed count."
  type = object({
    min        = number
    max        = number
    cpu_target = number
  })
  default = null
}

variable "subnet_ids" {
  type = list(string)
}

variable "security_group_ids" {
  type = list(string)
}

variable "target_group_arn" {
  type    = string
  default = null
}

variable "service_registry_arn" {
  description = "Cloud Map service to register tasks in, for private service-to-service calls."
  type        = string
  default     = null
}

variable "log_retention_days" {
  type    = number
  default = 30
}

variable "log_kms_key_arn" {
  type    = string
  default = null
}

variable "tags" {
  type    = map(string)
  default = {}
}

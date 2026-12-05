variable "name" {
  description = "Prefix for resource names, for example deutschai-staging."
  type        = string
}

variable "recording_retention_days" {
  description = "Learner recordings expire after this many days (X-NFR-11; matches DEUTSCHAI_SPEECH_RECORDING_RETENTION_DAYS)."
  type        = number
  default     = 30
}

variable "backup_retention_days" {
  description = "Object Lock retention for logical database dumps."
  type        = number
  default     = 35
}

variable "create_backup_bucket" {
  description = "Create the backup bucket here. The architecture puts it in a separate backup account; set false there and create it with this module in that account."
  type        = bool
  default     = true
}

variable "force_destroy" {
  description = "Allow terraform destroy to empty buckets (staging only; never production)."
  type        = bool
  default     = false
}

variable "tags" {
  type    = map(string)
  default = {}
}

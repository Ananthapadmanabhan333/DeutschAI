output "url" {
  description = "Value for DEUTSCHAI_REDIS_URL (TLS)."
  value       = "rediss://${aws_elasticache_replication_group.this.primary_endpoint_address}:6379/0"
}

output "replication_group_id" {
  value = aws_elasticache_replication_group.this.id
}

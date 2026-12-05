output "media_bucket" {
  value = aws_s3_bucket.this["media"].bucket
}

output "media_bucket_arn" {
  value = aws_s3_bucket.this["media"].arn
}

output "recordings_bucket" {
  value = aws_s3_bucket.this["recordings"].bucket
}

output "recordings_bucket_arn" {
  value = aws_s3_bucket.this["recordings"].arn
}

output "backup_bucket" {
  value = var.create_backup_bucket ? aws_s3_bucket.this["backups"].bucket : null
}

output "data_key_arn" {
  value = aws_kms_key.data.arn
}

output "recordings_key_arn" {
  value = aws_kms_key.recordings.arn
}

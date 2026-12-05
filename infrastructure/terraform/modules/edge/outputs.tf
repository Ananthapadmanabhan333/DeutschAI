output "distribution_domain_name" {
  description = "Point the web, api and admin domains (CNAME or alias) at this name."
  value       = aws_cloudfront_distribution.this.domain_name
}

output "distribution_id" {
  value = aws_cloudfront_distribution.this.id
}

output "web_acl_name" {
  value = aws_wafv2_web_acl.this.name
}

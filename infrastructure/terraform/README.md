# Terraform (not implemented yet)

No Terraform code exists in this repository yet. The planned AWS layout (one account per environment, ECS Fargate services for the API, workers and web apps, CloudFront and WAF, ElastiCache, S3 buckets per data class, KMS, Secrets Manager) is specified in [docs/SYSTEM_ARCHITECTURE.md](../../docs/SYSTEM_ARCHITECTURE.md), section 10, and decided in ADR-005 and ADR-018.

It will be written when the first deployable environment (staging) is needed.

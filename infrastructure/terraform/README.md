# Terraform

AWS infrastructure for staging and production (ADR-005, ADR-018). **Written and validated,
never applied**: see [docs/DEPLOYMENT.md](../../docs/DEPLOYMENT.md) for what it creates, the
first-time setup, deploys and rollback.

```
envs/staging       thin root: small sizes, 2 zones, one NAT gateway
envs/production    thin root: 3 zones, Redis replica, Razorpay
modules/stack      one environment, composed from the modules below
modules/network    VPC, subnets, NAT, VPC endpoints
modules/storage    KMS keys, S3 buckets per data class
modules/ecr        image repositories
modules/redis      ElastiCache (Valkey)
modules/alb        load balancer, host routing
modules/edge       CloudFront and WAF
modules/ecs_service  Fargate task definition and service
modules/monitoring CloudWatch alarms and SNS topic
modules/github_oidc  deploy role for GitHub Actions
```

Check without an AWS account:

```bash
terraform fmt -check -recursive
cd envs/staging && terraform init -backend=false && terraform validate
```

Real `*.tfvars`, `backend.hcl`, state and `.terraform/` are git-ignored; the provider lock
files are committed.

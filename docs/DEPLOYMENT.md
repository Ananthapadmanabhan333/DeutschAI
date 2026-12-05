# Deployment

How DeutschAI runs on AWS (ADR-005, ADR-017, ADR-018; docs/SYSTEM_ARCHITECTURE.md section
10): Terraform in `infrastructure/terraform`, images from `backend/Dockerfile`,
`apps/web/Dockerfile` and `apps/admin/Dockerfile`, and the GitHub Actions workflow
`.github/workflows/deploy.yml`.

**Status (December 2026): written and validated, never applied.** No AWS account, domain or
certificate exists yet. `terraform fmt -check`, `terraform init -backend=false` and
`terraform validate` pass for both environments (Terraform 1.17.2, AWS provider 6.75.0), and
the web and admin images were built and run locally. Nothing in this document has been tried
against AWS; expect to fix details on the first staging apply.

## Environments

| Environment | AWS account | Supabase project | Shape |
| --- | --- | --- | --- |
| Local | none (Docker Compose) | Supabase CLI | see README |
| Staging | its own | staging | 2 zones, one NAT gateway, Redis without replica, 1 task each (API up to 3), sandbox payments, buckets destroyable |
| Production | its own | production (with PITR) | 3 zones, NAT per zone, Redis primary and replica with failover, API 3 to 20 tasks, web 2 to 8, Razorpay, deletion protection |

Postgres and Auth are Supabase in Mumbai; everything else is AWS ap-south-1, except
CloudFront's WAF and certificate, which AWS requires in us-east-1.

## What Terraform creates

`envs/staging` and `envs/production` are thin roots that call `modules/stack` with different
sizes. The stack is made of:

| Module | Creates |
| --- | --- |
| `network` | VPC; public subnets (ALB, NAT) and private subnets (tasks, Redis) across 2 or 3 zones; NAT gateways; an S3 gateway endpoint and interface endpoints for ECR, Secrets Manager, KMS and CloudWatch Logs |
| `storage` | KMS keys (data, and a dedicated one for recordings); S3 buckets for lesson media (versioned), learner recordings (deleted after 30 days, X-NFR-11) and database dumps (Object Lock, compliance mode, 35 days); all private, TLS-only, SSE-KMS |
| `ecr` | Repositories `api`, `web`, `admin` with immutable tags, scan on push, and expiry of old images; optional cross-account pull so production can copy staging's API image |
| `redis` | ElastiCache (Valkey 8, Redis-compatible), encrypted in transit and at rest, reachable only from the API and scheduler tasks; URL `rediss://…` |
| `alb` | HTTPS-only load balancer accepting traffic only from CloudFront's origin-facing addresses; host rules: `api.*` → API, `admin.*` → admin, everything else → web |
| `edge` | One CloudFront distribution for the three domains (pages and API not cached; Next.js hashed assets cached per host) with AWS WAF: IP reputation, a per-IP rate rule, AWS common rules (the 8 KB body rule only counts, because of audio uploads), known bad inputs, SQL injection, a rule that blocks bodies without `Content-Length` (so the API's 25 MB check always applies, SECURITY.md F-10), and an optional admin IP allowlist; WAF logs with the Authorization and Cookie headers redacted |
| `ecs_service` | A Fargate task definition and service with rolling deploys, the deployment circuit breaker (automatic rollback) and optional CPU autoscaling |
| `monitoring` | SNS topic and alarms: target 5xx, unhealthy targets, ALB 5xx, API p90 over 1 s, CPU and memory per service, Redis CPU and memory |
| `github_oidc` | The GitHub OIDC provider and a deploy role that only this repository's jobs in the matching GitHub environment can assume; it can push images, register task definitions, run tasks and update services in its own cluster |

`stack` also creates the ECS cluster (Container Insights on), security groups, private DNS
(`api.<stack>.internal`, so the web servers call the API inside the VPC), IAM roles, and one
empty Secrets Manager secret per secret setting.

Services:

| Service | Image | Command | Notes |
| --- | --- | --- | --- |
| `<stack>-api` | api | uvicorn with `--proxy-headers --forwarded-allow-ips <VPC CIDR>` | Trusts forwarding headers only from inside the VPC (SECURITY.md F-04) |
| `<stack>-scheduler` | api | `python -m deutschai.scheduler` | Exactly one task; never two during a deploy |
| `<stack>-web` | web | Next.js standalone server on 3000 | |
| `<stack>-admin` | admin | Next.js standalone server on 3001 | |
| `<stack>-migrate` | api | `alembic upgrade head` | Task definition only; the workflow runs it before each rollout |

### Settings

Plain settings (environment, Supabase URL, Redis URL, bucket names, CORS origins, web app URL,
payment provider) are set by Terraform. Secret settings are read from Secrets Manager at task
start; Terraform creates the secret entries without values. Staging needs
`DEUTSCHAI_DATABASE_URL`, `DEUTSCHAI_AI_PSEUDONYM_KEY`, `DEUTSCHAI_MEDIA_SIGNING_KEY`,
`DEUTSCHAI_GEMINI_API_KEY`, `DEUTSCHAI_OPENAI_API_KEY`, `DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY`
and `DEUTSCHAI_BILLING_SANDBOX_SECRET`; production adds the three Razorpay settings,
`DEUTSCHAI_REVENUECAT_WEBHOOK_AUTH`. S3 needs no keys: the API uses its task role
(`DEUTSCHAI_OBJECT_STORE=s3`), and per-IP limits read `CloudFront-Viewer-Address`
(`DEUTSCHAI_CLIENT_IP_HEADER`). A task can't start
while any of its secrets is empty. Extra plain settings (for example an error-tracking DSN or
feature switches) go in the `api_environment` and `web_environment` variables.

The web and admin images compile `NEXT_PUBLIC_*` values (API URL, Supabase URL and publishable
key) into the browser code and the Content-Security-Policy, so they are built per environment.
With the repository secret `SENTRY_AUTH_TOKEN` and the variables `SENTRY_ORG` and
`SENTRY_PROJECT_WEB`, the image builds also upload browser source maps to Sentry and delete
them ([LAUNCH.md](LAUNCH.md)); the token reaches the build as a BuildKit secret, never as a
build argument or a layer. `DEUTSCHAI_SUPABASE_SERVICE_ROLE_KEY` is also what lets the API
delete a learner's sign-in user when they delete their account.
The API image is the same for both and is promoted by digest.

## First-time setup (per environment)

1. **Accounts**: an AWS account per environment under AWS Organizations; a Supabase project
   per environment in Mumbai (Postgres and Auth), with asymmetric JWT signing keys.
2. **State bucket**: an S3 bucket for Terraform state (versioned, encrypted, public access
   blocked). Create `envs/<env>/backend.hcl` (git-ignored):

   ```hcl
   bucket       = "<state bucket>"
   key          = "<env>/terraform.tfstate"
   region       = "ap-south-1"
   use_lockfile = true
   encrypt      = true
   ```

3. **Certificates and DNS**: request ACM certificates for the web, api and admin domains in
   **us-east-1** (CloudFront) and for the origin domain (for example `origin.example.com`) in
   **ap-south-1** (ALB); validate them through DNS.
4. **Variables**: copy `terraform.tfvars.example` to `terraform.tfvars` (git-ignored) and fill
   in domains, certificate ARNs, Supabase URL, `github_repository` and, for alarms,
   `alarm_emails`. Set `create_oidc_provider = false` if the account already has GitHub's OIDC
   provider.
5. **Repositories first**, so the services start with real images:

   ```bash
   terraform init -backend-config=backend.hcl
   terraform apply -target=module.stack.module.ecr
   ```

   Build and push `api`, `web` and `admin` images tagged with a commit SHA (the commands in the
   deploy workflow), then set `image_tag` to that SHA.
6. **Everything else**: `terraform plan`, review, `terraform apply`. Then fill every secret in
   Secrets Manager (`terraform output stack` lists their names) from the console or
   `aws secretsmanager put-secret-value`, never from a file in the repository.
7. **DNS records**: point the origin domain (CNAME) at `alb_dns_name` and the web, api and
   admin domains at `cloudfront_domain_name`.
8. **Database**: run the migration task once (see Deploys), then load the curriculum with the
   content importer as a one-off task.
9. **GitHub**: create the `staging` and `production` environments; on `production` require
   reviewers and allow only `main`. Set the variables listed at the top of `deploy.yml`
   (`AWS_DEPLOY_ROLE_ARN` from the `deploy_role_arn` output).
10. **Promotion**: in staging set `ecr_pull_account_ids` to the production account ID; in
    production set `promote_from_ecr_repository_arns` to staging's `api` repository ARN.
11. **Supabase hardening** before real learners: TOTP MFA on, staff enrolled, password and
    sign-in settings recorded (SECURITY.md F-02, F-07); allow the `nat_public_ips` outputs if
    Supabase network restrictions are used.

## Deploys

**Staging**, on every push to `main`: build and push the three images tagged with the commit
SHA (skipped for images already pushed, since tags are immutable), register a migration task
revision and run it in the scheduler's network, stop if it fails, then register new revisions
for api, scheduler, web and admin, update the services, wait until they are stable, check each
runs the new revision (the circuit breaker may have rolled one back), and smoke-test
`https://<api>/health/ready` and the web home page.

**Production**, by hand: run the Deploy workflow with the commit SHA. The job waits for the
`production` environment's reviewers, refuses commits that aren't on `main`, copies staging's
API image into the production registry and checks the digests match, builds web and admin with
production values, then migrates, rolls out and smoke-tests as for staging.

Migrations must be backward compatible with the version still running (expand, then contract
in a later release), because old tasks serve traffic while new ones start.

## Rollback

- **Failed health checks during a rollout**: the ECS circuit breaker restores the previous
  revision by itself; the workflow fails and says which service rolled back.
- **A bad release that passed its checks**: re-deploy the previous good revision of each
  service: `aws ecs update-service --cluster <stack> --service <stack>-<name> --task-definition
  <stack>-<name>:<revision>` (revisions are listed with `aws ecs list-task-definitions
  --family-prefix <stack>-<name>`), or run the production workflow with the previous good
  commit.
- **Migrations are not rolled back automatically.** If a migration must be undone, write a
  forward migration; `alembic downgrade` only after checking the downgrade on a staging copy.

## Backups and restore drill

- Supabase keeps daily backups, and production adds point-in-time recovery; restoring is done
  from the Supabase dashboard into a new project.
- The backup bucket (Object Lock, 35 days) is for nightly logical dumps of the application
  schemas. **No dump job exists yet**; it should run as a scheduled task with `pg_dump`.
- Drill before launch and then quarterly: restore staging's latest backup into a scratch
  Supabase project, point a staging API task at it, run the smoke test and a few learner reads,
  record how long it took (recovery time) and how much data was lost (recovery point), then
  delete the scratch project.

## Known gaps

1. **Never applied.** The first staging apply is where problems will show up.
2. **Speech model**: the API downloads the Whisper model to `/tmp/whisper` on first use in each
   task (slow first request, more memory); baking it into the image would be better.
3. **Not built yet**: a dev environment and pull-request previews, image signing and SBOMs,
   blue/green deploys for the API, Langfuse and Metabase services, the analytics and exports
   buckets, the content-pack signing key, ALB access logs, the nightly dump job, OpenTelemetry
   tracing.
4. The web and admin containers keep a writable file system for Next.js's cache; the
   architecture's read-only root file system is not applied.

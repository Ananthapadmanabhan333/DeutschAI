# Infrastructure

| Folder       | Contents                                                                                                                                                                                                   | Status                                           |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `docker/`    | `compose.yaml`: Postgres 17 with pgvector (port 55432), Redis 8 (56379), a one-off migration job and the API with hot reload (8000). `postgres/init/` creates the `deutschai_test` database on first start | Implemented                                      |
| `supabase/`  | Supabase CLI configuration for the local Auth + Postgres stack (`pnpm supabase:start` from the repository root)                                                                                            | Implemented (configuration only; run it locally) |
| `terraform/` | AWS infrastructure (ECS Fargate, ALB, CloudFront, WAF, ElastiCache, S3, KMS) per ADR-005 and ADR-018                                                                                                       | Not implemented yet                              |

Reset local data with `docker compose -f infrastructure/docker/compose.yaml down -v` (this deletes the Postgres volume).

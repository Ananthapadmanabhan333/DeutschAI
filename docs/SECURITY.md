# Security: threat model, ASVS Level 2 review and findings

Phase 19 internal review against PRD X-NFR-12 (OWASP ASVS Level 2 for web and API, MASVS for
mobile, TLS, least privilege with MFA) and X-NFR-09/11 (DPDP, voice data). **This review does
not replace the independent security test** the PRD requires before launch; it prepares for
it and records what is known.

Code from this phase: `backend/src/deutschai/platform/security.py` (headers, request size
limit, rate limiter), `next.config.ts` in web and admin (CSP and headers),
`apps/mobile/src/lib/config.ts` (HTTPS in release builds), `.gitleaks.toml` and the CI job
`security` (dependency and secret scanning). Tests: `backend/tests/unit/test_security.py`.

## What we protect

| Asset | Where | Why it matters |
| --- | --- | --- |
| Learner accounts and sessions | Supabase Auth; JWTs verified by the API | Account takeover exposes progress, recordings, payments |
| Voice recordings | Private object storage, kept 30 days (X-NFR-11) | Biometric-adjacent personal data |
| Written texts, tutor conversations | Postgres | Personal content; may contain personal details |
| Payments and invoices | Providers hold card data; we hold payment records | Money, tax records, refund abuse |
| Staff tools | Admin app, `/v1/admin` | Role changes, data export, refunds, prices, content |
| AI provider keys and spend | Server-side only | Cost exhaustion, key leak |
| Exam content | Postgres, reviewed workflow | Integrity of practice material |

## Threat model (STRIDE, by surface)

| Surface | Threats considered | Controls in place |
| --- | --- | --- |
| Learner API (`/v1`) | Spoofing with forged tokens; reading another learner's data (IDOR); abuse of costly AI routes; oversized uploads | Supabase JWT verified per request (algorithm, audience, issuer, expiry pinned; asymmetric keys outside local development); every query scoped to the caller (isolation tests per module); AI rate, spend and circuit-breaker limits; plan metering; upload size caps and server-side decoding of audio; request size cap (25 MB) |
| Staff API (`/v1/admin`) | Privilege escalation; insider misuse; stolen staff session | Permission on every staff route (test), MFA (`aal2`) enforced outside local development, append-only audit log in the same transaction, reasons on sensitive actions, two-person rules (content publishing, prices), admins cannot remove their own admin role or suspend themselves |
| Payment webhooks | Forged events; replay; flooding | HMAC or Authorization verification per provider; events applied once by provider event ID; per-IP rate limit; sandbox refused in production |
| Web and admin apps | XSS; clickjacking; data leaks through caches or referrers | React escaping, no `dangerouslySetInnerHTML` in app code; CSP; `frame-ancestors 'none'` and `X-Frame-Options: DENY`; `no-store` on authenticated API responses; strict referrer policy |
| Mobile app | Token theft from the device; cleartext traffic; backup extraction; malicious deep links | Tokens in SecureStore (Keystore/Keychain); HTTPS required in release builds; Android backup off; deep links mapped through an allowlist (`appRoute`) |
| AI providers | Prompt injection leaking other data; personal data sent to providers | Prompts carry only the learner's own context; pseudonymous user IDs; redaction before provider calls (docs/AI_GATEWAY.md); outputs validated against schemas |
| Supply chain | Vulnerable or malicious dependencies; leaked secrets | Lockfiles; pnpm audit, pip-audit and gitleaks in CI; secrets only in environment variables, never `NEXT_PUBLIC_`/`EXPO_PUBLIC_` |
| Data protection | Over-collection; retention; access requests | Consent for voice and product events; 30-day recording purge; data export; in-app account deletion (with the sign-in user); pseudonymous analytics |

## ASVS 4.0.3 Level 2 walk

Status: **met** (in code and tested), **partly** (gap recorded below), **ops** (depends on
deployment configuration, checked at launch), **n/a**.

| Chapter | Status | Notes |
| --- | --- | --- |
| V1 Architecture, threat modelling | met | This document; modular monolith with module boundaries (ADR-001) |
| V2 Authentication | ops | Delegated to Supabase Auth: password policy, breached-password check, sign-in rate limits and MFA settings must be set on the hosted projects (F-07) |
| V3 Session management | partly | Short-lived JWTs verified server-side; refresh and revocation by Supabase. Sign-out revokes the refresh token; access tokens live until expiry (up to 1 hour) (F-08) |
| V4 Access control | met | Deny by default: every route needs a user except five reviewed public ones (test); staff permissions on every admin route (test); per-learner scoping with isolation tests; deny-all RLS on every table as defence in depth |
| V5 Validation, sanitisation, encoding | met | Pydantic schemas with `extra=forbid` where it matters; parameterised SQL only; audio decoded server-side; analytics schema refuses free text |
| V6 Stored cryptography | ops | Encryption at rest is the database and storage providers' (Supabase, S3); HMAC-SHA256 for media links, pseudonyms and webhooks; no home-made crypto |
| V7 Errors and logging | met | Problem details without stack traces; correlation IDs; secrets and tokens redacted from logs; audit log for staff actions |
| V8 Data protection | met | `no-store` on authenticated responses; no personal data in URLs (except signed media links); data export and deletion; recordings purged after 30 days |
| V9 Communications | ops | TLS terminates at the load balancer; HSTS sent by the API in staging and production and by the web apps in production builds; mobile release builds refuse plain HTTP |
| V10 Malicious code | met | Dependency and secret scanning in CI; no dynamic code execution |
| V11 Business logic | met | Rate limits on checkout, refunds, reports, events, webhooks, exports; plan metering; two-person rules |
| V12 Files and resources | met | Upload size limits, server-side type detection, storage keys generated by the server, signed expiring links; no user-supplied URLs fetched (no SSRF surface) |
| V13 API | met | CORS limited to listed origins (wildcard refused); JSON only; schema and docs not published in production |
| V14 Configuration | partly | Security headers on API, web and admin; CSP uses `'unsafe-inline'` for scripts because Next.js injects inline scripts (F-03); production settings refuse unsafe values (HS256 secrets, sandbox payments, MFA off, small analytics groups) |

MASVS (mobile): STORAGE met (SecureStore, backup off), CRYPTO ops (platform keystores),
AUTH met (server-side checks), NETWORK met in release builds (HTTPS only; certificate pinning
not used, F-09), PLATFORM met (deep-link allowlist), CODE partly (no root/jailbreak detection,
not planned for MVP), RESILIENCE n/a for MVP.

## Scans (6 December 2026)

| Scan | Result |
| --- | --- |
| `pnpm audit --prod` | 0 critical, 0 high, 2 moderate: `minimatch` (ReDoS and `escape()`), only inside Expo's build-time fingerprinting tool (F-05) |
| `pnpm audit` (all dependencies) | 5 moderate: the above plus `glob` in development tooling |
| `pip-audit` (backend, all groups) | No known vulnerabilities |
| `gitleaks` on the full history | 8 findings, all false positives (fake keys in config tests, a Tatoeba sentence ID, an example idempotency key); allowlisted narrowly in `.gitleaks.toml`. No secrets committed. Local `.env` files and build output are ignored by git |

CI now runs all three on every push: pnpm audit fails on high or critical, pip-audit fails
on any known vulnerability, gitleaks fails on any new finding.

## Fixed in this phase

| ID | Finding | Fix |
| --- | --- | --- |
| S-01 | No security headers on API, web or admin | API middleware (nosniff, frame denial, referrer policy, permissions policy, CSP for JSON and HTML, `no-store` when signed in, HSTS in staging and production); web and admin `headers()` with CSP |
| S-02 | No request size limit outside uploads | Bodies over 25 MB refused with 413 before they are read |
| S-03 | Rate limits only on AI routes | Redis rate limits on webhooks (per IP), product events, consent changes, AI reports, checkout, checkout confirmation, sandbox completion, cancellation, refund requests, push device registration and staff data exports; 429 with `Retry-After`; fails open if Redis is down |
| S-04 | API schema and docs public in production | `openapi.json` and `/docs` off in production |
| S-05 | CORS wildcard possible by configuration | `*` refused at start-up |
| S-06 | No dependency or secret scanning | CI job `security` |
| S-07 | Android backups could copy the local database off the device | `allowBackup: false` |
| S-08 | A release app could be built against a plain-HTTP API | Release builds refuse a non-HTTPS API URL |

## Open findings (risk register)

| ID | Finding | Risk | Plan |
| --- | --- | --- | --- |
| F-01 | No independent penetration test yet | High until done | **Launch gate**: commission an external test of API, web, admin and Android against this document |
| F-02 | MFA enforcement not exercised end to end on hosted Supabase | Medium | Enable TOTP on the hosted projects; enrol every staff member; test before launch (docs/OPERATIONS.md) |
| F-03 | CSP allows inline scripts (Next.js) | Medium | Move to a nonce-based CSP through middleware; then drop `'unsafe-inline'` |
| F-04 | Rate limits key on the session token and client IP; behind a proxy the IP must come from trusted proxy headers | Low (addressed in code, phase 20) | The Terraform runs uvicorn trusting only the VPC and the API reads `CloudFront-Viewer-Address` (`DEUTSCHAI_CLIENT_IP_HEADER`), with the load balancer accepting CloudFront only; the WAF adds a per-IP rate rule. Verify on staging |
| F-05 | Moderate advisories in Expo build tooling (`minimatch`) | Low (build time only, no untrusted input) | Take the fix with the next Expo SDK update; re-run audit |
| F-06 | Admin app has no automated accessibility or DOM tests | Low (security-adjacent: staff error rates) | Add jsdom and Testing Library to admin; see docs/QA_TEST_PLAN.md |
| F-07 | Supabase Auth settings (password policy, leaked-password protection, sign-in limits, email confirmation) are project settings, not code | Medium | Set and record them on staging and production before launch |
| F-08 | Access tokens stay valid until expiry after sign-out or suspension | Low | Suspension is checked on every request (user status); keep JWT expiry at 1 hour or less |
| F-09 | No certificate pinning in the mobile app | Low | Not planned for MVP (pinning complicates key rotation); revisit with the pen test |
| F-10 | `max_request_bytes` checks `Content-Length`; chunked bodies without it are only bounded by the per-route limits | Low (addressed in Terraform, phase 20) | The WAF blocks POST, PUT and PATCH without `Content-Length`, so the API's check always applies. Verify on staging |

## Phase 20 additions

- **Error reports carry no learner content**: Sentry is off without a DSN; when on, the SDKs
  collect no user identity, cookies, headers, bodies, query strings or local variables, and a
  scrubber removes them again before sending (tests in backend, web and mobile).
- **Closed-beta invite codes** are stored as SHA-256 hashes, shown once, and redemption is
  rate-limited (10 an hour per learner); the gate is tested to leave only four routes open:
  reading your own state, entering a code, and seeing and confirming account deletion
  (`tests/unit/test_security.py`).
- **No static AWS keys in production**: `DEUTSCHAI_OBJECT_STORE=s3` uses the ECS task role.
- **Install scripts**: `@sentry/cli` is explicitly not allowed to run its install script
  (`pnpm-workspace.yaml`), like the other build-script packages.
- **Account deletion** (DPDP right to erasure) is built: see below.

## Account deletion

Learners delete their account in Settings (web) or under Me (Android): the app shows what will
happen (plan, renewal, invoices kept), asks for the word DELETE, and calls `POST
/v1/me/delete`. Support deletes an account on an emailed request from the support console
(`users:delete`, with a reason and the user ID typed again; audited). Both run
`modules/ops/account.py`:

1. **Staff accounts are refused**; an admin removes their roles first.
2. **Nothing is charged afterwards**: a renewing web plan is cancelled at Razorpay; a Google Play
   plan must be cancelled in the store first (the server can't), so deletion waits for that.
3. **Database**: the user row is deleted and every module's rows go with it (`ON DELETE
   CASCADE`, tested by counting every table with a `user_id`). GST invoices are kept for tax
   law, with their links to the user and the payment cleared. The account's random ID goes into
   `identity.deleted_accounts`.
4. **Sign-in**: the Supabase Auth user is deleted with the service-role key, which ends every
   session. If that fails, the transaction is rolled back and nothing is deleted. An access
   token issued earlier stays valid for up to an hour, but the tombstone makes the API answer
   `401 account_deleted` instead of creating a new empty account for it.
5. **Files**: recordings under `recordings/<user>/` are deleted after the commit; the hourly
   purge removes any it missed.
6. **Devices**: the apps sign out locally; Android also removes downloaded chapters and queued
   answers. Push devices are deleted with the account.

Not deleted: the audit log of staff actions about the person (staff data, append-only) and
logs, which never hold learner text and expire on their own schedule. Without the service-role
key (local runs only) the Supabase user is kept and a warning logged; staging and production
always have the key. Tests: `tests/integration/test_account_deletion.py`, plus the web, admin
and Android screens.

## Launch checklist (security)

1. External penetration test done and its high findings fixed (F-01).
2. Hosted Supabase: TOTP on, staff enrolled, Auth settings recorded (F-02, F-07).
3. Production settings: `DEUTSCHAI_ENVIRONMENT=production`, asymmetric JWTs only, MFA on,
   Razorpay live keys, CORS origins listed, `analytics_min_group` ≥ 5; the app refuses to
   start otherwise.
4. TLS 1.2+ at the load balancer; HSTS; body size and rate limits at the edge (F-04, F-10).
5. API database role does not own `ops.audit_events` (docs/OPERATIONS.md).
6. CI security job green on the release commit.

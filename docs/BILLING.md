# Billing: plans, entitlements, metering, payments, refunds and invoices

PRD module M13 (SUB-FR-01 to 13), built in phase 17, following ADR-015 (Razorpay for the web,
RevenueCat for the stores, one entitlement record owned by DeutschAI). Decisions by the owner:

- **Payments:** a local sandbox gateway that behaves like a real one, plus Razorpay and
  RevenueCat adapters written to their documented APIs. Live test mode comes when keys exist.
- **Enforcement:** free-tier limits and paid allowances are enforced in code behind a switch,
  `billing_enforced`, that stays off until prices and paywall copy are approved. Usage is
  counted either way.
- **Invoices:** numbered GST invoices from configuration, marked
  "Specimen - not a tax invoice" until the seller's GSTIN is set.

Code: `backend/src/deutschai/modules/billing` (catalogue, entitlements and metering, lifecycle,
gateways, invoices, jobs), `deutschai/billing_jobs.py`; web `app/(app)/plans`,
`account/billing`, `checkout/sandbox/[id]`, `components/billing`; admin `billing/plans`,
`billing/refunds`, `components/billing-card.tsx`; mobile `app/plan.tsx`; shared wording in
`packages/domain/src/billing.ts`.

## Plans (SUB-FR-01 to 05)

Plans live in `billing.plans` and are edited in the admin app (Plans and prices), not in code.
Migration 0014 seeds the indicative catalogue from the PRD's research hypotheses. **No price is
approved**; production refuses checkout for an unapproved price.

| Plan | Kind | Price (GST included) | Notes |
| --- | --- | --- | --- |
| Free | free | ₹0 | 10 tutor messages a day; 1 writing correction and 1 speaking task a week; 10 voice minutes a month; 1 sample mock section per exam |
| Exam Prep Monthly | subscription, 1 month | ₹699 | no refund window |
| Exam Prep Annual | subscription, 12 months | ₹4,999 | 7-day refund window |
| Level Pass | pass, 183 days | ₹9,999 (PRD range ₹7,999 to 11,999) | never renews; 7-day refund window |
| Mock oral exam | add-on | ₹1,999 (PRD range ₹1,499 to 2,499) | 1 mock oral credit |
| 60 extra voice minutes | add-on | ₹199 (placeholder) | 3,600 voice seconds, valid 12 months |

Paid plans allow 30 writing corrections and 60 voice minutes a month (the PRD's indicative
voice allowance); tutor messages, speaking tasks and mock sections are unlimited. Mock orals are
always bought as add-ons.

- A plan's **allowances** map a kind of use to `{limit, per}` (`day`, `week`, `month` or
  `lifetime`; `by_scope` makes it per exam). A kind a plan doesn't list is unlimited.
- **Price changes need two people** (CMS-NFR-02): someone with `plans:manage` proposes a price
  with a reason; someone else with `plans:manage` approves it, which also marks the price
  approved. The proposer can withdraw their own proposal. A database check refuses approval by
  the proposer.
- Other plan details (name, summary, features, limits, refund window, store product IDs, on
  sale) change with a reason, without a second person. All changes are in the audit log.

## Entitlements (SUB-FR-06)

One entitlement per account, whatever the channel, worked out on each request from:

1. a live subscription or pass (`billing.subscriptions`): active within its period, or past due
   within its grace period. A cancelled plan stays active, not renewing, until the period ends;
2. a plan given by support (`billing.grants`) that hasn't ended or been revoked;
3. otherwise the free plan.

The best plan (by catalogue order) wins. `GET /v1/billing/account` returns the plan, where it
came from, when it ends or renews, whether a payment failed, where it is managed (web, Google
Play, support) and the usage meters.

## Usage metering (SUB-FR-07)

Each module records use through `billing.public.Meter` (ADR-001): `check` before the work and
`record` in the same transaction as the result.

| Kind | Counted when | Window |
| --- | --- | --- |
| `tutor_message` | each tutor tool answer and role-play turn | per plan |
| `writing_correction` | each evaluated text | per plan |
| `speaking_task` | each speaking-task answer that got feedback | per plan |
| `voice_seconds` | every recognised recording (speaking and voice chat), in seconds | per plan |
| `mock_section` | each module in a mock exam, per exam format | per plan |
| `mock_oral` | when the examiner enters the report (checked when the learner asks) | add-on credits |

- Windows reset at midnight India time (`billing_timezone`): days, weeks from Monday, calendar
  months.
- **Credits** from add-ons are used after the plan's allowance, soonest to expire first. A full
  refund of an add-on revokes its unused credits.
- Meters warn at **80%** and show **used up** at 100% (web, Android, admin).
- **Enforcement:** only while `billing_enforced` is on (Settings in the admin app, group
  Billing), a request beyond the allowance and credits gets `402 quota_exceeded` before any AI
  call, with `kind`, `limit`, `per` and `resets_at`, and a detail that names what ran out and
  when it resets. Use is recorded either way, so the meters are real before launch.

## Payments (SUB-FR-04)

Every provider's notifications are verified, turned into the same few events (purchase,
renewal, failed renewal, cancellation, expiry, refund) and applied once
(`billing.webhook_events` keeps provider event IDs; payments are unique per provider payment
ID).

- **Sandbox** (`billing_web_provider = sandbox`, the default; refused in production). Checkout
  opens a test payment page in the web app (pay, or make it fail); renewals are triggered by
  staff (Test renewal, Test failed renewal on the learner's billing card) or by the billing jobs
  when a period ends. Each outcome reaches `POST /v1/billing/webhooks/sandbox` signed with
  `billing_sandbox_secret` (HMAC-SHA256), exactly as a gateway's would.
- **Razorpay** (`billing_web_provider = razorpay`, with `razorpay_key_id`,
  `razorpay_key_secret`, `razorpay_webhook_secret`). One-time purchases use Orders;
  subscriptions use Razorpay Subscriptions and need the plan's Razorpay plan ID in its store
  product IDs (`razorpay`). The web app opens Razorpay Checkout; its success callback is checked
  (signature over order|payment or payment|subscription with the key secret) and applied at
  once, and the later webhook is a no-op. Webhooks (`order.paid`, `payment.failed`,
  `subscription.charged`, `.pending`, `.halted`, `.cancelled`, `.completed`, `refund.processed`,
  `refund.failed`) are verified with `X-Razorpay-Signature`.
- **Google Play through RevenueCat**: the app sets RevenueCat's app user ID to the DeutschAI
  user ID; RevenueCat posts to `/v1/billing/webhooks/revenuecat` with the Authorization header
  set in its dashboard (`revenuecat_webhook_auth`). Products map to plans through
  `store_product_ids.google_play` (Play's `product:base-plan` IDs match on the product).
  Cancellation by customer support in the store is treated as a refund.

**Not yet run against real providers.** The Razorpay and RevenueCat adapters are tested with
signed sample payloads in their documented formats (`tests/unit/test_billing.py`); a run in
Razorpay test mode and the Android purchase screen (Play Billing through RevenueCat) wait for
accounts and keys. No card or bank data ever reaches DeutschAI (SUB-NFR-01).

## Renewals, failed payments and cancellation (SUB-FR-08, 09, 12)

- **Reminders**: 7 days before an annual renewal and 3 days before a monthly one, in the app and
  as a push, once per period, with the amount and how to cancel. SMS or email and RBI
  pre-debit notices are not built (they need a messaging provider and payments counsel).
- **Failed renewal**: the plan becomes past due, the learner keeps access for
  `billing_grace_days` (3) after the period end and is told how to fix it; a later successful
  charge restores it; after the grace period it expires.
- **Cancel in two taps** for web purchases: Cancel renewal on the Plan page, then confirm. No
  offers in between. Nothing more is charged and access continues to the period end. Store
  purchases show Manage in Google Play instead.
- After a plan ends the learner is told and is on the free plan; their progress is kept.

## Refunds (SUB-FR-10)

- **Automatic** for a web payment that is the first purchase of a plan with a refund window,
  within that many days (the annual plan and Level Pass: 7). The money goes back through the
  provider, renewal stops, and the plan ends now.
- **Otherwise** the learner's request goes to support (Refunds in the admin app), who refund or
  decline with a note the learner receives.
- Staff with `billing:manage` can refund any web payment from the learner's billing card, with a
  reason. Store purchases are refunded by the store.

## Invoices (SUB-FR-11)

One invoice per successful web payment, issued when it is paid: numbers like
`DAI/2627/000042` (at most 16 characters, restarting each April), taxable value and GST taken
out of the inclusive price, **CGST and SGST** when the buyer's state (asked at checkout, as a
GST state code) is the seller's, **IGST** otherwise. Seller details come from settings
(`seller_legal_name`, `seller_address`, `seller_state_code`, `seller_gstin`,
`invoice_sac_code`) and are copied onto the invoice. Until a GSTIN is set every invoice says
"Specimen - not a tax invoice". The learner opens it from the Plan page as a printable page.
Emailing invoices is not built.

## Staff (CMS-FR-10, 11)

| Permission | Who | What |
| --- | --- | --- |
| `billing:read` | support, finance, admin | a learner's plan, usage, payments, grants; plans; refund queue; provider events |
| `billing:manage` | support, finance, admin | give or end a plan (with a reason); refund a web payment; decide refund requests; sandbox renewals |
| `plans:manage` | finance, admin | edit plans; propose and approve prices (two people) |

## Account deletion

Deleting an account (docs/SECURITY.md) first stops anything renewing: a web plan's renewal is
cancelled at Razorpay (as with **Cancel**, at the period end; nothing more is charged), and a
Google Play plan must be cancelled in the store first (`409 manage_in_store`). Subscriptions,
payments, usage, credits, grants and refunds are then deleted with the account; GST invoices
are kept for tax law with `user_id` and `payment_id` cleared, and their page says the customer
account was deleted. Deleting doesn't refund the time left; learners who want a refund ask
before deleting. A later webhook for a deleted subscription finds nothing to update.

## Jobs

Run hourly by the scheduler (`python -m deutschai.scheduler`, job `billing`; by hand:
`uv run --env-file .env python -m deutschai.billing_jobs`), every step safe to repeat: sandbox renewals that are due, expiry (cancelled plans at period end,
failed renewals after grace), renewal reminders, closing checkouts left open for a day, and a
count of provider events from the last day that weren't applied cleanly (logged as
`billing.reconcile_attention`). Comparing with the providers' own payment lists (SUB-NFR-03)
needs live credentials and is not built.

## API

Learner: `GET /v1/billing/plans` (public), `/states`, `/account`, `POST /checkouts`,
`GET /checkouts/{id}`, `POST /checkouts/{id}/razorpay-confirm`,
`POST /sandbox/checkouts/{id}/complete`, `POST /subscription/cancel`, `GET /subscriptions`,
`/payments`, `POST /payments/{id}/refund`, `GET /refunds`, `/invoices/{id}` (HTML).
Providers: `POST /v1/billing/webhooks/{sandbox|razorpay|revenuecat}`. Staff:
`GET /v1/admin/users/{id}/billing|subscriptions|payments`, `POST /v1/admin/users/{id}/grants`,
`DELETE .../grants/{grant_id}?reason=`, `POST .../payments/{payment_id}/refund`,
`GET|PATCH /v1/admin/billing/plans[/{code}]`, `POST /plans/{code}/price-changes`,
`POST /price-changes/{id}/approve|reject`, `GET /refunds`, `POST /refunds/{id}/decide`,
`POST /sandbox/subscriptions/{id}/renew`, `GET /events`.

## Before launch

1. Finance approves prices (Plans and prices, two people); legal approves paywall, renewal and
   refund copy (SUB-NFR-04).
2. Razorpay: create the plans for the subscriptions, set their IDs, set the keys and webhook
   secret, switch `billing_web_provider` to `razorpay`, and run every flow in test mode.
3. RevenueCat and Google Play: products, the webhook and its Authorization value; build the
   Android purchase screen; confirm Play Billing versus user-choice billing (ADR-015, OQ-T06).
4. Seller details and GSTIN; confirm the SAC code with the accountant.
5. Schedule the billing jobs; then switch on `billing_enforced`.

## Not built

Plan changes between paid plans (upgrade or downgrade) other than through support; Level Pass
limited to one level (it currently gives the same access as the subscriptions); free-tier
course gating (A1 starter units, CRS-FR-07); pause, promo codes and referral credit (R1.1);
multi-currency (R2); invoice email; SMS or email renewal reminders; provider-side
reconciliation; Apple purchases (R1.1).

## Tests

- `backend/tests/unit/test_billing.py`: GST sums and splits, invoice numbers, allowance windows
  in India time, meter states, quota messages, which plan wins, seed catalogue, settings
  guards, sandbox signing, Razorpay signatures, event mapping and API calls (mock transport),
  RevenueCat authorisation and event mapping.
- `backend/tests/integration/test_billing_api.py`: the public catalogue; buying a subscription,
  a pass and add-ons; invoices with CGST/SGST and IGST; signed webhooks applied once; renewal,
  failed renewal, grace and expiry; two-tap cancel; reminders at 3 and 7 days; automatic and
  support refunds; credits used after the allowance and revoked on refund; limits refusing only
  while enforced; mock orals needing a credit; grants; two-person price changes and withdrawal;
  production refusing unapproved prices; Google Play purchases through RevenueCat; ownership.
- Domain (`billing.test.ts`): prices, terms, allowances, meters, account lines. Admin: navigation
  by permission. Mobile: the Plan screen.

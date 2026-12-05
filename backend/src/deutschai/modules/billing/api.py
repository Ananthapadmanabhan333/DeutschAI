import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing import schemas as s
from deutschai.modules.billing.catalog import USAGE_KINDS, load_plans
from deutschai.modules.billing.entitlements import STORE_PROVIDERS, Entitlements, Meter
from deutschai.modules.billing.gst import STATES
from deutschai.modules.billing.invoices import render_html
from deutschai.modules.billing.models import (
    ChangeStatus,
    Grant,
    Invoice,
    Payment,
    Plan,
    PriceChange,
    Refund,
    RefundStatus,
    WebhookEvent,
)
from deutschai.modules.billing.repository import BillingRepository
from deutschai.modules.billing.service import BillingService, store_manage_url
from deutschai.modules.identity import AuthenticatedUser, CurrentUser, Permission, require
from deutschai.platform.config import Settings
from deutschai.platform.db import DbSession
from deutschai.platform.errors import AppError, not_found
from deutschai.platform.pagination import Page, Pagination
from deutschai.platform.runtime import EffectiveSettings
from deutschai.platform.security import rate_limit

router = APIRouter(prefix="/v1/billing", tags=["billing"])
admin_router = APIRouter(prefix="/v1/admin/users", tags=["admin: billing"])
admin_billing_router = APIRouter(prefix="/v1/admin/billing", tags=["admin: billing"])
BillingReader = Annotated[AuthenticatedUser, Depends(require(Permission.BILLING_READ))]
BillingManager = Annotated[AuthenticatedUser, Depends(require(Permission.BILLING_MANAGE))]
PlansManager = Annotated[AuthenticatedUser, Depends(require(Permission.PLANS_MANAGE))]


def service(session: DbSession, settings: EffectiveSettings) -> BillingService:
    return BillingService(session, settings)


Service = Annotated[BillingService, Depends(service)]


# --- views -----------------------------------------------------------------------------------


def plan_out(plan: Plan) -> s.PlanOut:
    allowances = []
    for kind, info in USAGE_KINDS.items():
        rule = plan.allowances.get(kind)
        if isinstance(rule, dict):
            allowances.append(
                s.AllowanceOut(
                    kind=kind,
                    label=info.label,
                    limit=int(rule.get("limit", 0)),
                    per=rule.get("per", "lifetime"),
                    per_item=bool(rule.get("by_scope")),
                    unit=info.unit,
                    display_divisor=info.display_divisor,
                )
            )
    return s.PlanOut(
        code=plan.code,
        name=plan.name,
        summary=plan.summary,
        kind=plan.kind,
        period_months=plan.period_months,
        access_days=plan.access_days,
        price_minor=plan.price_minor,
        currency=plan.currency,
        gst_rate_bp=plan.gst_rate_bp,
        features=list(plan.features),
        allowances=allowances,
        credits={k: int(v) for k, v in plan.credits.items()},
        refund_days=plan.refund_days,
        price_approved=plan.price_approved,
        on_google_play=bool(plan.store_product_ids.get("google_play")),
    )


def meter_out(m: Meter) -> s.MeterOut:
    info = USAGE_KINDS[m.kind]
    return s.MeterOut(
        kind=m.kind,
        label=m.label,
        limit=m.limit,
        per=m.per,
        per_item=m.per_item,
        used=m.used,
        credits=m.credits,
        remaining=m.remaining,
        resets_at=m.resets_at,
        state=m.state,
        unit=info.unit,
        display_divisor=info.display_divisor,
    )


async def account_out(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID
) -> s.AccountOut:
    ents = Entitlements(session, user_id, settings)
    ent = await ents.current()
    sub = ent.subscription
    managed: Literal["web", "store", "support", "none"] = "none"
    if ent.source == "grant":
        managed = "support"
    elif sub is not None:
        managed = "store" if sub.provider in STORE_PROVIDERS else "web"
    return s.AccountOut(
        plan=plan_out(ent.plan),
        source=ent.source,
        subscription=s.SubscriptionOut.model_validate(sub) if sub else None,
        ends_at=ent.ends_at,
        renews=ent.renews,
        past_due=ent.past_due,
        grace_until=sub.grace_until if sub else None,
        managed_in=managed,
        store_manage_url=store_manage_url(settings, sub) if sub else None,
        meters=[meter_out(m) for m in await ents.meters()],
        enforced=settings.billing_enforced,
    )


async def payments_out(
    session: AsyncSession, svc: BillingService, rows: list[Payment]
) -> list[s.PaymentOut]:
    ids = [p.id for p in rows]
    invoices = {
        i.payment_id: i
        for i in await session.scalars(select(Invoice).where(Invoice.payment_id.in_(ids)))
    }
    refunds: dict[uuid.UUID, Refund] = {}
    for r in await session.scalars(
        select(Refund).where(Refund.payment_id.in_(ids)).order_by(Refund.created_at)
    ):
        refunds[r.payment_id] = r  # the latest
    plans = {p.code: p for p in await load_plans(session)}
    out = []
    for p in rows:
        item = s.PaymentOut.model_validate(p)
        invoice = invoices.get(p.id)
        refund = refunds.get(p.id)
        item.invoice_id = invoice.id if invoice else None
        item.invoice_number = invoice.number if invoice else None
        item.refund_status = refund.status if refund else None
        item.refund_automatic = (
            p.provider not in STORE_PROVIDERS
            and p.refunded_minor == 0
            and (refund is None or refund.status is RefundStatus.REJECTED)
            and await svc.refund_window_open(p, plans.get(p.plan_code or ""))
        )
        out.append(item)
    return out


# --- learner -------------------------------------------------------------------------------


@router.get("/plans", response_model=list[s.PlanOut], summary="Plans and add-ons on sale")
async def plans(session: DbSession) -> list[s.PlanOut]:
    rows = await load_plans(session, active_only=True)
    await session.commit()  # load_plans may have restored the seed catalogue
    return [plan_out(p) for p in rows]


@router.get("/states", response_model=list[s.StateOut], summary="GST states for checkout")
async def states() -> list[s.StateOut]:
    return [s.StateOut(code=k, name=v) for k, v in sorted(STATES.items(), key=lambda x: x[1])]


@router.get("/account", response_model=s.AccountOut, summary="Your plan and usage")
async def account(
    user: CurrentUser, session: DbSession, settings: EffectiveSettings
) -> s.AccountOut:
    return await account_out(session, settings, user.user_id)


@router.post(
    "/checkouts",
    response_model=s.CheckoutOut,
    status_code=status.HTTP_201_CREATED,
    summary="Start buying a plan or add-on on the web",
    dependencies=[Depends(rate_limit("checkout", 20, 3600))],
)
async def start_checkout(body: s.CheckoutIn, user: CurrentUser, svc: Service) -> s.CheckoutOut:
    checkout, client = await svc.start_checkout(user.user_id, body.plan_code, body.buyer_state)
    out = s.CheckoutOut.model_validate(checkout)
    out.client = client
    return out


@router.get("/checkouts/{checkout_id}", response_model=s.CheckoutOut)
async def get_checkout(checkout_id: uuid.UUID, user: CurrentUser, svc: Service) -> s.CheckoutOut:
    return s.CheckoutOut.model_validate(await svc.checkout(user.user_id, checkout_id))


@router.post(
    "/checkouts/{checkout_id}/razorpay-confirm",
    response_model=s.CheckoutOut,
    summary="Confirm a Razorpay Checkout payment (signature from the browser)",
    dependencies=[Depends(rate_limit("checkout_confirm", 30, 3600))],
)
async def razorpay_confirm(
    checkout_id: uuid.UUID, body: s.RazorpayConfirmIn, user: CurrentUser, svc: Service
) -> s.CheckoutOut:
    row = await svc.confirm_razorpay(user.user_id, checkout_id, body.payment_id, body.signature)
    return s.CheckoutOut.model_validate(row)


@router.post(
    "/sandbox/checkouts/{checkout_id}/complete",
    response_model=s.CheckoutOut,
    summary="Sandbox only: pay or fail a checkout (sent back as a signed webhook)",
    dependencies=[Depends(rate_limit("sandbox_complete", 30, 3600))],
)
async def sandbox_complete(
    checkout_id: uuid.UUID, body: s.SandboxCompleteIn, user: CurrentUser, svc: Service
) -> s.CheckoutOut:
    row = await svc.complete_sandbox(user.user_id, checkout_id, body.outcome)
    return s.CheckoutOut.model_validate(row)


@router.post(
    "/subscription/cancel",
    response_model=s.AccountOut,
    summary="Stop renewal; access continues to the end of the paid period",
    dependencies=[Depends(rate_limit("cancel", 10, 3600))],
)
async def cancel(user: CurrentUser, svc: Service, settings: EffectiveSettings) -> s.AccountOut:
    await svc.cancel(user.user_id)
    return await account_out(svc.session, settings, user.user_id)


@router.get("/subscriptions", response_model=Page[s.SubscriptionOut], summary="Your plans")
async def my_subscriptions(
    user: CurrentUser, session: DbSession, page: Pagination
) -> Page[s.SubscriptionOut]:
    rows, cursor = await BillingRepository(session, user.user_id).list_subscriptions(page)
    return Page(items=[s.SubscriptionOut.model_validate(r) for r in rows], next_cursor=cursor)


@router.get("/payments", response_model=Page[s.PaymentOut], summary="Your payments")
async def my_payments(user: CurrentUser, svc: Service, page: Pagination) -> Page[s.PaymentOut]:
    rows, cursor = await BillingRepository(svc.session, user.user_id).list_payments(page)
    return Page(items=await payments_out(svc.session, svc, rows), next_cursor=cursor)


@router.post(
    "/payments/{payment_id}/refund",
    response_model=s.RefundOut,
    status_code=status.HTTP_201_CREATED,
    summary="Ask for a refund: automatic within the plan's refund window, otherwise support",
    dependencies=[Depends(rate_limit("refund_request", 10, 3600))],
)
async def request_refund(
    payment_id: uuid.UUID, body: s.RefundRequestIn, user: CurrentUser, svc: Service
) -> s.RefundOut:
    refund = await svc.request_refund(user.user_id, payment_id, body.reason)
    return s.RefundOut.model_validate(refund)


@router.get("/refunds", response_model=list[s.RefundOut], summary="Your refund requests")
async def my_refunds(user: CurrentUser, session: DbSession) -> list[s.RefundOut]:
    rows = await session.scalars(
        select(Refund).where(Refund.user_id == user.user_id).order_by(Refund.created_at.desc())
    )
    return [s.RefundOut.model_validate(r) for r in rows]


@router.get(
    "/invoices/{invoice_id}",
    response_class=Response,
    responses={200: {"content": {"text/html": {}}}},
    summary="An invoice as a printable page",
)
async def invoice(
    invoice_id: uuid.UUID, user: CurrentUser, session: DbSession, settings: EffectiveSettings
) -> Response:
    row = await session.get(Invoice, invoice_id)
    if row is None or row.user_id != user.user_id:
        raise not_found("Invoice")
    return Response(
        render_html(row, row.created_at, settings.billing_timezone),
        media_type="text/html; charset=utf-8",
        headers={"Cache-Control": "private, no-store"},
    )


@router.post(
    "/webhooks/{source}",
    summary="Payment provider notifications (sandbox, razorpay, revenuecat); signed",
    dependencies=[Depends(rate_limit("webhooks", 600, 60, by="ip"))],
)
async def webhook(
    source: Literal["sandbox", "razorpay", "revenuecat"], request: Request, svc: Service
) -> dict[str, list[str]]:
    headers = {k.lower(): v for k, v in request.headers.items()}
    return {"outcomes": await svc.webhook(source, await request.body(), headers)}


# --- staff: one learner ----------------------------------------------------------------------


@admin_router.get("/{user_id}/subscriptions", response_model=Page[s.SubscriptionOut])
async def user_subscriptions(
    user_id: uuid.UUID, _: BillingReader, session: DbSession, page: Pagination
) -> Page[s.SubscriptionOut]:
    rows, cursor = await BillingRepository(session, user_id).list_subscriptions(page)
    return Page(items=[s.SubscriptionOut.model_validate(r) for r in rows], next_cursor=cursor)


@admin_router.get("/{user_id}/payments", response_model=Page[s.PaymentOut])
async def user_payments(
    user_id: uuid.UUID, _: BillingReader, svc: Service, page: Pagination
) -> Page[s.PaymentOut]:
    rows, cursor = await BillingRepository(svc.session, user_id).list_payments(page)
    return Page(items=await payments_out(svc.session, svc, rows), next_cursor=cursor)


@admin_router.get(
    "/{user_id}/billing", response_model=s.StaffBillingOut, summary="Plan, usage, grants"
)
async def user_billing(
    user_id: uuid.UUID, _: BillingReader, session: DbSession, settings: EffectiveSettings
) -> s.StaffBillingOut:
    grants = await session.scalars(
        select(Grant).where(Grant.user_id == user_id).order_by(Grant.created_at.desc())
    )
    refunds = await session.scalars(
        select(Refund).where(Refund.user_id == user_id).order_by(Refund.created_at.desc())
    )
    return s.StaffBillingOut(
        account=await account_out(session, settings, user_id),
        grants=[s.GrantOut.model_validate(g) for g in grants],
        refunds=[s.RefundOut.model_validate(r) for r in refunds],
    )


@admin_router.post(
    "/{user_id}/grants",
    response_model=s.GrantOut,
    status_code=status.HTTP_201_CREATED,
    summary="Give a plan without payment, with a reason",
)
async def grant(
    user_id: uuid.UUID, body: s.GrantIn, staff: BillingManager, svc: Service
) -> s.GrantOut:
    row = await svc.grant(staff.user_id, user_id, body.plan_code, body.days, body.reason)
    return s.GrantOut.model_validate(row)


@admin_router.delete("/{user_id}/grants/{grant_id}", response_model=s.GrantOut)
async def revoke_grant(
    user_id: uuid.UUID,
    grant_id: uuid.UUID,
    _: BillingManager,
    svc: Service,
    reason: Annotated[str, Query(min_length=3, max_length=500)],
) -> s.GrantOut:
    return s.GrantOut.model_validate(await svc.revoke_grant(user_id, grant_id))


@admin_router.post(
    "/{user_id}/payments/{payment_id}/refund",
    response_model=s.RefundOut,
    status_code=status.HTTP_201_CREATED,
    summary="Refund a web payment (in full unless an amount is given)",
)
async def staff_refund(
    user_id: uuid.UUID,
    payment_id: uuid.UUID,
    body: s.StaffRefundIn,
    staff: BillingManager,
    svc: Service,
) -> s.RefundOut:
    refund = await svc.staff_refund(
        staff.user_id, user_id, payment_id, body.amount_minor, body.reason
    )
    return s.RefundOut.model_validate(refund)


# --- staff: catalogue, refunds, events -----------------------------------------------------


async def _plan_admin(session: AsyncSession, plan: Plan) -> s.PlanAdminOut:
    pending = await session.scalar(
        select(PriceChange).where(
            PriceChange.plan_id == plan.id, PriceChange.status == ChangeStatus.PENDING
        )
    )
    return s.PlanAdminOut(
        **plan_out(plan).model_dump(),
        id=plan.id,
        active=plan.active,
        sort=plan.sort,
        raw_allowances=dict(plan.allowances),
        store_product_ids=dict(plan.store_product_ids),
        pending_price_change=s.PriceChangeOut.model_validate(pending) if pending else None,
    )


@admin_billing_router.get("/plans", response_model=list[s.PlanAdminOut])
async def admin_plans(_: BillingReader, session: DbSession) -> list[s.PlanAdminOut]:
    rows = await load_plans(session)
    await session.commit()
    return [await _plan_admin(session, p) for p in rows]


@admin_billing_router.patch(
    "/plans/{code}", response_model=s.PlanAdminOut, summary="Edit a plan (not its price)"
)
async def update_plan(
    code: str, body: s.PlanUpdate, _: PlansManager, svc: Service
) -> s.PlanAdminOut:
    changes = body.model_dump(exclude_unset=True, exclude={"reason"})
    unknown = set((body.allowances or {}) | (body.credits or {})) - set(USAGE_KINDS)
    if unknown:
        raise AppError(
            status=422, code="usage_kind_unknown", title=f"Unknown usage: {sorted(unknown)[0]}"
        )
    if "allowances" in changes:
        changes["allowances"] = {
            k: v.model_dump(exclude_defaults=True) | {"limit": v.limit, "per": v.per}
            for k, v in (body.allowances or {}).items()
        }
    plan = await svc.update_plan(code, changes)
    return await _plan_admin(svc.session, plan)


@admin_billing_router.post(
    "/plans/{code}/price-changes",
    response_model=s.PriceChangeOut,
    status_code=status.HTTP_201_CREATED,
    summary="Propose a new price; another person must approve it",
)
async def propose_price(
    code: str, body: s.PriceChangeIn, staff: PlansManager, svc: Service
) -> s.PriceChangeOut:
    row = await svc.propose_price(staff.user_id, code, body.price_minor, body.reason)
    return s.PriceChangeOut.model_validate(row)


@admin_billing_router.post(
    "/price-changes/{change_id}/{decision}",
    response_model=s.PriceChangeOut,
    summary="Approve (by someone other than the proposer) or reject a price change",
)
async def decide_price(
    change_id: uuid.UUID,
    decision: Literal["approve", "reject"],
    body: s.DecisionIn,
    staff: PlansManager,
    svc: Service,
) -> s.PriceChangeOut:
    row = await svc.decide_price(staff.user_id, change_id, decision == "approve")
    return s.PriceChangeOut.model_validate(row)


@admin_billing_router.get("/refunds", response_model=list[s.RefundAdminOut])
async def refund_queue(
    _: BillingReader,
    svc: Service,
    status_: Annotated[RefundStatus | None, Query(alias="status")] = RefundStatus.REQUESTED,
) -> list[s.RefundAdminOut]:
    stmt = select(Refund).order_by(Refund.created_at).limit(200)
    if status_ is not None:
        stmt = stmt.where(Refund.status == status_)
    refunds = list(await svc.session.scalars(stmt))
    payments = {
        p.id: p
        for p in await svc.session.scalars(
            select(Payment).where(Payment.id.in_([r.payment_id for r in refunds]))
        )
    }
    views = {p.id: p for p in await payments_out(svc.session, svc, list(payments.values()))}
    return [
        s.RefundAdminOut(**s.RefundOut.model_validate(r).model_dump(), payment=views[r.payment_id])
        for r in refunds
    ]


@admin_billing_router.post("/refunds/{refund_id}/decide", response_model=s.RefundOut)
async def decide_refund(
    refund_id: uuid.UUID, body: s.RefundDecisionIn, staff: BillingManager, svc: Service
) -> s.RefundOut:
    refund = await svc.decide_refund(staff.user_id, refund_id, body.approve, body.note)
    return s.RefundOut.model_validate(refund)


@admin_billing_router.post(
    "/sandbox/subscriptions/{subscription_id}/renew",
    response_model=s.SubscriptionOut,
    summary="Sandbox only: charge the next period now (paid or failed)",
)
async def sandbox_renew(
    subscription_id: uuid.UUID, body: s.SandboxRenewIn, _: BillingManager, svc: Service
) -> s.SubscriptionOut:
    return s.SubscriptionOut.model_validate(await svc.sandbox_renew(subscription_id, body.outcome))


@admin_billing_router.get(
    "/events", response_model=list[s.WebhookEventOut], summary="Latest provider events"
)
async def events(
    _: BillingReader,
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[s.WebhookEventOut]:
    rows = await session.scalars(
        select(WebhookEvent).order_by(WebhookEvent.received_at.desc()).limit(limit)
    )
    return [s.WebhookEventOut.model_validate(r) for r in rows]

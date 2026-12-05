"""GST invoices for web payments (PRD SUB-FR-11).

One invoice per successful web payment, numbered within the Indian financial year. Seller
details come from settings and are copied onto the invoice when it is issued. Until a GSTIN is
configured every invoice is a specimen, marked "Specimen - not a tax invoice".
"""

import html
from datetime import datetime
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from deutschai.modules.billing.gst import STATES, financial_year, invoice_number, split_inclusive
from deutschai.modules.billing.models import Invoice, InvoiceCounter, Payment
from deutschai.platform.config import Settings

SPECIMEN = "Specimen - not a tax invoice"


def seller(settings: Settings) -> dict[str, str | None]:
    return {
        "legal_name": settings.seller_legal_name,
        "address": settings.seller_address,
        "state_code": settings.seller_state_code,
        "gstin": settings.seller_gstin,
        "sac": settings.invoice_sac_code,
    }


async def _next_number(session: AsyncSession, fy: str) -> int:
    stmt = (
        insert(InvoiceCounter)
        .values(financial_year=fy, last_number=1)
        .on_conflict_do_update(
            index_elements=[InvoiceCounter.financial_year],
            set_={"last_number": InvoiceCounter.last_number + 1},
        )
        .returning(InvoiceCounter.last_number)
    )
    return int((await session.execute(stmt)).scalar_one())


async def issue(
    session: AsyncSession,
    settings: Settings,
    payment: Payment,
    *,
    buyer_state: str,
    description: str,
    rate_bp: int,
) -> Invoice:
    """The invoice for a payment, created once (the caller commits)."""
    existing = await session.scalar(select(Invoice).where(Invoice.payment_id == payment.id))
    if existing is not None:
        return existing
    paid = payment.paid_at or payment.created_at
    local = paid.astimezone(ZoneInfo(settings.billing_timezone))
    fy = financial_year(local.year, local.month)
    tax = split_inclusive(
        payment.amount_minor,
        rate_bp,
        buyer_state=buyer_state,
        seller_state=settings.seller_state_code,
    )
    row = Invoice(
        number=invoice_number(fy, await _next_number(session, fy)),
        payment_id=payment.id,
        user_id=payment.user_id,
        buyer_state=buyer_state,
        seller=seller(settings) | {"rate_bp": str(rate_bp)},
        description=description[:200],
        taxable_minor=tax.taxable_minor,
        cgst_minor=tax.cgst_minor,
        sgst_minor=tax.sgst_minor,
        igst_minor=tax.igst_minor,
        total_minor=tax.total_minor,
        specimen=not settings.seller_gstin,
    )
    session.add(row)
    await session.flush()
    return row


def rupees(minor: int) -> str:
    return f"₹{minor // 100:,}.{minor % 100:02d}"


def render_html(invoice: Invoice, issued_at: datetime, tz: str) -> str:
    """A printable invoice page (the learner saves it as PDF from the browser)."""
    s = invoice.seller
    e = html.escape
    rate = int(s.get("rate_bp") or 1800) / 100
    state = f"{invoice.buyer_state} - {STATES.get(invoice.buyer_state, 'Unknown')}"
    customer = (
        f"Customer ID {e(str(invoice.user_id))}"
        if invoice.user_id
        else "Customer account deleted; invoice kept as tax law requires"
    )
    rows = [("Taxable value", invoice.taxable_minor)]
    if invoice.igst_minor:
        rows.append((f"IGST {rate:g}%", invoice.igst_minor))
    else:
        rows += [
            (f"CGST {rate / 2:g}%", invoice.cgst_minor),
            (f"SGST {rate / 2:g}%", invoice.sgst_minor),
        ]
    lines = "".join(f"<tr><td>{e(k)}</td><td>{rupees(v)}</td></tr>" for k, v in rows)
    title = SPECIMEN if invoice.specimen else "Tax invoice"
    banner = (
        f'<p class="specimen">{SPECIMEN}. The seller\'s GST registration is not configured.</p>'
        if invoice.specimen
        else ""
    )
    sac = f"<dt>SAC</dt><dd>{e(s['sac'])}</dd>" if s.get("sac") else ""
    when = issued_at.astimezone(ZoneInfo(tz)).strftime("%d %b %Y")
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>{e(title)} {e(invoice.number)}</title>
<style>
body{{font:15px/1.5 system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 16px;
color:#111}}
h1{{font-size:22px}} table{{width:100%;border-collapse:collapse;margin:16px 0}}
td{{padding:6px 0;border-bottom:1px solid #ddd}} td:last-child{{text-align:right}}
.total td{{font-weight:600;border-bottom:2px solid #111}}
.specimen{{border:2px solid #b45309;color:#92400e;padding:8px 12px;font-weight:600}}
dl{{display:grid;grid-template-columns:max-content 1fr;gap:2px 16px}} dt{{color:#555}}
</style></head><body>
<h1>{e(title)}</h1>{banner}
<dl>
<dt>Invoice number</dt><dd>{e(invoice.number)}</dd>
<dt>Date</dt><dd>{when}</dd>
<dt>Seller</dt><dd>{e(s.get("legal_name") or "Seller name not configured")}</dd>
<dt>Address</dt><dd>{e(s.get("address") or "-")}</dd>
<dt>GSTIN</dt><dd>{e(s.get("gstin") or "Not registered (specimen)")}</dd>
<dt>Place of supply</dt><dd>{e(state)}</dd>
<dt>Service</dt><dd>{e(invoice.description)}</dd>{sac}
</dl>
<table>{lines}<tr class="total"><td>Total (GST included)</td>
<td>{rupees(invoice.total_minor)}</td></tr></table>
<p>Price includes GST. {customer}.</p>
</body></html>"""

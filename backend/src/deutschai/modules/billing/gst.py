"""GST on inclusive prices, and the state codes used on Indian invoices (PRD SUB-FR-11).

Prices are shown and charged inclusive of GST (SUB-FR-03), so tax is taken out of the total:
taxable value = total / (1 + rate), rounded to the paisa, and the remainder is tax. Within the
seller's state the tax is split equally into CGST and SGST; across states it is IGST.
"""

from dataclasses import dataclass

# GST state and union-territory codes (the first two digits of a GSTIN).
STATES: dict[str, str] = {
    "01": "Jammu and Kashmir",
    "02": "Himachal Pradesh",
    "03": "Punjab",
    "04": "Chandigarh",
    "05": "Uttarakhand",
    "06": "Haryana",
    "07": "Delhi",
    "08": "Rajasthan",
    "09": "Uttar Pradesh",
    "10": "Bihar",
    "11": "Sikkim",
    "12": "Arunachal Pradesh",
    "13": "Nagaland",
    "14": "Manipur",
    "15": "Mizoram",
    "16": "Tripura",
    "17": "Meghalaya",
    "18": "Assam",
    "19": "West Bengal",
    "20": "Jharkhand",
    "21": "Odisha",
    "22": "Chhattisgarh",
    "23": "Madhya Pradesh",
    "24": "Gujarat",
    "26": "Dadra and Nagar Haveli and Daman and Diu",
    "27": "Maharashtra",
    "29": "Karnataka",
    "30": "Goa",
    "31": "Lakshadweep",
    "32": "Kerala",
    "33": "Tamil Nadu",
    "34": "Puducherry",
    "35": "Andaman and Nicobar Islands",
    "36": "Telangana",
    "37": "Andhra Pradesh",
    "38": "Ladakh",
}


@dataclass(frozen=True)
class TaxBreakdown:
    total_minor: int
    taxable_minor: int
    cgst_minor: int
    sgst_minor: int
    igst_minor: int

    @property
    def tax_minor(self) -> int:
        return self.cgst_minor + self.sgst_minor + self.igst_minor


def split_inclusive(
    total_minor: int, rate_bp: int, *, buyer_state: str, seller_state: str | None
) -> TaxBreakdown:
    """The GST inside an inclusive price. ``rate_bp`` is the rate in basis points (1800 = 18%).

    Without a seller state the supply is treated as inter-state (IGST); such invoices are
    specimens anyway until the seller's details are configured.
    """
    if total_minor < 0 or not 0 <= rate_bp <= 10_000:
        raise ValueError("invalid amount or rate")
    taxable = (total_minor * 10_000 * 2 + (10_000 + rate_bp)) // ((10_000 + rate_bp) * 2)
    tax = total_minor - taxable
    if seller_state is not None and buyer_state == seller_state:
        cgst = tax // 2
        return TaxBreakdown(total_minor, taxable, cgst, tax - cgst, 0)
    return TaxBreakdown(total_minor, taxable, 0, 0, tax)


def financial_year(year: int, month: int) -> str:
    """Indian financial year (April to March), as on invoices: "2026-27"."""
    start = year if month >= 4 else year - 1
    return f"{start}-{(start + 1) % 100:02d}"


def invoice_number(fy: str, n: int) -> str:
    """At most 16 characters, unique within the financial year (CGST Rules, rule 46):
    "DAI/2627/000042"."""
    return f"DAI/{fy[2:4]}{fy[5:7]}/{n:06d}"

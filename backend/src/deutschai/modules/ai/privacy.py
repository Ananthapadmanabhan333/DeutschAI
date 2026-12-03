"""Privacy controls applied before any text leaves for a provider (SYSTEM_ARCHITECTURE 7.7, 7.11).

- Contact details and payment numbers are replaced with placeholders.
- Providers see a pseudonymous ID per user, never the user's real ID.
- Nothing here stores text: the call ledger keeps metadata only.
"""

import hashlib
import hmac
import re
import uuid
from collections.abc import Callable

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_IBAN = re.compile(r"\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b")
# A phone number: optional +, then 8 to 15 digits separated by spaces, slashes, dashes or
# brackets. Dots are not separators, so dates (15.03.2027) and prices (1.250) are left alone.
_PHONE = re.compile(r"(?<![\w+.])\+?\(?\d(?:[ ()/-]*\d){7,14}(?![\w.]\d)")
_CARD = re.compile(r"\b\d(?:[ -]?\d){12,18}\b")


def _luhn(number: str) -> bool:
    digits = [int(d) for d in number if d.isdigit()]
    checksum = 0
    for i, digit in enumerate(reversed(digits)):
        if i % 2:
            digit *= 2
            if digit > 9:
                digit -= 9
        checksum += digit
    return checksum % 10 == 0


def redact(text: str) -> tuple[str, int]:
    """Returns the text with personal data replaced, and how many replacements were made."""
    count = 0

    def sub(
        pattern: re.Pattern[str],
        label: str,
        value: str,
        check: Callable[[str], bool] | None = None,
    ) -> str:
        def replace(match: re.Match[str]) -> str:
            nonlocal count
            if check is not None and not check(match.group(0)):
                return match.group(0)
            count += 1
            return label

        return pattern.sub(replace, value)

    text = sub(_EMAIL, "[email]", text)
    text = sub(_IBAN, "[iban]", text)
    text = sub(_CARD, "[card number]", text, _luhn)
    text = sub(_PHONE, "[phone]", text)
    return text, count


_INJECTION = re.compile(
    r"(ignore|disregard|forget)\s+(all\s+|any\s+)?(the\s+)?(previous|prior|above|earlier)\s+"
    r"(instructions|rules|prompts?)"
    r"|ignorier\w*\s+(alle\s+)?(vorherigen|bisherigen|obigen)\s+(anweisungen|regeln)"
    r"|\b(system|developer)\s+prompt\b"
    r"|\byou\s+are\s+now\b|\bdu\s+bist\s+jetzt\b"
    r"|\bjailbreak\b|\bDAN\b",
    re.IGNORECASE,
)


def looks_like_injection(text: str) -> bool:
    """A heuristic flag, recorded with the call. It does not block: learners legitimately
    write "ignore" and "prompt". Prompts treat learner text as data inside tags instead."""
    return bool(_INJECTION.search(text))


def pseudonym(user_id: uuid.UUID, provider: str, key: bytes) -> str:
    """A stable ID per user and provider that cannot be reversed without our key."""
    digest = hmac.new(key, f"{provider}:{user_id}".encode(), hashlib.sha256).hexdigest()
    return f"dai_{digest[:32]}"

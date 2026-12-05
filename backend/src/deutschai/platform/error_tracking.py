"""Error tracking with Sentry (docs/LAUNCH.md), off unless ``DEUTSCHAI_SENTRY_DSN`` is set.

Reports carry the error, its stack and the route, never what learners wrote or said: request
bodies, query strings, cookies and auth headers are dropped before anything leaves the
server, local variables are not captured, and Sentry's own personal-data collection is off.
"""

from typing import Any

from deutschai import __version__
from deutschai.platform.config import Settings

DROPPED_HEADERS = {"authorization", "cookie", "x-razorpay-signature", "x-api-key"}


def scrub(event: dict[str, Any], _hint: dict[str, Any] | None = None) -> dict[str, Any]:
    """Removes anything that could hold personal data or secrets from a report."""
    request = event.get("request")
    if isinstance(request, dict):
        for key in ("data", "cookies", "query_string", "env"):
            request.pop(key, None)
        headers = request.get("headers")
        if isinstance(headers, dict):
            request["headers"] = {
                k: v for k, v in headers.items() if k.lower() not in DROPPED_HEADERS
            }
        url = request.get("url")
        if isinstance(url, str):
            request["url"] = url.split("?")[0]
    event.pop("user", None)
    return event


def init_error_tracking(settings: Settings, component: str) -> bool:
    """Starts Sentry for this process when a DSN is configured; returns whether it did."""
    if settings.sentry_dsn is None:
        return False
    import sentry_sdk

    sentry_sdk.init(
        dsn=settings.sentry_dsn.get_secret_value(),
        environment=settings.environment.value,
        release=f"deutschai-api@{__version__}",
        # Collect as little as possible at the source; ``scrub`` then removes anything left.
        data_collection={
            "user_info": False,
            "cookies": {"mode": "off"},
            "http_headers": {"request": {"mode": "allowlist", "terms": ["user-agent"]}},
            "http_bodies": [],
            "url_query_params": {"mode": "off"},
            "gen_ai": {"inputs": False, "outputs": False},
            "database_query_data": False,
            "queues": False,
            "stack_frame_variables": False,
        },
        max_request_body_size="never",
        traces_sample_rate=settings.sentry_traces_sample_rate,
        before_send=scrub,  # type: ignore[arg-type]
        before_send_transaction=scrub,  # type: ignore[arg-type]
    )
    sentry_sdk.set_tag("component", component)
    return True

"""A small load test of the learner API (docs/PERFORMANCE.md).

    uv run --env-file .env python -m deutschai.loadtest --users 10,50,100 --seconds 20

Each virtual learner signs in with a locally minted token (HS256, so local development only)
and repeats what the app does when a learner opens it and moves around: their profile, the
course list, today's goal, progress, plan, notifications and the review queue, with a short
pause between pages. It reports latency (p50, p90, p99) and errors per route for each number of
learners. Learners are the same fixed IDs on every run (``loadtest-<n>``), created on first use.

Numbers from a laptop running everything in Docker show relative cost and regressions, not
production capacity (X-NFR-20 needs a run against the staging stack).
"""

import argparse
import asyncio
import random
import statistics
import time
import uuid
from collections import defaultdict
from dataclasses import dataclass, field

import httpx
import jwt

from deutschai.platform.config import get_settings

ROUTES: tuple[tuple[str, str], ...] = (
    ("me", "/v1/me"),
    ("app config", "/v1/app-config"),
    ("courses", "/v1/courses?limit=20"),
    ("motivation", "/v1/me/motivation"),
    ("insights", "/v1/insights"),
    ("recommendations", "/v1/insights/recommendations"),
    ("billing account", "/v1/billing/account"),
    ("notifications", "/v1/notifications?limit=20"),
    ("review queue", "/v1/review/queue"),
    ("mistakes", "/v1/mistakes/summary"),
)
NAMESPACE = uuid.UUID("6f0c2b52-4d38-4a2e-9a4e-2f1b0a3d5c71")


@dataclass
class Results:
    latencies: dict[str, list[float]] = field(default_factory=lambda: defaultdict(list))
    errors: dict[str, int] = field(default_factory=lambda: defaultdict(int))
    statuses: dict[int, int] = field(default_factory=lambda: defaultdict(int))
    exceptions: dict[str, int] = field(default_factory=lambda: defaultdict(int))


def token(user_id: uuid.UUID) -> str:
    settings = get_settings()
    secret = settings.supabase_jwt_secret
    if secret is None or settings.is_production:
        raise SystemExit("The load test mints HS256 tokens: local development only.")
    now = int(time.time())
    return jwt.encode(
        {
            "sub": str(user_id),
            "aud": settings.supabase_jwt_audience,
            "iss": settings.supabase_issuer,
            "iat": now,
            "exp": now + 3600,
            "role": "authenticated",
            "aal": "aal1",
        },
        secret.get_secret_value(),
        algorithm="HS256",
    )


async def learner(
    client: httpx.AsyncClient, n: int, until: float, results: Results, think: float
) -> None:
    user_id = uuid.uuid5(NAMESPACE, f"loadtest-{n}")
    headers = {"Authorization": f"Bearer {token(user_id)}"}
    # A profile, as onboarding would leave it (the dashboard expects one).
    await client.put("/v1/me/profile", json={"display_name": f"Load {n}"}, headers=headers)
    while time.monotonic() < until:
        for name, path in ROUTES:
            if time.monotonic() >= until:
                return
            start = time.perf_counter()
            try:
                response = await client.get(path, headers=headers)
                results.statuses[response.status_code] += 1
                if response.status_code >= 400:
                    results.errors[name] += 1
            except httpx.HTTPError as exc:
                results.errors[name] += 1
                results.exceptions[type(exc).__name__] += 1
                continue
            results.latencies[name].append((time.perf_counter() - start) * 1000)
            await asyncio.sleep(random.uniform(0, think))  # noqa: S311 - pacing, not security


def percentile(values: list[float], p: float) -> float:
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, round(p / 100 * (len(ordered) - 1)))]


async def run(base_url: str, users: int, seconds: float, think: float) -> Results:
    results = Results()
    limits = httpx.Limits(max_connections=users, max_keepalive_connections=users)
    async with httpx.AsyncClient(base_url=base_url, timeout=30, limits=limits) as client:
        until = time.monotonic() + seconds
        await asyncio.gather(*(learner(client, n, until, results, think) for n in range(users)))
    return results


def report(users: int, seconds: float, results: Results) -> None:
    total = sum(len(v) for v in results.latencies.values())
    print(
        f"\n{users} learners, {seconds:.0f} s: {total} requests, {total / seconds:.1f} per second"
    )
    print(f"{'route':<18}{'n':>6}{'p50 ms':>9}{'p90 ms':>9}{'p99 ms':>9}{'errors':>8}")
    for name, _ in ROUTES:
        values = results.latencies.get(name, [])
        if not values:
            print(f"{name:<18}{0:>6}{'-':>9}{'-':>9}{'-':>9}{results.errors[name]:>8}")
            continue
        print(
            f"{name:<18}{len(values):>6}{statistics.median(values):>9.0f}"
            f"{percentile(values, 90):>9.0f}{percentile(values, 99):>9.0f}"
            f"{results.errors[name]:>8}"
        )
    everything = [v for values in results.latencies.values() for v in values]
    if everything:
        print(
            f"{'all':<18}{len(everything):>6}{statistics.median(everything):>9.0f}"
            f"{percentile(everything, 90):>9.0f}{percentile(everything, 99):>9.0f}"
            f"{sum(results.errors.values()):>8}"
        )
    print("status codes:", dict(sorted(results.statuses.items())))
    if results.exceptions:
        print("connection errors:", dict(results.exceptions))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--base-url", default="http://localhost:8000")
    parser.add_argument("--users", default="10,50", help="comma-separated, one run each")
    parser.add_argument("--seconds", type=float, default=20)
    parser.add_argument("--think", type=float, default=0.5, help="max pause between pages (s)")
    args = parser.parse_args()
    for users in (int(u) for u in args.users.split(",")):
        results = asyncio.run(run(args.base_url, users, args.seconds, args.think))
        report(users, args.seconds, results)


if __name__ == "__main__":
    main()

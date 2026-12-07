"""Redis client (cache, rate limits, broker, pub/sub). Redis never holds the source of truth."""

from redis.asyncio import Redis

from deutschai.platform.config import Settings


def create_redis(settings: Settings) -> Redis | None:
    if settings.redis_url is None:
        return None
    return Redis.from_url(
        str(settings.redis_url),
        decode_responses=True,
        socket_connect_timeout=3,
        socket_timeout=3,
        health_check_interval=30,
        client_name=settings.service_name,
    )


async def ping_redis(client: Redis) -> None:
    ok = await client.ping()
    if ok is not True:
        raise ConnectionError("Redis PING did not return PONG")

"""Print the OpenAPI schema without connecting to any service.

Used to generate the TypeScript API client:  uv run python -m deutschai.export_openapi
"""

import json
import sys

from deutschai.main import create_app
from deutschai.platform.config import Environment, Settings


def main() -> None:
    settings = Settings(
        environment=Environment.TEST,
        database_url="postgresql+asyncpg://openapi:openapi@localhost:5432/openapi",  # type: ignore[arg-type]
        redis_url="redis://localhost:6379/0",  # type: ignore[arg-type]
        log_level="ERROR",
    )
    app = create_app(settings)
    json.dump(app.openapi(), sys.stdout, indent=2, sort_keys=True)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()

"""The OpenAPI schema the web and mobile clients are generated from."""

from deutschai.main import create_app
from tests.conftest import make_settings


def test_schema_names_are_unique_across_modules() -> None:
    # Two response models with the same class name in different modules get long,
    # module-qualified names, which breaks the generated client's types (found twice: in
    # phases 9 and 11). Give each model a unique name instead.
    names = create_app(make_settings()).openapi()["components"]["schemas"]
    qualified = sorted(n for n in names if n.startswith("deutschai__"))
    assert qualified == []

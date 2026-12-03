from deutschai.platform.db import engine_options
from tests.conftest import make_settings


def test_direct_connection_keeps_statement_cache() -> None:
    url, options = engine_options(make_settings())
    assert "prepared_statement_cache_size" not in url.query
    assert "statement_cache_size" not in options["connect_args"]
    assert options["pool_pre_ping"] is True


def test_transaction_pooler_disables_prepared_statement_caching() -> None:
    url, options = engine_options(make_settings(database_uses_transaction_pooler=True))
    assert url.query["prepared_statement_cache_size"] == "0"
    assert options["connect_args"]["statement_cache_size"] == 0
    names = {options["connect_args"]["prepared_statement_name_func"]() for _ in range(3)}
    assert len(names) == 3  # unique statement names per checkout

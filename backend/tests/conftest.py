import os

import pytest


@pytest.fixture
def database_url() -> str:
    url = os.environ.get("AUTOPARTS_TEST_DATABASE_URL")
    if not url:
        pytest.skip("Set AUTOPARTS_TEST_DATABASE_URL to a migrated test PostgreSQL database")
    return url

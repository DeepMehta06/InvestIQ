import pytest


@pytest.fixture(scope="session")
def anyio_backend():
    """Anyio backend."""
    return "asyncio"

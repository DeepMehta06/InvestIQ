import numpy as np
import pandas as pd
import pytest

TICKERS = ["AAA", "BBB", "CCC", "DDD"]
ANNUAL_DRIFT = np.array([0.20, 0.15, 0.10, 0.25])
DAILY_VOL = np.array([0.010, 0.012, 0.008, 0.020])


@pytest.fixture(scope="session")
def anyio_backend():
    """Run anyio-based tests on asyncio."""
    return "asyncio"


@pytest.fixture(scope="session")
def synthetic_returns() -> pd.DataFrame:
    """Seeded daily returns with exact target means and mild correlation."""
    rng = np.random.default_rng(42)
    n_days = 600
    common = rng.standard_normal((n_days, 1))
    idio = rng.standard_normal((n_days, len(TICKERS)))
    noise = (0.5 * common + idio) * DAILY_VOL
    noise = noise - noise.mean(axis=0)
    values = noise + ANNUAL_DRIFT / 252
    index = pd.bdate_range("2022-01-03", periods=n_days)
    return pd.DataFrame(values, index=index, columns=TICKERS)


@pytest.fixture(scope="session")
def long_returns() -> pd.DataFrame:
    """Seeded 1500-day returns with persistent drift, long enough for the ML path."""
    rng = np.random.default_rng(11)
    n_days = 1500
    drift = np.zeros((n_days, len(TICKERS)))
    for t in range(1, n_days):
        drift[t] = 0.98 * drift[t - 1] + rng.normal(0, 0.0006, len(TICKERS))
    values = drift + ANNUAL_DRIFT / 252 + rng.normal(0, 0.01, (n_days, len(TICKERS)))
    index = pd.bdate_range("2018-01-01", periods=n_days)
    return pd.DataFrame(values, index=index, columns=TICKERS)


@pytest.fixture(scope="session")
def long_prices(long_returns: pd.DataFrame) -> pd.DataFrame:
    """Price series that reproduce the long returns exactly."""
    return 100.0 * (1.0 + long_returns).cumprod()


@pytest.fixture(scope="session")
def synthetic_prices(synthetic_returns: pd.DataFrame) -> pd.DataFrame:
    """Price series that reproduce the synthetic returns exactly."""
    return 100.0 * (1.0 + synthetic_returns).cumprod()

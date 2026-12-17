from unittest.mock import MagicMock, patch

import pandas as pd
import pytest

from backend.data.fetcher import compute_log_returns, compute_simple_returns


def test_log_returns_shape():
    """Log returns should have one fewer row than prices."""
    import numpy as np

    prices = pd.DataFrame(
        {"AAPL": [100.0, 102.0, 101.0, 105.0]},
        index=pd.date_range("2024-01-01", periods=4),
    )
    returns = compute_log_returns(prices)
    assert returns.shape == (3, 1)


def test_log_returns_values():
    """Log returns should match ln(P_t / P_{t-1})."""
    import numpy as np

    prices = pd.DataFrame(
        {"AAPL": [100.0, 110.0]}, index=pd.date_range("2024-01-01", periods=2)
    )
    returns = compute_log_returns(prices)
    expected = np.log(110.0 / 100.0)
    assert abs(returns["AAPL"].iloc[0] - expected) < 1e-10


def test_simple_returns_values():
    """Simple returns should match P_t / P_{t-1} - 1."""
    prices = pd.DataFrame(
        {"AAPL": [100.0, 110.0, 99.0]}, index=pd.date_range("2024-01-01", periods=3)
    )
    returns = compute_simple_returns(prices)
    assert returns.shape == (2, 1)
    assert returns["AAPL"].iloc[0] == pytest.approx(0.10)
    assert returns["AAPL"].iloc[1] == pytest.approx(-0.10)


def _download_stub(frame):
    def fake(*args, **kwargs):
        return frame

    return fake


def test_unknown_ticker_gets_specific_error(monkeypatch, tmp_path):
    """A ticker Yahoo returns nothing for is reported as missing, not short."""
    from backend.data import fetcher

    index = pd.date_range("2022-01-03", periods=300, freq="B")
    columns = pd.MultiIndex.from_product([["Close"], ["AAPL", "NOPE"]])
    frame = pd.DataFrame(index=index, columns=columns, dtype=float)
    frame[("Close", "AAPL")] = 100.0
    monkeypatch.setattr(fetcher.yf, "download", _download_stub(frame))
    monkeypatch.setattr(fetcher.settings, "cache_dir", tmp_path)
    with pytest.raises(ValueError, match="No price data found for NOPE"):
        fetcher.fetch_prices(["AAPL", "NOPE"], "2022-01-01", "2023-06-01")


def test_short_history_keeps_insufficient_data_error(monkeypatch, tmp_path):
    """A ticker with some but too little data keeps the insufficient-data error."""
    from backend.data import fetcher

    index = pd.date_range("2024-01-01", periods=50, freq="B")
    columns = pd.MultiIndex.from_product([["Close"], ["AAPL", "NEW"]])
    frame = pd.DataFrame(100.0, index=index, columns=columns)
    monkeypatch.setattr(fetcher.yf, "download", _download_stub(frame))
    monkeypatch.setattr(fetcher.settings, "cache_dir", tmp_path)
    with pytest.raises(ValueError, match="Insufficient data: AAPL"):
        fetcher.fetch_prices(["AAPL", "NEW"], "2024-01-01", "2024-03-15")


def _good_frame() -> pd.DataFrame:
    index = pd.date_range("2022-01-03", periods=300, freq="B")
    columns = pd.MultiIndex.from_product([["Close"], ["AAPL", "MSFT"]])
    return pd.DataFrame(100.0, index=index, columns=columns)


def test_corrupt_cache_file_is_discarded_and_refetched(monkeypatch, tmp_path):
    """A truncated cache file no longer breaks every later request."""
    from backend.data import fetcher

    calls = []

    def download(*args, **kwargs):
        calls.append(1)
        return _good_frame()

    monkeypatch.setattr(fetcher.yf, "download", download)
    monkeypatch.setattr(fetcher.settings, "cache_dir", tmp_path)
    (tmp_path / "AAPL_MSFT_2022-01-01_2023-06-01.parquet").write_bytes(b"PAR1 trunc")
    prices = fetcher.fetch_prices(["AAPL", "MSFT"], "2022-01-01", "2023-06-01")
    assert list(prices.columns) == ["AAPL", "MSFT"]
    assert len(calls) == 1
    again = fetcher.fetch_prices(["AAPL", "MSFT"], "2022-01-01", "2023-06-01")
    assert len(calls) == 1
    pd.testing.assert_frame_equal(prices, again, check_freq=False)
    assert not list(tmp_path.glob("*.tmp"))


def test_concurrent_requests_share_one_download(monkeypatch, tmp_path):
    """Two simultaneous requests for one basket download once and both succeed."""
    import threading
    import time

    from backend.data import fetcher

    calls = []

    def slow_download(*args, **kwargs):
        calls.append(1)
        time.sleep(0.2)
        return _good_frame()

    monkeypatch.setattr(fetcher.yf, "download", slow_download)
    monkeypatch.setattr(fetcher.settings, "cache_dir", tmp_path)
    results = []
    threads = [
        threading.Thread(
            target=lambda: results.append(
                fetcher.fetch_prices(["AAPL", "MSFT"], "2022-01-01", "2023-06-01")
            )
        )
        for _ in range(2)
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert len(results) == 2
    assert len(calls) == 1

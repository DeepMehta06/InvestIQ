"""Compare return estimators out-of-sample on real market data.

Usage:
    python scripts/evaluate_estimators.py AAPL MSFT NVDA JPM KO XOM \
        --start 2015-01-01 --end 2025-01-01
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.data.fetcher import compute_simple_returns, fetch_prices  # noqa: E402
from backend.evaluation.walk_forward import compare_estimators  # noqa: E402


def main() -> None:
    """Fetch data, run the walk-forward comparison, and print a table."""
    parser = argparse.ArgumentParser()
    parser.add_argument("tickers", nargs="+")
    parser.add_argument("--start", default="2015-01-01")
    parser.add_argument("--end", default="2025-01-01")
    parser.add_argument("--objective", default="max_sharpe")
    parser.add_argument("--train-days", type=int, default=504)
    parser.add_argument("--test-days", type=int, default=63)
    args = parser.parse_args()

    prices = fetch_prices(args.tickers, args.start, args.end)
    returns = compute_simple_returns(prices[args.tickers])
    results = compare_estimators(
        returns, args.objective, args.train_days, args.test_days
    )

    header = f"{'estimator':<11}{'windows':>8}{'return':>9}{'vol':>8}{'sharpe':>8}{'maxDD':>9}{'maxW':>7}"
    sys.stdout.write(header + "\n")
    for r in results:
        sys.stdout.write(
            f"{r.estimator:<11}{r.n_windows:>8}{r.annual_return:>9.2%}"
            f"{r.annual_volatility:>8.2%}{r.sharpe:>8.2f}"
            f"{r.max_drawdown:>9.2%}{r.avg_max_weight:>7.2f}\n"
        )


if __name__ == "__main__":
    main()

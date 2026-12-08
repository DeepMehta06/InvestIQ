"""Compare return estimators and the ML strategy out-of-sample on real market data.

Usage:
    python scripts/evaluate_estimators.py AAPL MSFT NVDA JPM KO XOM \
        --start 2012-01-01 --end 2025-01-01 --with-ml

Without --with-ml only the three historical estimators are compared (504-day
training windows). With --with-ml the ML strategies and an equal-weight baseline
are added and every strategy uses the longer ML training window; ML retrains
every window, so expect several minutes.
"""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from backend.core.config import settings  # noqa: E402
from backend.data.fetcher import compute_simple_returns, fetch_prices  # noqa: E402
from backend.evaluation.walk_forward import (  # noqa: E402
    compare_estimators,
    compare_with_ml,
)


def main() -> None:
    """Fetch data, run the walk-forward comparison, and print a table."""
    parser = argparse.ArgumentParser()
    parser.add_argument("tickers", nargs="+")
    parser.add_argument("--start", default="2015-01-01")
    parser.add_argument("--end", default="2025-01-01")
    parser.add_argument("--objective", default="max_sharpe")
    parser.add_argument("--train-days", type=int, default=None)
    parser.add_argument("--test-days", type=int, default=63)
    parser.add_argument("--with-ml", action="store_true")
    args = parser.parse_args()

    prices = fetch_prices(args.tickers, args.start, args.end)
    returns = compute_simple_returns(prices[args.tickers])
    if args.with_ml:
        results = compare_with_ml(
            returns, args.objective, args.train_days, args.test_days
        )
    else:
        results = compare_estimators(
            returns, args.objective, args.train_days or 504, args.test_days
        )

    train_days = args.train_days or (
        settings.ml_eval_train_days if args.with_ml else 504
    )
    sys.stdout.write(
        f"{len(returns)} days, train {train_days}, test {args.test_days}, "
        f"objective {args.objective}\n"
    )
    header = (
        f"{'strategy':<13}{'windows':>8}{'return':>9}{'vol':>8}"
        f"{'sharpe':>8}{'maxDD':>9}{'maxW':>7}{'failed':>8}"
    )
    sys.stdout.write(header + "\n")
    for r in results:
        sys.stdout.write(
            f"{r.estimator:<13}{r.n_windows:>8}{r.annual_return:>9.2%}"
            f"{r.annual_volatility:>8.2%}{r.sharpe:>8.2f}"
            f"{r.max_drawdown:>9.2%}{r.avg_max_weight:>7.2f}"
            f"{r.failed_windows:>8}\n"
        )


if __name__ == "__main__":
    main()

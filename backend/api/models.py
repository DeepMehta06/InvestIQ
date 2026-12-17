from typing import Optional

from pydantic import BaseModel, field_validator

from backend.core.config import settings
from backend.optimization.estimators import RETURN_ESTIMATORS


class BLView(BaseModel):
    """A single Black-Litterman investor view."""

    asset: str
    expected_return: float  # decimal, e.g. 0.25
    confidence: float  # decimal, 0.0 – 1.0

    @field_validator("confidence")
    @classmethod
    def confidence_in_range(cls, v: float) -> float:
        """Validate that confidence lies in (0, 1].

        Args:
            v: Confidence value supplied by the client.

        Returns:
            The validated confidence value.

        Raises:
            ValueError: If the value is outside (0, 1].
        """
        if not 0.0 < v <= 1.0:
            raise ValueError("confidence must be between 0 and 1")
        return v


class OptimizeRequest(BaseModel):
    """Request body for POST /api/v1/optimize."""

    assets: list[str]
    start_date: str  # YYYY-MM-DD
    end_date: str  # YYYY-MM-DD
    method: str  # "historical" | "ml" | "bl"
    objective: str  # "max_sharpe" | "min_variance" | "target_return"
    risk_free_rate: float = settings.risk_free_rate
    target_return: Optional[float] = None
    bl_views: Optional[list[BLView]] = None
    return_estimator: str = "sample"  # "sample" | "ewma" | "shrinkage"
    ml_blend: Optional[float] = None  # weight on ML forecast, 0.0 - 1.0

    @field_validator("method")
    @classmethod
    def valid_method(cls, v: str) -> str:
        """Validate the optimization method name.

        Args:
            v: Method identifier supplied by the client.

        Returns:
            The validated method identifier.

        Raises:
            ValueError: If the method is not historical, ml, or bl.
        """
        if v not in ("historical", "ml", "bl"):
            raise ValueError(f"method must be one of: historical, ml, bl. Got: {v}")
        return v

    @field_validator("return_estimator")
    @classmethod
    def valid_return_estimator(cls, v: str) -> str:
        """Validate the expected-return estimator name.

        Args:
            v: Estimator identifier supplied by the client.

        Returns:
            The validated estimator identifier.

        Raises:
            ValueError: If the estimator is not supported.
        """
        if v not in RETURN_ESTIMATORS:
            raise ValueError(
                f"return_estimator must be one of: {', '.join(RETURN_ESTIMATORS)}. Got: {v}"
            )
        return v

    @field_validator("ml_blend")
    @classmethod
    def valid_ml_blend(cls, v: Optional[float]) -> Optional[float]:
        """Validate the ML blend weight.

        Args:
            v: Weight on the ML forecast supplied by the client, or None.

        Returns:
            The validated weight.

        Raises:
            ValueError: If the weight is outside [0, 1].
        """
        if v is not None and not 0.0 <= v <= 1.0:
            raise ValueError("ml_blend must be between 0 and 1")
        return v

    @field_validator("objective")
    @classmethod
    def valid_objective(cls, v: str) -> str:
        """Validate the optimization objective name.

        Args:
            v: Objective identifier supplied by the client.

        Returns:
            The validated objective identifier.

        Raises:
            ValueError: If the objective is not supported.
        """
        if v not in ("max_sharpe", "min_variance", "target_return"):
            raise ValueError(
                f"objective must be one of: max_sharpe, min_variance, target_return. Got: {v}"
            )
        return v

    @field_validator("assets")
    @classmethod
    def min_assets(cls, v: list[str]) -> list[str]:
        """Validate that at least two assets are supplied.

        Args:
            v: Ticker symbols supplied by the client.

        Returns:
            The validated ticker list.

        Raises:
            ValueError: If fewer than two tickers are supplied.
        """
        if len(v) < 2:
            raise ValueError("At least 2 assets are required for optimization.")
        return v


class BacktestRequest(BaseModel):
    """Request body for POST /api/v1/backtest."""

    assets: list[str]
    start_date: str  # YYYY-MM-DD
    end_date: str  # YYYY-MM-DD
    objective: str = "max_sharpe"  # "max_sharpe" | "min_variance"
    risk_free_rate: float = settings.risk_free_rate
    train_days: int = settings.backtest_train_days
    test_days: int = settings.backtest_test_days
    include_ml: bool = False

    @field_validator("assets")
    @classmethod
    def min_assets(cls, v: list[str]) -> list[str]:
        """Require between two and thirty tickers."""
        if not 2 <= len(v) <= 30:
            raise ValueError("Choose between 2 and 30 assets.")
        return v

    @field_validator("objective")
    @classmethod
    def valid_objective(cls, v: str) -> str:
        """Backtests support only objectives that need no target."""
        if v not in ("max_sharpe", "min_variance"):
            raise ValueError("objective must be max_sharpe or min_variance.")
        return v

    @field_validator("train_days")
    @classmethod
    def valid_train(cls, v: int) -> int:
        """Training windows run from about 6 months to 8 years."""
        if not 126 <= v <= 2016:
            raise ValueError("train_days must be between 126 and 2016.")
        return v

    @field_validator("test_days")
    @classmethod
    def valid_test(cls, v: int) -> int:
        """Holding windows run from one week to one year."""
        if not 5 <= v <= 252:
            raise ValueError("test_days must be between 5 and 252.")
        return v

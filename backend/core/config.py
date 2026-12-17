from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration loaded from .env and environment."""

    # Paths
    project_root: Path = Path(__file__).resolve().parents[2]
    cache_dir: Path = project_root / "data_cache"

    # API
    port: int = 8000
    version: str = "0.1.0"
    app_title: str = "Portfolio Optimization Engine"
    app_description: str = (
        "Markowitz, ML-enhanced, and Black-Litterman portfolio optimization API."
    )
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ]

    # Persistence and auth
    database_url: str = f"sqlite:///{(project_root / 'investiq.db').as_posix()}"
    session_cookie_name: str = "iq_session"
    csrf_header_name: str = "X-CSRF-Token"
    session_ttl_days: int = 14
    cookie_secure: bool = False
    password_min_length: int = 10
    password_max_length: int = 256
    reset_token_ttl_minutes: int = 30
    login_max_failures: int = 5
    login_lockout_minutes: int = 15
    frontend_url: str = "http://localhost:5173"
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from: str = "InvestIQ <no-reply@investiq.local>"
    smtp_starttls: bool = True
    history_limit: int = 200
    analysis_max_bytes: int = 4_000_000

    # Analytics and backtesting
    series_max_points: int = 400
    histogram_bins: int = 40
    rolling_window_days: int = 63
    backtest_train_days: int = 504
    backtest_test_days: int = 63

    # Finance
    risk_free_rate: float = 0.05
    trading_days_per_year: int = 252
    min_history_days: int = 252  # minimum 1 year of data required
    frontier_points: int = 500  # number of points on the Efficient Frontier
    var_confidence: float = 0.95
    ewma_halflife_days: int = 63
    solver: str = "CLARABEL"
    weight_epsilon: float = 1e-6
    search_max_results: int = 8
    search_quote_types: tuple[str, ...] = ("EQUITY", "ETF")

    # ML (Phase 3)
    rf_n_estimators: int = 200
    rf_max_depth: int = 5
    rf_min_samples_leaf: int = 50
    rf_max_features: float = 0.33
    ridge_alpha: float = 1.0
    ml_blend_weight: float = 0.5
    ml_blend_base_estimator: str = "shrinkage"
    ml_cache_size: int = 16
    ml_eval_train_days: int = 1008
    ml_cv_splits: int = 5
    ml_random_seed: int = 42
    ml_n_jobs: int = -1
    ml_horizon_days: int = 21
    ml_min_history_days: int = 756
    ml_momentum_windows: tuple[int, ...] = (5, 21, 63, 126)
    ml_volatility_windows: tuple[int, ...] = (21, 63)
    ml_ma_short_days: int = 20
    ml_ma_long_days: int = 60
    ml_high_window_days: int = 252

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()

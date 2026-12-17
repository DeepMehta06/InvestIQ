"""In-process sliding-window limiter for failed sign-ins.

Keyed by e-mail and by client address. It lives in memory, so it resets on
restart and is per process; a multi-process deployment needs a shared store.
"""

import threading
import time
from collections import defaultdict, deque

from backend.core.config import settings


class FailureLimiter:
    """Locks a key after too many failures inside a time window."""

    def __init__(self, max_failures: int, window_seconds: float) -> None:
        self._max = max_failures
        self._window = window_seconds
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, key: str, now: float) -> deque[float]:
        events = self._events[key]
        while events and now - events[0] > self._window:
            events.popleft()
        return events

    def retry_after(self, *keys: str) -> int:
        """Seconds until every key is allowed again, 0 when none is locked."""
        now = time.monotonic()
        wait = 0.0
        with self._lock:
            for key in keys:
                events = self._prune(key, now)
                if len(events) >= self._max:
                    wait = max(wait, self._window - (now - events[0]))
        return int(wait) + (1 if wait else 0)

    def fail(self, *keys: str) -> None:
        """Record one failure against every key."""
        now = time.monotonic()
        with self._lock:
            for key in keys:
                self._prune(key, now).append(now)

    def reset(self, *keys: str) -> None:
        """Forget the failures of every key."""
        with self._lock:
            for key in keys:
                self._events.pop(key, None)


login_limiter = FailureLimiter(
    settings.login_max_failures, settings.login_lockout_minutes * 60
)

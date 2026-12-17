"""Request dependencies: the signed-in user and CSRF enforcement."""

from dataclasses import dataclass
from datetime import datetime, timezone

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.api.errors import ApiError
from backend.auth.security import digest, tokens_match
from backend.core.config import settings
from backend.db.database import get_db
from backend.db.models import AuthSession, User

UNSAFE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


@dataclass(frozen=True)
class Principal:
    """The authenticated user and the session that authenticated them."""

    user: User
    session: AuthSession


def _as_aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def optional_principal(
    request: Request, db: Session = Depends(get_db)
) -> Principal | None:
    """Resolve the session cookie to a user, or None when signed out.

    Unsafe methods must also carry the session's CSRF token in the
    ``X-CSRF-Token`` header; a missing or wrong token is treated as an attack.

    Raises:
        ApiError: 403 when an unsafe request has a session but no valid CSRF token.
    """
    token = request.cookies.get(settings.session_cookie_name)
    if not token:
        return None
    record = db.scalar(
        select(AuthSession).where(AuthSession.token_hash == digest(token))
    )
    if record is None or _as_aware(record.expires_at) <= datetime.now(timezone.utc):
        return None
    if request.method in UNSAFE_METHODS and not tokens_match(
        record.csrf_token, request.headers.get(settings.csrf_header_name)
    ):
        raise ApiError(403, "Security check failed. Reload the page and try again.")
    return Principal(user=record.user, session=record)


def require_principal(
    principal: Principal | None = Depends(optional_principal),
) -> Principal:
    """Require a signed-in user.

    Raises:
        ApiError: 401 when no valid session exists.
    """
    if principal is None:
        raise ApiError(401, "Sign in to continue.")
    return principal

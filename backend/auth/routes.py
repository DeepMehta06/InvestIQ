"""Account endpoints: register, sign in/out, profile, password change and reset, deletion."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from backend.api.errors import ApiError
from backend.auth.dependencies import Principal, require_principal
from backend.auth.mailer import send_reset_link
from backend.auth.rate_limit import login_limiter
from backend.auth.security import (
    digest,
    hash_password,
    needs_rehash,
    new_token,
    verify_password,
)
from backend.core.config import settings
from backend.core.logger import get_logger
from backend.db.database import get_db
from backend.db.models import AuthSession, PasswordResetToken, User

logger = get_logger(__name__)
router = APIRouter(prefix="/api/v1/auth", tags=["auth"])

PasswordField = Field(
    min_length=settings.password_min_length, max_length=settings.password_max_length
)


def _normalise_email(value: str) -> str:
    return value.strip().lower()


class RegisterRequest(BaseModel):
    """Body for POST /auth/register."""

    email: EmailStr
    name: str = Field(min_length=1, max_length=120)
    password: str = PasswordField

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        """Trim the display name and reject a blank one."""
        v = v.strip()
        if not v:
            raise ValueError("Enter your name.")
        return v


class LoginRequest(BaseModel):
    """Body for POST /auth/login."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=settings.password_max_length)


class ProfileUpdate(BaseModel):
    """Body for PATCH /auth/me."""

    name: str = Field(min_length=1, max_length=120)


class PasswordChange(BaseModel):
    """Body for POST /auth/password/change."""

    current_password: str = Field(min_length=1, max_length=settings.password_max_length)
    new_password: str = PasswordField


class ForgotRequest(BaseModel):
    """Body for POST /auth/password/forgot."""

    email: EmailStr


class ResetRequest(BaseModel):
    """Body for POST /auth/password/reset."""

    token: str = Field(min_length=20, max_length=200)
    password: str = PasswordField


class DeleteAccount(BaseModel):
    """Body for DELETE /auth/me."""

    password: str = Field(min_length=1, max_length=settings.password_max_length)


def _user_payload(user: User, csrf_token: str) -> dict:
    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "created_at": user.created_at.isoformat(),
        },
        "csrf_token": csrf_token,
    }


def _ok(data: dict | None = None) -> dict:
    return {"success": True, "data": data, "error": None}


def _check_password_policy(password: str, email: str) -> None:
    if password.strip().lower() == email:
        raise ApiError(422, "Choose a password that is different from your e-mail.")
    if len(set(password)) < 4:
        raise ApiError(422, "Choose a password with more variety of characters.")


def _start_session(
    db: Session, response: Response, user: User, request: Request
) -> str:
    token, csrf = new_token(), new_token()
    db.add(
        AuthSession(
            user_id=user.id,
            token_hash=digest(token),
            csrf_token=csrf,
            expires_at=datetime.now(timezone.utc)
            + timedelta(days=settings.session_ttl_days),
            user_agent=(request.headers.get("user-agent") or "")[:255],
        )
    )
    response.set_cookie(
        settings.session_cookie_name,
        token,
        max_age=settings.session_ttl_days * 86400,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )
    return csrf


def _clear_cookie(response: Response) -> None:
    response.delete_cookie(
        settings.session_cookie_name,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )


@router.post("/register", status_code=201)
def register(
    body: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    """Create an account and sign it in."""
    email = _normalise_email(body.email)
    _check_password_policy(body.password, email)
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise ApiError(
            409, "An account with this e-mail already exists. Sign in instead."
        )
    user = User(email=email, name=body.name, password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    csrf = _start_session(db, response, user, request)
    db.commit()
    logger.info("Registered user %s", user.id)
    return _ok(_user_payload(user, csrf))


@router.post("/login")
def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    """Sign in with e-mail and password."""
    email = _normalise_email(body.email)
    client = request.client.host if request.client else "unknown"
    keys = (f"email:{email}", f"ip:{client}")
    wait = login_limiter.retry_after(*keys)
    if wait:
        raise ApiError(
            429,
            f"Too many failed attempts. Try again in {max(1, wait // 60)} minutes.",
            headers={"Retry-After": str(wait)},
        )
    user = db.scalar(select(User).where(User.email == email))
    if not verify_password(user.password_hash if user else None, body.password):
        login_limiter.fail(*keys)
        raise ApiError(401, "E-mail or password is incorrect.")
    login_limiter.reset(f"email:{email}")
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(body.password)
    csrf = _start_session(db, response, user, request)
    db.commit()
    return _ok(_user_payload(user, csrf))


@router.post("/logout")
def logout(
    response: Response,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """End the current session."""
    db.execute(delete(AuthSession).where(AuthSession.id == principal.session.id))
    db.commit()
    _clear_cookie(response)
    return _ok()


@router.get("/me")
def me(principal: Principal = Depends(require_principal)) -> dict:
    """Return the signed-in user and the session's CSRF token."""
    return _ok(_user_payload(principal.user, principal.session.csrf_token))


@router.patch("/me")
def update_profile(
    body: ProfileUpdate,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Change the display name."""
    user = db.merge(principal.user)
    user.name = body.name.strip()
    if not user.name:
        raise ApiError(422, "Enter your name.")
    db.commit()
    return _ok(_user_payload(user, principal.session.csrf_token))


@router.post("/password/change")
def change_password(
    body: PasswordChange,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Change the password and sign out every other session."""
    user = db.merge(principal.user)
    if not verify_password(user.password_hash, body.current_password):
        raise ApiError(400, "Current password is incorrect.")
    _check_password_policy(body.new_password, user.email)
    user.password_hash = hash_password(body.new_password)
    user.password_changed_at = datetime.now(timezone.utc)
    db.execute(
        delete(AuthSession).where(
            AuthSession.user_id == user.id, AuthSession.id != principal.session.id
        )
    )
    db.commit()
    return _ok()


@router.post("/password/forgot", status_code=202)
def forgot_password(body: ForgotRequest, db: Session = Depends(get_db)) -> dict:
    """Send a reset link when the account exists. The reply never reveals whether it does."""
    email = _normalise_email(body.email)
    user = db.scalar(select(User).where(User.email == email))
    if user is not None:
        db.execute(
            delete(PasswordResetToken).where(PasswordResetToken.user_id == user.id)
        )
        token = new_token()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=digest(token),
                expires_at=datetime.now(timezone.utc)
                + timedelta(minutes=settings.reset_token_ttl_minutes),
            )
        )
        db.commit()
        send_reset_link(
            user.email, f"{settings.frontend_url.rstrip('/')}/reset-password#{token}"
        )
    return _ok(
        {"message": "If that e-mail has an account, a reset link is on its way."}
    )


@router.post("/password/reset")
def reset_password(body: ResetRequest, db: Session = Depends(get_db)) -> dict:
    """Set a new password from a valid reset token and sign out every session."""
    record = db.scalar(
        select(PasswordResetToken).where(
            PasswordResetToken.token_hash == digest(body.token)
        )
    )
    now = datetime.now(timezone.utc)
    expires = record.expires_at if record else None
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if record is None or record.used_at is not None or expires <= now:
        raise ApiError(
            400, "This reset link is invalid or has expired. Request a new one."
        )
    user = db.get(User, record.user_id)
    _check_password_policy(body.password, user.email)
    user.password_hash = hash_password(body.password)
    user.password_changed_at = now
    record.used_at = now
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id))
    db.commit()
    return _ok()


@router.delete("/me")
def delete_account(
    body: DeleteAccount,
    response: Response,
    principal: Principal = Depends(require_principal),
    db: Session = Depends(get_db),
) -> dict:
    """Permanently delete the account with its sessions, saved analyses and history."""
    user = db.merge(principal.user)
    if not verify_password(user.password_hash, body.password):
        raise ApiError(400, "Password is incorrect.")
    db.delete(user)
    db.commit()
    _clear_cookie(response)
    logger.info("Deleted user %s", principal.user.id)
    return _ok()

"""Password hashing (argon2id), random tokens and token digests."""

import hashlib
import hmac
import secrets

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

_hasher = PasswordHasher()

# Verified against when the e-mail is unknown, so a miss costs the same time as a hit.
_DUMMY_HASH = _hasher.hash("investiq-timing-equaliser")


def hash_password(password: str) -> str:
    """Hash a password with argon2id.

    Args:
        password: Plaintext password.

    Returns:
        Encoded argon2 hash including its salt and parameters.
    """
    return _hasher.hash(password)


def verify_password(password_hash: str | None, password: str) -> bool:
    """Check a password against a stored hash in roughly constant time.

    Args:
        password_hash: Stored hash, or None when the account does not exist.
        password: Plaintext candidate.

    Returns:
        True when the password matches.
    """
    try:
        return _hasher.verify(password_hash or _DUMMY_HASH, password) and (
            password_hash is not None
        )
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def needs_rehash(password_hash: str) -> bool:
    """Report whether a stored hash uses outdated argon2 parameters."""
    return _hasher.check_needs_rehash(password_hash)


def new_token() -> str:
    """Return a 256-bit URL-safe random token."""
    return secrets.token_urlsafe(32)


def digest(token: str) -> str:
    """Return the SHA-256 hex digest under which a token is stored."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def tokens_match(expected: str, supplied: str | None) -> bool:
    """Compare two tokens in constant time."""
    return supplied is not None and hmac.compare_digest(expected, supplied)

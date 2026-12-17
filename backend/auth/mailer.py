"""Delivers password-reset links by SMTP, or to the server log when SMTP is not set."""

import smtplib
from email.message import EmailMessage

from backend.core.config import settings
from backend.core.logger import get_logger

logger = get_logger(__name__)


def send_reset_link(to_address: str, link: str) -> None:
    """Send a password-reset link.

    Without SMTP_HOST the link is written to the backend log so local
    development works without a mail server.

    Args:
        to_address: Recipient e-mail address.
        link: Absolute reset URL containing the one-time token.
    """
    minutes = settings.reset_token_ttl_minutes
    if not settings.smtp_host:
        logger.warning(
            "SMTP not configured; password reset link for %s (valid %d min): %s",
            to_address,
            minutes,
            link,
        )
        return

    message = EmailMessage()
    message["Subject"] = "Reset your InvestIQ password"
    message["From"] = settings.smtp_from
    message["To"] = to_address
    message.set_content(
        "Someone asked to reset the password for this InvestIQ account.\n\n"
        f"Open this link within {minutes} minutes to choose a new password:\n{link}\n\n"
        "If this was not you, ignore this e-mail; your password stays the same."
    )
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
            if settings.smtp_starttls:
                smtp.starttls()
            if settings.smtp_username:
                smtp.login(settings.smtp_username, settings.smtp_password or "")
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as exc:
        logger.error("Could not send reset e-mail to %s: %s", to_address, exc)

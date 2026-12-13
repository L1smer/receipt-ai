import logging
import smtplib
from email.message import EmailMessage
from typing import Protocol

from backend.config import Settings, get_settings

logger = logging.getLogger(__name__)


class EmailError(Exception):
    """The email could not be handed to the mail server."""


class EmailSender(Protocol):
    def send(self, to: str, subject: str, text: str) -> None: ...


class LogEmailSender:
    """Development only: writes the email, code included, to the server log."""

    def send(self, to: str, subject: str, text: str) -> None:
        logger.warning("Email to %s | %s\n%s", to, subject, text)


class SmtpEmailSender:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def send(self, to: str, subject: str, text: str) -> None:
        s = self.settings
        message = EmailMessage()
        message["From"], message["To"], message["Subject"] = s.email_from, to, subject
        message.set_content(text)
        try:
            with smtplib.SMTP(s.smtp_host, s.smtp_port, timeout=10) as smtp:
                if s.smtp_starttls:
                    smtp.starttls()
                if s.smtp_username and s.smtp_password:
                    smtp.login(s.smtp_username, s.smtp_password.get_secret_value())
                smtp.send_message(message)
        except (OSError, smtplib.SMTPException) as error:
            raise EmailError(str(error)) from error


def get_email_sender() -> EmailSender:
    """FastAPI dependency. The tests replace it with an outbox."""
    settings = get_settings()
    return SmtpEmailSender(settings) if settings.email_backend == "smtp" else LogEmailSender()


def code_email(name: str, code: str, minutes: int) -> tuple[str, str]:
    """The subject and text of the sign-up email."""
    return (
        f"{code} is your Pina code",
        f"Hi {name},\n\n"
        f"Enter {code} in the app to confirm your email. The code works for {minutes} minutes.\n\n"
        "Didn't sign up? Then you can ignore this email.\n\n"
        "Pina\n",
    )

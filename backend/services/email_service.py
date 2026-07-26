import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

import pytz

IST = pytz.timezone("Asia/Kolkata")


def _format_datetime(dt):
    """Format a timezone-aware datetime in IST for human-readable display."""
    if dt.tzinfo is None:
        dt = pytz.utc.localize(dt)
    local = dt.astimezone(IST)
    return local.strftime("%A, %d %B %Y at %I:%M %p IST")


def send_event_email(
    to_email: str,
    to_name: str,
    title: str,
    start_time,
    end_time,
    description: Optional[str] = None,
    meet_link: Optional[str] = None,
):
    """Send an event invitation email to a contact.

    Args:
        to_email: Recipient email address.
        to_name: Recipient name.
        title: Event title.
        start_time: Event start (timezone-aware datetime).
        end_time: Event end (timezone-aware datetime).
        description: Optional event description.
        meet_link: Optional Google Meet / video link.
    """
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    email_from = os.getenv("EMAIL_FROM", smtp_user)

    if not all([smtp_user, smtp_password]):
        print("[EMAIL] SMTP credentials not configured; skipping send.")
        return

    meet_html = ""
    if meet_link:
        meet_html = f'<p><strong>Meeting Link:</strong> <a href="{meet_link}">{meet_link}</a></p>'

    desc_html = ""
    if description:
        desc_html = f"<p><strong>Description:</strong> {description}</p>"

    html_body = f"""\
<html>
<body>
<h2>{title}</h2>
<p><strong>Date & Time:</strong> {_format_datetime(start_time)} - {_format_datetime(end_time)}</p>
{desc_html}
{meet_html}
<p style="margin-top:24px;color:#6b7280;font-size:0.9em;">You've been invited by Tanish</p>
</body>
</html>"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = f"Event Invitation: {title}"
    msg["From"] = email_from
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, to_email, msg.as_string())
        print(f"[EMAIL] Sent invitation '{title}' to {to_email}")
    except Exception as e:
        print(f"[EMAIL] Failed to send to {to_email}: {e}")

import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from html import escape
from typing import Optional

import httpx
import pytz

IST = pytz.timezone("Asia/Kolkata")

RESEND_URL = "https://api.resend.com/emails"
# Resend's shared sender. Works without a verified domain, but can only deliver
# to the email address that owns the Resend account.
RESEND_SANDBOX_FROM = "onboarding@resend.dev"


def _format_datetime(dt):
    """Format a timezone-aware datetime in IST for human-readable display."""
    if dt.tzinfo is None:
        dt = pytz.utc.localize(dt)
    local = dt.astimezone(IST)
    return local.strftime("%A, %d %B %Y at %I:%M %p IST")


def email_configured() -> bool:
    """True if either Resend or SMTP credentials are available."""
    return bool(os.getenv("RESEND_API_KEY") or (os.getenv("SMTP_USER") and os.getenv("SMTP_PASSWORD")))


def send_email(to_email: str, subject: str, html_body: str, bcc: Optional[str] = None) -> bool:
    """Send an HTML email via Resend (if RESEND_API_KEY is set), else via SMTP.

    Blocking; call from a worker thread or BackgroundTasks. Returns True on success.
    """
    if bcc and bcc.strip().lower() == to_email.strip().lower():
        bcc = None  # already the recipient
    api_key = os.getenv("RESEND_API_KEY", "")
    if api_key:
        sender = os.getenv("EMAIL_FROM") or RESEND_SANDBOX_FROM
        try:
            resp = httpx.post(
                RESEND_URL,
                headers={"Authorization": f"Bearer {api_key}"},
                json={"from": sender, "to": [to_email], "subject": subject, "html": html_body, **({"bcc": [bcc]} if bcc else {})},
                timeout=15,
            )
            if resp.status_code >= 400:
                print(f"[EMAIL] Resend rejected send to {to_email}: {resp.status_code} {resp.text}")
                return False
            print(f"[EMAIL] Sent '{subject}' to {to_email} via Resend")
            return True
        except Exception as e:
            print(f"[EMAIL] Resend request failed for {to_email}: {e}")
            return False

    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    if not (smtp_user and smtp_password):
        print("[EMAIL] No email provider configured (set RESEND_API_KEY or SMTP_*); skipping send.")
        return False

    email_from = os.getenv("EMAIL_FROM") or smtp_user
    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = email_from
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))
    try:
        with smtplib.SMTP(os.getenv("SMTP_HOST") or "smtp.gmail.com", int(os.getenv("SMTP_PORT") or "587")) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, [to_email] + ([bcc] if bcc else []), msg.as_string())
        print(f"[EMAIL] Sent '{subject}' to {to_email} via SMTP")
        return True
    except Exception as e:
        print(f"[EMAIL] SMTP send to {to_email} failed: {e}")
        return False


def own_copy() -> Optional[str]:
    """Meeting emails are also sent (bcc) to the planner's owner so they have their own copy."""
    return os.getenv("DIGEST_EMAIL") or None


def join_block(T) -> str:
    """The "Join now" button (accent colour) plus the plain link as a fallback. Always the permanent Meet link."""
    link = T.meet_link()
    return (
        f'<tr><td style="padding:24px 28px 0">{T.button("Join now", link)}'
        f'<div style="padding-top:14px;font-size:13px;color:{T.DIM}">Or open this link: '
        f'<a href="{escape(link, quote=True)}" style="color:{T.MUTED}">{escape(link)}</a></div></td></tr>'
    )


def send_invite_email(to_email: str, subject: str, message: str, topic: str, start_time, end_time, sender: str | None = None) -> bool:
    """A personal invitation: the subject and message were written for this person, plus When and Join now."""
    from services import email_templates as T

    sender = sender or T.display_name()
    start_text, end_text = _format_datetime(start_time), _format_datetime(end_time)
    same_day = start_text.split(" at ")[0] == end_text.split(" at ")[0] and " at " in end_text
    when_text = f"{start_text} to {end_text.split(' at ', 1)[1]}" if same_day else f"{start_text} to {end_text}"

    msg_card = (
        f'<tr><td style="padding:22px 28px 0">{T.paragraphs(message)}</td></tr>'
    )
    when = T.section(
        "When",
        T.row(
            f'<td style="padding:16px 18px;border-left:3px solid #4a9eff">'
            f'<div style="font-size:15px;font-weight:600;color:{T.TEXT}">{escape(when_text)}</div>'
            f'<div style="font-size:13px;font-weight:600;color:{T.MUTED};padding-top:4px">{escape(topic)}</div></td>'
        ),
    )
    html_body = T.shell(
        preheader=f"{topic}: {start_text}",
        title=topic,
        subtitle="You're invited",
        body=msg_card + when + join_block(T),
        footer=f"Sent on behalf of {escape(sender)}.",
        sender=sender,
    )
    return send_email(to_email, subject, html_body, bcc=own_copy())


def send_event_email(
    to_email: str,
    title: str,
    start_time,
    end_time,
    description: Optional[str] = None,
    meet_link: Optional[str] = None,
):
    """Send an event invitation email to a contact."""
    from services import email_templates as T

    sender = T.display_name()
    start_text, end_text = _format_datetime(start_time), _format_datetime(end_time)
    # same day: "Monday, 14 December 2026 at 11:00 AM IST to 12:00 PM IST", not the date twice
    same_day = start_text.split(" at ")[0] == end_text.split(" at ")[0] and " at " in end_text
    when_text = f"{start_text} to {end_text.split(' at ', 1)[1]}" if same_day else f"{start_text} to {end_text}"

    rows = T.row(
        f'<td style="padding:16px 18px;border-left:3px solid #4a9eff"><div style="font-size:12px;font-weight:600;color:{T.MUTED}">When</div>'
        f'<div style="font-size:15px;font-weight:600;color:{T.TEXT};padding-top:4px">{escape(when_text)}</div></td>'
    )
    if description:
        rows += T.row(
            f'<td style="padding:16px 18px"><div style="font-size:12px;font-weight:600;color:{T.MUTED}">Details</div>'
            f'<div style="font-size:14px;line-height:21px;color:{T.TEXT};padding-top:4px">{escape(description)}</div></td>'
        )
    body = T.section("Event", rows)
    body += join_block(T)

    html_body = T.shell(
        preheader=f"{title}: {_format_datetime(start_time)}",
        title=title,
        subtitle="You're invited",
        body=body,
        footer=f"You've been invited by {escape(sender)}.",
        sender=sender,
    )

    send_email(to_email, f"Event Invitation: {title}", html_body, bcc=own_copy())

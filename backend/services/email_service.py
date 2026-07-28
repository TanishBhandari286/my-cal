import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

import pytz

IST = pytz.timezone("Asia/Kolkata")


def _format_datetime(dt) -> str:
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
    email_subject: Optional[str] = None,
    email_body: Optional[str] = None,
):
    """Send a premium event invitation email to a contact.

    Args:
        to_email: Recipient email address.
        to_name: Recipient name.
        title: Event title.
        start_time: Event start (timezone-aware datetime).
        end_time: Event end (timezone-aware datetime).
        description: Optional event description.
        meet_link: Optional Google Meet / video link.
        email_subject: Optional AI-written subject line; falls back to a default.
        email_body: Optional AI-written narrative text; falls back to description.
    """
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    email_from = os.getenv("EMAIL_FROM", smtp_user)

    if not all([smtp_user, smtp_password]):
        print("[EMAIL] SMTP credentials not configured; skipping send.")
        return

    start_str = _format_datetime(start_time)
    end_str = _format_datetime(end_time)

    first_name = to_name.split()[0] if to_name else ""
    greeting = f"Hi {first_name}," if first_name else "Hi,"
    narrative = email_body or description

    desc_block = f"""
          <tr>
            <td style="padding: 20px 0 0 0; font-size: 14px; color: #333333; line-height: 1.6;">
              {greeting}
            </td>
          </tr>"""
    if narrative:
        desc_block += f"""
          <tr>
            <td style="padding: 10px 0 0 0; font-size: 14px; color: #333333; line-height: 1.6;">
              {narrative}
            </td>
          </tr>"""

    meet_block = ""
    if meet_link:
        meet_block = f"""
          <tr>
            <td style="padding: 24px 0 0 0;">
              <a href="{meet_link}"
                 style="display:inline-block;background:#171717;color:#ffffff;text-decoration:none;padding:10px 24px;border-radius:6px;font-size:14px;font-weight:500;">
                Join meeting &rarr;
              </a>
            </td>
          </tr>"""

    html_body = f"""\
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:24px 0;">
    <tr>
      <td style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e0e0e0;border-radius:6px;">

          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <img src="https://storage.googleapis.com/tanish-email-assets/banner.jpeg"
                   alt="Tanish Bhandari"
                   width="100%"
                   style="display:block;width:100%;height:auto;border-radius:6px 6px 0 0;" />
            </td>
          </tr>

          <tr>
            <td style="padding:28px 32px 0 32px;">
              <span style="font-size:11px;font-weight:600;color:#999999;letter-spacing:1px;text-transform:uppercase;">Calendar</span>
            </td>
          </tr>

          <tr>
            <td style="padding:14px 32px 0 32px;">
              <p style="margin:0;font-size:20px;font-weight:600;color:#171717;line-height:1.3;">{title}</p>
            </td>
          </tr>

          <tr>
            <td style="padding:20px 32px 0 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="width:50%;padding:0 16px 0 0;">
                    <p style="margin:0 0 2px 0;font-size:11px;color:#999999;text-transform:uppercase;letter-spacing:0.5px;">Starts</p>
                    <p style="margin:0;font-size:14px;color:#171717;">{start_str}</p>
                  </td>
                  <td style="width:50%;padding:0 0 0 16px;">
                    <p style="margin:0 0 2px 0;font-size:11px;color:#999999;text-transform:uppercase;letter-spacing:0.5px;">Ends</p>
                    <p style="margin:0;font-size:14px;color:#171717;">{end_str}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          {desc_block}

          {meet_block}

          <tr>
            <td style="padding:0 32px 28px 32px;"></td>
          </tr>

        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:16px 0 0 0;text-align:center;">
              <p style="margin:0;font-size:11px;color:#999999;">
                cal.tanish.cloud
              </p>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = email_subject or f"Event: {title}"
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


def _wrap_card(kicker: str, inner_rows: str) -> str:
    """Shared white-card email shell used by all the event lifecycle emails."""
    return f"""\
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:24px 0;">
    <tr>
      <td style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e0e0e0;border-radius:6px;">

          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <img src="https://storage.googleapis.com/tanish-email-assets/banner.jpeg"
                   alt="Tanish Bhandari"
                   width="100%"
                   style="display:block;width:100%;height:auto;border-radius:6px 6px 0 0;" />
            </td>
          </tr>

          <tr>
            <td style="padding:28px 32px 0 32px;">
              <span style="font-size:11px;font-weight:600;color:#999999;letter-spacing:1px;text-transform:uppercase;">{kicker}</span>
            </td>
          </tr>

          {inner_rows}

          <tr>
            <td style="padding:0 32px 28px 32px;"></td>
          </tr>

        </table>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:16px 0 0 0;text-align:center;">
              <p style="margin:0;font-size:11px;color:#999999;">
                cal.tanish.cloud
              </p>
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>"""


def _send_html_email(to_email: str, subject: str, html_body: str) -> bool:
    """Shared SMTP send used by all the event lifecycle emails. Returns True if sent."""
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    email_from = os.getenv("EMAIL_FROM", smtp_user)

    if not all([smtp_user, smtp_password]):
        print("[EMAIL] SMTP credentials not configured; skipping send.")
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = email_from
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, to_email, msg.as_string())
        print(f"[EMAIL] Sent '{subject}' to {to_email}")
        return True
    except Exception as e:
        print(f"[EMAIL] Failed to send '{subject}' to {to_email}: {e}")
        return False


def send_meeting_reminder_email(
    to_email: str,
    to_name: str,
    title: str,
    start_time,
    meet_link: Optional[str] = None,
    location: Optional[str] = None,
) -> bool:
    """Send a 'starting in 10 minutes' reminder to an invited contact."""
    first_name = to_name.split()[0] if to_name else ""
    start_str = _format_datetime(start_time)

    join_block = ""
    if meet_link:
        join_block = f"""
          <tr>
            <td style="padding:20px 32px 0 32px;">
              <a href="{meet_link}"
                 style="display:inline-block;background:#171717;color:#ffffff;text-decoration:none;padding:10px 24px;border-radius:6px;font-size:14px;font-weight:500;">
                Join meeting &rarr;
              </a>
            </td>
          </tr>"""
    elif location:
        join_block = f"""
          <tr>
            <td style="padding:16px 32px 0 32px;font-size:14px;color:#333333;">
              <strong>Where:</strong> {location}
            </td>
          </tr>"""

    inner_rows = f"""
          <tr>
            <td style="padding:14px 32px 0 32px;">
              <p style="margin:0;font-size:20px;font-weight:600;color:#171717;line-height:1.3;">Starting in 10 minutes</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 0 32px;font-size:14px;color:#333333;line-height:1.6;">
              Hi {first_name or "there"}, just a quick heads-up — <strong>{title}</strong> starts at {start_str}, about 10 minutes from now.
            </td>
          </tr>
          {join_block}"""

    html_body = _wrap_card("Reminder", inner_rows)
    return _send_html_email(to_email, f"Starting soon: {title}", html_body)


def send_event_updated_email(
    to_email: str,
    to_name: str,
    title: str,
    start_time,
    end_time,
    location: Optional[str] = None,
    meet_link: Optional[str] = None,
) -> bool:
    """Politely notify a contact that a meeting's details have changed."""
    first_name = to_name.split()[0] if to_name else ""
    start_str = _format_datetime(start_time)
    end_str = _format_datetime(end_time)

    location_block = ""
    if location:
        location_block = f"""
          <tr>
            <td style="padding:16px 32px 0 32px;font-size:14px;color:#333333;">
              <strong>Where:</strong> {location}
            </td>
          </tr>"""

    meet_block = ""
    if meet_link:
        meet_block = f"""
          <tr>
            <td style="padding:20px 32px 0 32px;">
              <a href="{meet_link}"
                 style="display:inline-block;background:#171717;color:#ffffff;text-decoration:none;padding:10px 24px;border-radius:6px;font-size:14px;font-weight:500;">
                Join meeting &rarr;
              </a>
            </td>
          </tr>"""

    inner_rows = f"""
          <tr>
            <td style="padding:14px 32px 0 32px;">
              <p style="margin:0;font-size:20px;font-weight:600;color:#171717;line-height:1.3;">{title}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 0 32px;font-size:14px;color:#333333;line-height:1.6;">
              Hi {first_name or "there"}, just a heads-up that the details for this meeting have changed. Here's the latest:
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 0 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="width:50%;padding:0 16px 0 0;">
                    <p style="margin:0 0 2px 0;font-size:11px;color:#999999;text-transform:uppercase;letter-spacing:0.5px;">Starts</p>
                    <p style="margin:0;font-size:14px;color:#171717;">{start_str}</p>
                  </td>
                  <td style="width:50%;padding:0 0 0 16px;">
                    <p style="margin:0 0 2px 0;font-size:11px;color:#999999;text-transform:uppercase;letter-spacing:0.5px;">Ends</p>
                    <p style="margin:0;font-size:14px;color:#171717;">{end_str}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          {location_block}
          {meet_block}"""

    html_body = _wrap_card("Updated", inner_rows)
    return _send_html_email(to_email, f"Updated: {title}", html_body)


def send_event_cancelled_email(
    to_email: str,
    to_name: str,
    title: str,
    start_time,
) -> bool:
    """Politely notify a contact that a meeting has been cancelled."""
    first_name = to_name.split()[0] if to_name else ""
    start_str = _format_datetime(start_time)

    inner_rows = f"""
          <tr>
            <td style="padding:14px 32px 0 32px;">
              <p style="margin:0;font-size:20px;font-weight:600;color:#171717;line-height:1.3;">{title} — cancelled</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 0 32px;font-size:14px;color:#333333;line-height:1.6;">
              Hi {first_name or "there"}, just letting you know that <strong>{title}</strong>, originally scheduled for {start_str},
              has been cancelled. Sorry for any inconvenience — hope we can find another time soon.
            </td>
          </tr>"""

    html_body = _wrap_card("Cancelled", inner_rows)
    return _send_html_email(to_email, f"Cancelled: {title}", html_body)


def send_thank_you_email(
    to_email: str,
    to_name: str,
    title: str,
) -> bool:
    """Send a warm thank-you note to a contact after a meeting has ended."""
    first_name = to_name.split()[0] if to_name else ""

    inner_rows = f"""
          <tr>
            <td style="padding:14px 32px 0 32px;">
              <p style="margin:0;font-size:20px;font-weight:600;color:#171717;line-height:1.3;">Thanks for joining!</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 0 32px;font-size:14px;color:#333333;line-height:1.6;">
              Hi {first_name or "there"}, thank you for joining <strong>{title}</strong> — I really enjoyed our conversation.
              Looking forward to catching up again soon!
            </td>
          </tr>"""

    html_body = _wrap_card("Thank you", inner_rows)
    return _send_html_email(to_email, f"Thank you for joining — {title}", html_body)


def send_password_reset_email(to_email: str, code: str) -> bool:
    """Email a one-time password reset code. Returns True if sent successfully."""
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    email_from = os.getenv("EMAIL_FROM", smtp_user)

    if not all([smtp_user, smtp_password]):
        print("[EMAIL] SMTP credentials not configured; skipping password reset send.")
        return False

    html_body = f"""\
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:24px 0;">
    <tr>
      <td style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e0e0e0;border-radius:6px;">
          <tr>
            <td style="padding:32px 32px 0 32px;">
              <span style="font-size:11px;font-weight:600;color:#999999;letter-spacing:1px;text-transform:uppercase;">Password Reset</span>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 32px 0 32px;">
              <p style="margin:0;font-size:20px;font-weight:600;color:#171717;line-height:1.3;">Your reset code</p>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 0 32px;font-size:14px;color:#333333;line-height:1.6;">
              Use this code to reset your password. It expires in 15 minutes.
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 0 32px;">
              <div style="display:inline-block;background:#f5f5f5;border-radius:6px;padding:14px 24px;font-size:28px;font-weight:700;letter-spacing:8px;color:#171717;">
                {code}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 32px 28px 32px;font-size:12px;color:#999999;">
              If you didn't request this, you can safely ignore this email.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

    msg = MIMEMultipart("alternative")
    msg["Subject"] = "Your password reset code"
    msg["From"] = email_from
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, to_email, msg.as_string())
        print(f"[EMAIL] Sent password reset code to {to_email}")
        return True
    except Exception as e:
        print(f"[EMAIL] Failed to send password reset code to {to_email}: {e}")
        return False

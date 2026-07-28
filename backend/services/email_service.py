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

    desc_block = ""
    if description:
        desc_block = f"""
          <tr>
            <td style="padding: 20px 0 0 0; font-size: 14px; color: #333333; line-height: 1.6;">
              {description}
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
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;padding:48px 0;">
    <tr>
      <td align="center" style="padding:0 16px;">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e0e0e0;border-radius:6px;">

          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <img src="https://storage.googleapis.com/tanish-email-assets/banner.jpeg"
                   alt="Tanish Bhandari"
                   width="480"
                   style="display:block;width:100%;max-width:480px;height:auto;border-radius:6px 6px 0 0;" />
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

        <table role="presentation" width="480" cellpadding="0" cellspacing="0">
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
    msg["Subject"] = f"Event: {title}"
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

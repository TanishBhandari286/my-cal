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
        meet_html = f'''\
<tr>
  <td style="padding: 20px 0 0 0;">
    <a href="{meet_link}" style="display:inline-block;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;text-decoration:none;padding:14px 36px;border-radius:10px;font-size:16px;font-weight:600;letter-spacing:0.3px;box-shadow:0 4px 14px rgba(99,102,241,0.35);">
      Join Meeting →
    </a>
  </td>
</tr>
<tr>
  <td style="padding: 12px 0 0 0; color: #6b7280; font-size: 13px;">
    or copy: <span style="color: #6366f1;">{meet_link}</span>
  </td>
</tr>'''

    desc_html = ""
    if description:
        desc_html = f'''\
<tr>
  <td style="padding: 18px 0 0 0; border-top: 1px solid #e5e7eb;">
    <p style="margin:0;font-size:14px;color:#374151;line-height:1.7;">{description}</p>
  </td>
</tr>'''

    start_str = _format_datetime(start_time)
    end_str = _format_datetime(end_time)

    html_body = f"""\
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:40px 16px;">
<tr>
  <td align="center">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,0.08);">

      <!-- Hero Banner -->
      <tr>
        <td style="background:linear-gradient(135deg,#6366f1,#8b5cf6,#a855f7);padding:40px 48px;text-align:center;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td style="padding:0 0 16px 0;">
                <!-- Calendar icon -->
                <div style="display:inline-block;width:56px;height:56px;background:rgba(255,255,255,0.15);border-radius:14px;line-height:56px;">
                  <span style="font-size:28px;">📅</span>
                </div>
              </td>
            </tr>
            <tr>
              <td style="font-size:26px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;padding:0 0 6px 0;">
                {title}
              </td>
            </tr>
            <tr>
              <td style="font-size:15px;color:rgba(255,255,255,0.85);font-weight:500;">
                New event invitation
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Content -->
      <tr>
        <td style="padding:36px 48px;">

          <!-- Date & Time Card -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border-radius:12px;border:1px solid #f3f4f6;">
            <tr>
              <td style="padding:20px 24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="width:50%;padding:0 12px 0 0;">
                      <p style="margin:0 0 4px 0;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#9ca3af;font-weight:600;">Start</p>
                      <p style="margin:0;font-size:15px;color:#111827;font-weight:600;">{start_str}</p>
                    </td>
                    <td style="width:50%;padding:0 0 0 12px;border-left:1px solid #e5e7eb;">
                      <p style="margin:0 0 4px 0;font-size:11px;text-transform:uppercase;letter-spacing:0.8px;color:#9ca3af;font-weight:600;">End</p>
                      <p style="margin:0;font-size:15px;color:#111827;font-weight:600;">{end_str}</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>

          {desc_html}

          {meet_html}

        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td style="background:#f9fafb;padding:24px 48px;text-align:center;border-top:1px solid #f3f4f6;">
          <p style="margin:0 0 6px 0;font-size:13px;color:#6b7280;">
            Sent via <strong style="color:#6366f1;">Cal.tanish.cloud</strong> by Tanish
          </p>
          <p style="margin:0;font-size:11px;color:#9ca3af;">
            Personal Calendar · cal.tanish.cloud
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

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
                                        <td style="padding: 28px 0 0 0;">
                                          <a href="{meet_link}" style="display:inline-block;border:1px solid #d4d4d4;color:#171717;text-decoration:none;padding:10px 24px;border-radius:6px;font-size:14px;font-weight:500;">
                                            Join meeting &rarr;
                                          </a>
                                        </td>
                                      </tr>'''

    desc_html = ""
    if description:
        desc_html = f'''\
                                      <tr>
                                        <td style="padding: 24px 0 0 0; font-size: 15px; color: #404040; line-height: 1.6;">
                                          {description}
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
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;">
    <tr>
      <td align="center" style="padding:60px 24px;">
        <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e5e5e5;border-radius:8px;">

          <!-- Header -->
          <tr>
            <td style="padding:40px 40px 0 40px;">
              <span style="font-size:13px;font-weight:600;color:#a3a3a3;letter-spacing:0.5px;text-transform:uppercase;">cal.tanish.cloud</span>
            </td>
          </tr>

          <!-- Event title -->
          <tr>
            <td style="padding:16px 40px 0 40px;">
              <p style="margin:0;font-size:22px;font-weight:600;color:#171717;letter-spacing:-0.3px;line-height:1.3;">{title}</p>
            </td>
          </tr>

          <!-- Date & Time -->
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="width:50%;padding:0 16px 0 0;">
                    <p style="margin:0 0 2px 0;font-size:11px;color:#a3a3a3;text-transform:uppercase;letter-spacing:0.5px;">Starts</p>
                    <p style="margin:0;font-size:15px;color:#171717;font-weight:500;">{start_str}</p>
                  </td>
                  <td style="width:50%;padding:0 0 0 16px;">
                    <p style="margin:0 0 2px 0;font-size:11px;color:#a3a3a3;text-transform:uppercase;letter-spacing:0.5px;">Ends</p>
                    <p style="margin:0;font-size:15px;color:#171717;font-weight:500;">{end_str}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="border-top:1px solid #e5e5e5;"></td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Description -->
          {desc_html}

          <!-- Meeting link -->
          {meet_html}

          <!-- Spacer -->
          <tr>
            <td style="padding:0 0 40px 0;"></td>
          </tr>

        </table>

        <!-- Footer -->
        <table role="presentation" width="520" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:20px 0 0 0;font-size:12px;color:#a3a3a3;text-align:center;">
              Personal calendar &middot; cal.tanish.cloud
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

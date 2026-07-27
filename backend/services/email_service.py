import base64
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from pathlib import Path
from typing import Optional

import pytz

IST = pytz.timezone("Asia/Kolkata")

# ---------------------------------------------------------------------------
# Banner image – embedded as base64 so no external CDN is needed
# ---------------------------------------------------------------------------
_REPO_ROOT = Path(__file__).resolve().parents[2]
_BANNER_PATH = _REPO_ROOT / "email_photo.jpeg"

def _get_banner_src() -> str:
    """Return a data-URI for the banner image, or empty string if not found."""
    if _BANNER_PATH.exists():
        b64 = base64.b64encode(_BANNER_PATH.read_bytes()).decode()
        return f"data:image/jpeg;base64,{b64}"
    return ""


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

    banner_src = _get_banner_src()
    start_str = _format_datetime(start_time)
    end_str = _format_datetime(end_time)

    # ── Optional blocks ─────────────────────────────────────────────────────
    banner_block = ""
    if banner_src:
        banner_block = f"""
          <!-- Banner -->
          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <img src="{banner_src}"
                   alt="Tanish Bhandari — DevOps Engineer"
                   width="600"
                   style="display:block;width:100%;max-width:600px;height:auto;border-radius:16px 16px 0 0;" />
            </td>
          </tr>
          <!-- Gradient accent bar under banner -->
          <tr>
            <td style="height:4px;background:linear-gradient(90deg,#6366f1 0%,#8b5cf6 50%,#a855f7 100%);padding:0;font-size:0;line-height:0;">&nbsp;</td>
          </tr>"""

    desc_block = ""
    if description:
        desc_block = f"""
          <!-- Description -->
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                     style="background:#1e1e28;border:1px solid #2d2d38;border-radius:10px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 6px 0;font-size:10px;color:#7c7c9a;text-transform:uppercase;letter-spacing:1.2px;font-weight:700;">&#x1F4CB; Details</p>
                    <p style="margin:0;font-size:14px;color:#c4c4d4;line-height:1.7;">{description}</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>"""

    meet_block = ""
    if meet_link:
        meet_block = f"""
          <!-- Join button -->
          <tr>
            <td align="center" style="padding:28px 40px 0 40px;">
              <a href="{meet_link}"
                 style="display:inline-block;background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:9px;font-size:15px;font-weight:700;letter-spacing:0.3px;box-shadow:0 4px 20px rgba(99,102,241,0.45);">
                &#x1F4F9;&nbsp;&nbsp;Join Meeting
              </a>
            </td>
          </tr>"""

    # ── Full HTML ────────────────────────────────────────────────────────────
    html_body = f"""\
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>Event Invitation: {title}</title>
</head>
<body style="margin:0;padding:0;background:#0c0c12;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="background:#0c0c12;padding:48px 0 64px;">
    <tr>
      <td align="center">

        <!-- ═══ Card ═══ -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0"
               style="background:#16161f;border-radius:16px;overflow:hidden;border:1px solid #232330;">

          {banner_block}

          <!-- Chip / badge -->
          <tr>
            <td style="padding:30px 40px 0 40px;">
              <span style="display:inline-block;background:#1e1e2e;color:#a78bfa;font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;padding:6px 14px;border-radius:20px;border:1px solid #3a3a50;">
                &#x1F4C5;&nbsp; Event Invitation
              </span>
            </td>
          </tr>

          <!-- Event title -->
          <tr>
            <td style="padding:14px 40px 0 40px;">
              <h1 style="margin:0;font-size:28px;font-weight:800;color:#f0f0fa;letter-spacing:-0.6px;line-height:1.25;">{title}</h1>
            </td>
          </tr>

          <!-- Hi, name -->
          <tr>
            <td style="padding:10px 40px 0 40px;">
              <p style="margin:0;font-size:14px;color:#6b6b88;">You're invited to join this event. Here are the details:</p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:22px 40px 0 40px;">
              <div style="height:1px;background:linear-gradient(90deg,#6366f1,#3a3a50 55%,transparent 100%);"></div>
            </td>
          </tr>

          <!-- Date & Time cards -->
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <!-- Starts -->
                  <td style="width:50%;padding-right:10px;vertical-align:top;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                           style="background:#1b1b28;border:1px solid #2a2a3a;border-radius:12px;">
                      <tr>
                        <td style="padding:16px 18px;">
                          <p style="margin:0 0 8px 0;font-size:10px;color:#6366f1;text-transform:uppercase;letter-spacing:1.2px;font-weight:700;">&#x23F0; Starts</p>
                          <p style="margin:0;font-size:13px;color:#dcdcf0;font-weight:500;line-height:1.55;">{start_str}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <!-- Ends -->
                  <td style="width:50%;padding-left:10px;vertical-align:top;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                           style="background:#1b1b28;border:1px solid #2a2a3a;border-radius:12px;">
                      <tr>
                        <td style="padding:16px 18px;">
                          <p style="margin:0 0 8px 0;font-size:10px;color:#a855f7;text-transform:uppercase;letter-spacing:1.2px;font-weight:700;">&#x1F3C1; Ends</p>
                          <p style="margin:0;font-size:13px;color:#dcdcf0;font-weight:500;line-height:1.55;">{end_str}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          {desc_block}

          {meet_block}

          <!-- Bottom padding -->
          <tr><td style="height:40px;"></td></tr>

        </table>
        <!-- ═══ End Card ═══ -->

        <!-- Footer -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0">
          <tr>
            <td style="padding:22px 0 0 0;text-align:center;">
              <p style="margin:0 0 4px 0;font-size:12px;color:#3d3d52;">
                Sent via&nbsp;<a href="https://cal.tanish.cloud" style="color:#6366f1;text-decoration:none;font-weight:600;">cal.tanish.cloud</a>
                &nbsp;&middot;&nbsp; Tanish Bhandari &middot; DevOps Engineer
              </p>
              <p style="margin:0;font-size:11px;color:#2e2e42;">
                &#x1F4DE;&nbsp;+91 93111 36369&nbsp;&nbsp;|&nbsp;&nbsp;&#x2709;&nbsp;me@tanish.cloud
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
    msg["Subject"] = f"\U0001f4c5 {title}"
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

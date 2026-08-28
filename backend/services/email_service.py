import html
import logging
import os
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Optional

import pytz

IST = pytz.timezone("Asia/Kolkata")

logger = logging.getLogger(__name__)

# Generic, PII-free fallback for any user who hasn't uploaded their own banner
# (see routers/settings.py + routers/public.py for the upload/serve path).
DEFAULT_BANNER_URL = "https://storage.googleapis.com/tanish-email-assets/banner-default.jpeg"
MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace"

# Kicker badge colors, keyed by lifecycle stage — shared with the weekly digest's palette.
_KICKERS = {
    "calendar":  {"bg": "rgba(129,140,248,0.12)", "border": "rgba(129,140,248,0.35)", "fg": "#a5b4fc"},
    "reminder":  {"bg": "rgba(251,191,36,0.12)",  "border": "rgba(251,191,36,0.35)",  "fg": "#fcd34d"},
    "updated":   {"bg": "rgba(96,165,250,0.12)",  "border": "rgba(96,165,250,0.35)",  "fg": "#93c5fd"},
    "cancelled": {"bg": "rgba(248,113,113,0.12)", "border": "rgba(248,113,113,0.35)", "fg": "#fca5a5"},
    "thanks":    {"bg": "rgba(74,222,128,0.12)",  "border": "rgba(74,222,128,0.35)",  "fg": "#86efac"},
}


def resolve_banner_url(user) -> Optional[str]:
    """The banner <img> src for this user's emails — their own upload, or None to fall back to the default.

    None (rather than always building the /api/public/banner/{id} URL) skips an extra
    redirect hop for the common case where the user never uploaded a custom banner.
    """
    if not user or not getattr(user, "banner_image", None):
        return None
    base = os.getenv("FRONTEND_URL", "https://cal.tanish.cloud").rstrip("/")
    return f"{base}/api/public/banner/{user.id}"


def _esc(value: str) -> str:
    """Escape user/AI-supplied text before interpolating into HTML."""
    return html.escape(value or "", quote=True)


def _clean_subject(value: str) -> str:
    """Strip CR/LF so a subject can never inject extra email headers."""
    return " ".join((value or "").replace("\r", " ").replace("\n", " ").split())


def _format_datetime(dt) -> str:
    """Format a timezone-aware datetime in IST for human-readable display."""
    if dt.tzinfo is None:
        dt = pytz.utc.localize(dt)
    local = dt.astimezone(IST)
    return local.strftime("%A, %d %B %Y at %I:%M %p IST")


def _kicker(label: str, key: str) -> str:
    """Small monospace pill badge naming the email's lifecycle stage."""
    c = _KICKERS[key]
    return (
        f'<span style="display:inline-block;font-family:{MONO};font-size:11px;font-weight:700;'
        f'letter-spacing:1.2px;text-transform:uppercase;padding:6px 13px;border-radius:999px;'
        f'background:{c["bg"]};border:1px solid {c["border"]};color:{c["fg"]};">{label}</span>'
    )


def _narrative(text_esc: str) -> str:
    return f'<p style="margin:14px 0 0 0;font-size:14px;color:#c7c7cc;line-height:1.65;">{text_esc}</p>'


def _chip_row(pairs) -> str:
    """One or two side-by-side terminal-style key/value chips (e.g. Starts / Ends)."""
    cells = "".join(
        f"""
              <td width="{100 // len(pairs)}%" style="padding:0 {6 if i < len(pairs) - 1 else 0}px 0 {6 if i > 0 else 0}px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
                       style="background:rgba(255,255,255,0.045);border:1px solid #2a2c33;border-radius:10px;">
                  <tr>
                    <td style="padding:13px 16px;">
                      <p style="margin:0 0 4px 0;font-family:{MONO};font-size:10px;letter-spacing:0.6px;text-transform:uppercase;color:#7a7a7a;">{label}</p>
                      <p style="margin:0;font-family:{MONO};font-size:13px;color:#f0f0f2;">{value}</p>
                    </td>
                  </tr>
                </table>
              </td>"""
        for i, (label, value) in enumerate(pairs)
    )
    return f"""
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:22px;">
              <tr>{cells}
              </tr>
            </table>"""


def _cta(url_esc: str, label: str) -> str:
    return f"""
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;">
              <tr>
                <td style="border-radius:10px;background:linear-gradient(90deg,#818cf8,#34d399);" bgcolor="#818cf8">
                  <a href="{url_esc}"
                     style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:700;color:#05060a;text-decoration:none;">
                    {label}
                  </a>
                </td>
              </tr>
            </table>"""


def _shell(kicker_key: str, kicker_label: str, title_html: str, inner_html: str, banner_url: Optional[str] = None) -> str:
    """Shared dark, terminal-inspired card used by every lifecycle email."""
    banner_src = banner_url or DEFAULT_BANNER_URL
    return f"""\
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <meta name="x-apple-disable-message-reformatting">
  <style>
    @media only screen and (max-width: 620px) {{
      .cal-outer {{ padding: 20px 0 !important; }}
      .cal-gutter {{ padding-left: 14px !important; padding-right: 14px !important; }}
      .cal-content {{ padding-left: 24px !important; padding-right: 24px !important; }}
      .cal-foot {{ padding-left: 24px !important; padding-right: 24px !important; }}
    }}
  </style>
</head>
<body style="margin:0;padding:0;background:#08080a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="cal-outer" bgcolor="#08080a"
         style="background:radial-gradient(900px 500px at 85% -10%,rgba(129,140,248,0.10),transparent 60%),radial-gradient(700px 400px at 5% 100%,rgba(52,211,153,0.06),transparent 65%),#08080a;padding:44px 0;">
    <tr>
      <td class="cal-gutter" style="padding:0 24px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
               style="max-width:680px;margin:0 auto;background:#15161b;border:1px solid #2a2c33;border-radius:20px;box-shadow:0 24px 60px rgba(0,0,0,0.45);" bgcolor="#15161b">

          <tr>
            <td style="padding:0;line-height:0;font-size:0;">
              <img src="{banner_src}" alt="" width="100%"
                   style="display:block;width:100%;height:auto;border-radius:20px 20px 0 0;" />
            </td>
          </tr>

          <tr>
            <td class="cal-content" style="padding:36px 40px 32px 40px;">
              {_kicker(kicker_label, kicker_key)}
              <p style="margin:18px 0 0 0;font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;line-height:1.35;">{title_html}</p>
              {inner_html}
            </td>
          </tr>

          <tr>
            <td class="cal-foot" style="padding:18px 40px;text-align:center;border-top:1px solid #26272d;">
              <p style="margin:0;font-family:{MONO};font-size:11px;color:#75767d;">$ cal.tanish.cloud</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def _send_html_email(to_email: str, subject: str, html_body: str) -> bool:
    """Shared SMTP send used by all the lifecycle emails. Returns True if sent."""
    smtp_host = os.getenv("SMTP_HOST", "smtp.gmail.com")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    email_from = os.getenv("EMAIL_FROM", smtp_user)

    if not all([smtp_user, smtp_password]):
        logger.warning("SMTP credentials not configured; skipping send of '%s' to %s.", subject, to_email)
        return False

    msg = MIMEMultipart("alternative")
    msg["Subject"] = _clean_subject(subject)
    msg["From"] = email_from
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, to_email, msg.as_string())
        logger.info("Sent '%s' to %s", subject, to_email)
        return True
    except Exception:
        logger.exception("Failed to send '%s' to %s", subject, to_email)
        return False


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
    banner_url: Optional[str] = None,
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
        logger.warning("SMTP credentials not configured; skipping send of invitation to %s.", to_email)
        return

    start_str = _format_datetime(start_time)
    end_str = _format_datetime(end_time)

    first_name = to_name.split()[0] if to_name else ""
    greeting = f"Hi {_esc(first_name)}," if first_name else "Hi,"
    narrative = email_body or description

    title_esc = _esc(title)
    narrative_esc = _esc(narrative)
    meet_link_esc = _esc(meet_link)

    inner = _chip_row([("Starts", start_str), ("Ends", end_str)])
    inner += _narrative(greeting)
    if narrative:
        inner += _narrative(narrative_esc)
    if meet_link:
        inner += _cta(meet_link_esc, "Join meeting &rarr;")

    html_body = _shell("calendar", "Calendar", title_esc, inner, banner_url)

    msg = MIMEMultipart("alternative")
    msg["Subject"] = _clean_subject(email_subject or f"Event: {title}")
    msg["From"] = email_from
    msg["To"] = to_email
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    try:
        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.starttls()
            server.login(smtp_user, smtp_password)
            server.sendmail(email_from, to_email, msg.as_string())
        logger.info("Sent invitation '%s' to %s", title, to_email)
    except Exception:
        logger.exception("Failed to send invitation '%s' to %s", title, to_email)


def send_meeting_reminder_email(
    to_email: str,
    to_name: str,
    title: str,
    start_time,
    meet_link: Optional[str] = None,
    location: Optional[str] = None,
    banner_url: Optional[str] = None,
) -> bool:
    """Send a 'starting in 10 minutes' reminder to an invited contact."""
    first_name = to_name.split()[0] if to_name else ""
    start_str = _format_datetime(start_time)
    first_name_esc = _esc(first_name)
    title_esc = _esc(title)
    meet_link_esc = _esc(meet_link)
    location_esc = _esc(location)

    inner = _narrative(
        f'Hi {first_name_esc or "there"}, just a quick heads-up — '
        f'<strong style="color:#f0f0f2">{title_esc}</strong> starts at {start_str}, about 10 minutes from now.'
    )
    if meet_link:
        inner += _cta(meet_link_esc, "Join meeting &rarr;")
    elif location:
        inner += _chip_row([("Where", location_esc)])

    html_body = _shell("reminder", "Reminder", "Starting in 10 minutes", inner, banner_url)
    return _send_html_email(to_email, f"Starting soon: {title_esc}", html_body)


def send_event_updated_email(
    to_email: str,
    to_name: str,
    title: str,
    start_time,
    end_time,
    location: Optional[str] = None,
    meet_link: Optional[str] = None,
    banner_url: Optional[str] = None,
) -> bool:
    """Politely notify a contact that a meeting's details have changed."""
    first_name = to_name.split()[0] if to_name else ""
    start_str = _format_datetime(start_time)
    end_str = _format_datetime(end_time)
    first_name_esc = _esc(first_name)
    title_esc = _esc(title)
    location_esc = _esc(location)
    meet_link_esc = _esc(meet_link)

    inner = _narrative(
        f'Hi {first_name_esc or "there"}, just a heads-up that the details for this meeting have changed. '
        f"Here's the latest:"
    )
    inner += _chip_row([("Starts", start_str), ("Ends", end_str)])
    if location:
        inner += _chip_row([("Where", location_esc)])
    if meet_link:
        inner += _cta(meet_link_esc, "Join meeting &rarr;")

    html_body = _shell("updated", "Updated", title_esc, inner, banner_url)
    return _send_html_email(to_email, f"Updated: {title_esc}", html_body)


def send_event_cancelled_email(
    to_email: str,
    to_name: str,
    title: str,
    start_time,
    banner_url: Optional[str] = None,
) -> bool:
    """Politely notify a contact that a meeting has been cancelled."""
    first_name = to_name.split()[0] if to_name else ""
    start_str = _format_datetime(start_time)
    first_name_esc = _esc(first_name)
    title_esc = _esc(title)

    inner = _narrative(
        f'Hi {first_name_esc or "there"}, just letting you know that <strong style="color:#f0f0f2">{title_esc}</strong>, '
        f"originally scheduled for {start_str}, has been cancelled. Sorry for any inconvenience — "
        f"hope we can find another time soon."
    )

    html_body = _shell("cancelled", "Cancelled", f"{title_esc} — cancelled", inner, banner_url)
    return _send_html_email(to_email, f"Cancelled: {title_esc}", html_body)


def send_thank_you_email(
    to_email: str,
    to_name: str,
    title: str,
    banner_url: Optional[str] = None,
) -> bool:
    """Send a warm thank-you note to a contact after a meeting has ended."""
    first_name = to_name.split()[0] if to_name else ""
    first_name_esc = _esc(first_name)
    title_esc = _esc(title)

    inner = _narrative(
        f'Hi {first_name_esc or "there"}, thank you for joining <strong style="color:#f0f0f2">{title_esc}</strong> — '
        f"I really enjoyed our conversation. Looking forward to catching up again soon!"
    )

    html_body = _shell("thanks", "Thank you", "Thanks for joining!", inner, banner_url)
    return _send_html_email(to_email, f"Thank you for joining — {title_esc}", html_body)

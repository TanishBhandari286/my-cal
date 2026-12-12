"""Shared HTML for every email the planner sends, styled like the app (dark, flat, amber/green/purple accents).

Email clients ignore most CSS, so this is table layout with inline styles and solid colours only.
"""

import os
from html import escape

BG = "#08090a"       # page, same as the app's sidebar
CARD = "#131314"     # main panel
ROW = "#212123"      # task / event rows
CHIP = "#2a2a2d"     # duration pills
LINE = "#232326"
TEXT = "#e6e6e6"
MUTED = "#a0a0a0"
DIM = "#7c7c7c"
AMBER = "#f2a93b"
GREEN = "#4dcd7d"
RED = "#ff6b6b"
PURPLE = "#a382ff"
PURPLE_BG = "#3c3457"

FONT = "Avenir, 'Avenir Next', 'Helvetica Neue', Helvetica, Arial, sans-serif"


def app_url(path: str = "") -> str:
    return os.getenv("FRONTEND_URL", "https://cal.kubeman.in").rstrip("/") + path


def display_name(username: str | None = None) -> str:
    """Who the mail is from: DISPLAY_NAME if set, else the signed-in (or admin) username, capitalised."""
    explicit = (os.getenv("DISPLAY_NAME") or "").strip()
    if explicit:
        return explicit
    raw = (username or os.getenv("ADMIN_USERNAME") or "").strip()
    return raw[:1].upper() + raw[1:] if raw else "Your planner"


def brand(sender: str | None = None) -> str:
    return f"{sender}'s Planner" if sender else "Planner"


def meet_link() -> str:
    """The one permanent meeting link every invitation uses."""
    return os.getenv("MEET_LINK") or "https://meet.google.com/kbx-xtaa-ijn"


def paragraphs(text: str) -> str:
    """Plain text with blank-line paragraphs and single line breaks -> email-safe HTML."""
    blocks = [b.strip() for b in text.replace("\r\n", "\n").split("\n\n") if b.strip()]
    return "".join(
        f'<p style="margin:0 0 14px;font-size:15px;line-height:23px;color:{TEXT}">{escape(b).replace(chr(10), "<br>")}</p>'
        for b in blocks
    )


def fmt_estimate(minutes) -> str:
    """90 -> '1:30', like the app's duration pills."""
    if not minutes:
        return ""
    return f"{minutes // 60}:{minutes % 60:02d}"


def fmt_human(minutes: int) -> str:
    h, m = divmod(int(minutes), 60)
    if h and m:
        return f"{h}h {m}m"
    return f"{h}h" if h else f"{m}m"


def pill(text: str, bg: str, color: str, radius: int = 10) -> str:
    return (
        f'<span style="display:inline-block;background-color:{bg};color:{color};font-size:11px;font-weight:600;'
        f'line-height:16px;padding:1px 8px;border-radius:{radius}px;white-space:nowrap">{escape(text)}</span>'
    )


def tag(name: str) -> str:
    return (
        f'<span style="font-size:13px;font-weight:600;color:{MUTED};white-space:nowrap">'
        f'<span style="color:{AMBER};font-size:15px;font-weight:700">#</span> {escape(name)}</span>'
    )


def row(cells: str) -> str:
    """One flat 3px-radius row, like a task in the app."""
    return (
        f'<tr><td style="padding:0 0 3px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        f'style="background-color:{ROW};border-radius:3px"><tr>{cells}</tr></table></td></tr>'
    )


def section(title: str, rows_html: str) -> str:
    return (
        f'<tr><td style="padding:22px 28px 0 28px">'
        f'<div style="font-size:13px;font-weight:700;color:{MUTED};padding:0 0 10px 2px">{escape(title)}</div>'
        f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0">{rows_html}</table>'
        f"</td></tr>"
    )


def empty(text: str) -> str:
    return f'<tr><td style="padding:10px 2px;font-size:14px;color:{DIM}">{escape(text)}</td></tr>'


def button(label: str, href: str) -> str:
    return (
        f'<table role="presentation" cellpadding="0" cellspacing="0"><tr>'
        f'<td align="center" bgcolor="{AMBER}" style="border-radius:22px;background-color:{AMBER}">'
        f'<a href="{escape(href, quote=True)}" style="display:inline-block;padding:12px 26px;font-family:{FONT};font-size:15px;'
        f'font-weight:700;color:#1a1208;text-decoration:none;border-radius:22px">{escape(label)}</a></td></tr></table>'
    )


def shell(*, preheader: str, title: str, subtitle: str, body: str, footer: str, sender: str | None = None) -> str:
    """The frame every email shares: logo bar, big title, body sections, footer."""
    logo = app_url("/logo.png")
    mark = escape(app_url("/email-watermark.png"), quote=True)
    return f"""\
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>{escape(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:{BG};font-family:{FONT};color:{TEXT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:{BG}">{escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="{BG}" style="background-color:{BG}">
<tr><td align="center" style="padding:28px 12px 40px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">
    <tr><td style="padding:0 4px 16px">
      <table role="presentation" cellpadding="0" cellspacing="0"><tr>
        <td style="padding-right:10px"><img src="{escape(logo, quote=True)}" width="28" height="28" alt="" style="display:block;border:0;border-radius:7px"></td>
        <td style="font-family:{FONT};font-size:15px;font-weight:700;color:{TEXT}">{escape(brand(sender))}</td>
      </tr></table>
    </td></tr>
    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="{CARD}" background="{mark}" style="background-color:{CARD};background-image:url('{mark}');background-repeat:no-repeat;background-position:right bottom;background-size:140px 140px;border-radius:8px;border:1px solid {LINE}">
        <tr><td style="padding:30px 28px 4px">
          <div style="font-family:{FONT};font-size:26px;line-height:32px;font-weight:700;color:{TEXT}">{escape(title)}</div>
          <div style="font-family:{FONT};font-size:14px;font-weight:600;color:{MUTED};padding-top:4px">{escape(subtitle)}</div>
        </td></tr>
        {body}
        <tr><td style="padding:8px 28px 30px"></td></tr>
      </table>
    </td></tr>
    <tr><td style="padding:18px 8px 0;font-family:{FONT};font-size:12px;line-height:18px;color:{DIM};text-align:center">{footer}</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>"""

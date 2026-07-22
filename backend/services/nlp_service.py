"""Natural language event parsing service."""

import json
import os
from datetime import datetime

import pytz
from openai import AsyncOpenAI

from schemas import ParsedEventData

IST = pytz.timezone("Asia/Kolkata")


async def parse_event_text(text: str) -> ParsedEventData:
    """Parse natural language input into structured event data using OpenAI.

    Args:
        text: Natural language event description from the user.

    Returns:
        ParsedEventData with extracted fields.
    """
    api_key = os.getenv("OPENAI_API_KEY", "")
    if not api_key:
        return ParsedEventData(title=text)

    now = datetime.now(IST)
    today_str = now.strftime("%Y-%m-%d")
    time_str = now.strftime("%I:%M %p")

    client = AsyncOpenAI(api_key=api_key)

    system_prompt = (
        f"You are a calendar event parser. Extract event details from natural language.\n"
        f"Today is {today_str}. Current time is {time_str} IST.\n"
        "Return ONLY valid JSON with these fields:\n"
        "{\n"
        '  "title": string,\n'
        '  "start_time": string (ISO8601 UTC, null if unparseable),\n'
        '  "end_time": string (ISO8601 UTC, infer 1 hour duration if not specified, null if start_time is null),\n'
        '  "description": string or null,\n'
        '  "location": string or null,\n'
        '  "mentioned_names": [string] (first names of people mentioned)\n'
        "}\n"
        "If you cannot confidently parse a date/time, set start_time to null."
    )

    try:
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            max_tokens=512,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": text},
            ],
        )

        raw = response.choices[0].message.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
            raw = raw.strip()

        data = json.loads(raw)

        start_time = None
        end_time = None
        if data.get("start_time"):
            start_time = datetime.fromisoformat(data["start_time"])
        if data.get("end_time") and start_time:
            end_time = datetime.fromisoformat(data["end_time"])

        return ParsedEventData(
            title=data.get("title"),
            start_time=start_time,
            end_time=end_time,
            description=data.get("description"),
            location=data.get("location"),
            mentioned_names=data.get("mentioned_names", []),
        )
    except Exception as e:
        print(f"[NLP] Parse error: {e}")
        return ParsedEventData(title=text)

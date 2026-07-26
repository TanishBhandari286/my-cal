"""iCalendar export service."""

import uuid
from datetime import datetime, timezone

from icalendar import Calendar, Event as ICalEvent

from models import Event


def generate_ical(events: list[Event]) -> str:
    """Generate a valid .ics file from a list of events using the icalendar library.

    Args:
        events: List of Event ORM objects.

    Returns:
        iCalendar string.
    """
    cal = Calendar()
    cal.add("prodid", "-//Tanish Calendar//EN")
    cal.add("version", "2.0")

    for ev in events:
        ie = ICalEvent()
        ie.add("uid", f"{ev.id}@tanish-calendar")
        ie.add("dtstamp", datetime.now(timezone.utc))
        ie.add("dtstart", ev.start_time)
        ie.add("dtend", ev.end_time)
        ie.add("summary", ev.title)

        if ev.description:
            ie.add("description", ev.description)
        if ev.location:
            ie.add("location", ev.location)
        if ev.meet_link:
            ie.add("url", ev.meet_link)
        if ev.recurrence_rule:
            ie.add("rrule", ev.recurrence_rule)

        cal.add_component(ie)

    return cal.to_ical().decode("utf-8")

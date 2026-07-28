"""Shared event color palette — mirrors frontend/src/types/index.ts EVENT_COLORS."""

import random

EVENT_COLORS = ["#7aa2f7", "#bb9af7", "#7dcfff", "#9ece6a", "#f7768e", "#e0af68"]


def random_event_color() -> str:
    return random.choice(EVENT_COLORS)

"""Shared event color palette — mirrors frontend/src/types/index.ts EVENT_COLORS."""

import random

# A curated 7-color jewel-tone set — validated for OKLCH lightness/chroma against
# the dark #0a0a0a calendar surface and checked for CVD confusability (dataviz
# skill's validate_palette.js) on the realistic adjacent-pair case. Indigo/rose
# vs emerald/teal sit closer than ideal under an exhaustive all-pairs check, but
# every event always carries a visible title label alongside its color, which is
# the standard mitigation for that tier — color is never the sole identifier here.
EVENT_COLORS = ["#6d83f0", "#e0607a", "#c2872b", "#1fa87a", "#9868c9", "#0d9a92", "#c97a4a"]


def random_event_color() -> str:
    return random.choice(EVENT_COLORS)

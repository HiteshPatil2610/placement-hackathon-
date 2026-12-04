"""Write the S15 opening carousel (cover-flow) into video/edits/S15_close.json.

    python video/tools/s15-carousel.py

Replaces the three "(split, opening)" clips on V2–V4 (sequence 0–216) with a
carousel Student → Department → TPO travelling right to left. Everything else
in the spec is left alone. Then run build-xml.py S15_close.

FCP7 XML keyframes import as linear, so the ease in-out is baked in: a
keyframe every 3 frames during each move (every 2 in the 12-frame intro),
cosine-eased. Each card is split at the middle of each step so the card that
is (becoming) the centre card is on V4, the top track, for every hold.
"""
import json
import math
from pathlib import Path

root = Path(__file__).resolve().parent.parent
SPEC = root / "edits" / "S15_close.json"

END = 216                     # carousel length (frames), = 7.2 s
INTRO = 12                    # Student scales 70→80 %, fades in; Department fades in on the right
STEPS = [(54, 81), (123, 150)]  # 1.4 s holds between; 27-frame steps
CUTS = [0, 67, 136, END]      # track swaps at the middle of each step
SRC_IN = 30                   # panels' source 1.0–8.2 s, as before

# slot → (x, scale %, opacity %); y is always 540
SLOT = {-2: (-320, 50, 0), -1: (380, 50, 45), 0: (960, 80, 100), 1: (1540, 50, 45), 2: (2240, 50, 0)}
CARDS = [("student", "S15 student dashboard"), ("dept", "S15 department dashboard"), ("tpo", "S15 TPO dashboard")]
# per segment: which card sits on V2, V3, V4 (V4 = the centre card of that hold)
TRACKS = [(2, 1, 0), (2, 0, 1), (0, 1, 2)]


def ease(u):
    u = min(max(u, 0.0), 1.0)
    return 0.5 - 0.5 * math.cos(math.pi * u)


def state(card, t):
    slot = card - sum(ease((t - a) / (b - a)) for a, b in STEPS)
    lo = math.floor(slot); hi = min(lo + 1, 2); f = slot - lo
    x, s, o = [SLOT[lo][i] + (SLOT[hi][i] - SLOT[lo][i]) * f for i in range(3)]
    if t < INTRO:
        e = ease(t / INTRO)
        if card == 0:
            s, o = 70 + 10 * e, 100 * e
        elif card == 1:
            o = 45 * e
    return round(x, 1), round(s, 2), round(o, 1)


def samples():
    fs = set(range(0, INTRO + 1, 2)) | set(CUTS[:-1]) | {c - 1 for c in CUTS[1:]}
    for a, b in STEPS:
        fs |= set(range(a, b + 1, 3)) | {b}
    return sorted(fs)


def compress(keys):
    """Drop keys whose value equals both neighbours (keeps ends of every hold)."""
    out = []
    for i, k in enumerate(keys):
        if 0 < i < len(keys) - 1 and keys[i - 1][1] == k[1] == keys[i + 1][1]:
            continue
        out.append(k)
    return out


def main():
    spec = json.loads(SPEC.read_text(encoding="utf-8"))
    for ti in (1, 2, 3):
        spec["video"][ti] = [c for c in spec["video"][ti] if c["start"] >= END]
    fs = samples()
    for seg, (a, b) in enumerate(zip(CUTS, CUTS[1:])):
        for ti, card in zip((1, 2, 3), TRACKS[seg]):
            media, name = CARDS[card]
            frames = [f for f in fs if a <= f < b]
            st = [(f - a, state(card, f)) for f in frames]
            clip = {"name": f"{name} (carousel {seg + 1})", "media": media,
                    "in": SRC_IN + a, "out": SRC_IN + b, "start": a,
                    "center": compress([[f, [v[0], 540]] for f, v in st]),
                    "scale": compress([[f, v[1]] for f, v in st]),
                    "opacity": compress([[f, v[2]] for f, v in st])}
            for k in ("center", "scale", "opacity"):     # constant → static value
                if len(clip[k]) == 2 and clip[k][0][1] == clip[k][1][1]:
                    clip[k] = clip[k][0][1]
            spec["video"][ti].insert(0, clip)
    for ti in (1, 2, 3):
        spec["video"][ti].sort(key=lambda c: c["start"])
    spec["carousel"] = {"generated_by": "video/tools/s15-carousel.py", "slots": {str(k): v for k, v in SLOT.items()},
                        "intro": INTRO, "steps": STEPS, "track_swaps": CUTS[1:-1]}
    SPEC.write_text(json.dumps(spec, indent=1, ensure_ascii=False), encoding="utf-8")
    for t in (0, 6, 12, 54, 67, 81, 123, 136, 150, 215):
        print(t, [state(c, t) for c in range(3)])


if __name__ == "__main__":
    main()

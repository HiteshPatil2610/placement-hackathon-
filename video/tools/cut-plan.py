"""Lay the kept narration out on the final timeline and write timeline.json.

Rules (video/PRODUCTION.md §3):
- Narration is cut on word boundaries. Scene ranges below come from the
  Whisper word timings (video/data/transcript.json); every edge is then moved
  into measured silence using video/data/envelope.json (10 ms dBFS, made by
  envelope.py), because Whisper's word edges can be off by ~0.2 s.
- Inside a kept range, a pause longer than 0.45 s becomes 0.3 s. A pause is
  any stretch below BREATH_DB (-26 dB), so long breaths are tightened too
  (decided 2026-12-02 so the video lands near 4:00).
- 0.3 s between kept ranges of one scene, 0.4 s between scenes.
- 2 s silent open (S00) before S01 and a 3 s end card (S16) after S15.
- Audio cuts X1-X5 (script §2) are left out (PRODUCTION.md §0).

A "pause" is speech-to-speech silence. Each piece keeps real room tone on
both sides (half the target pause each), so neighbouring pieces abut on the
timeline with no digital-silence holes. Everything is quantised to 30 fps
frames, so a pause can differ from its target by up to one frame.

    python video/tools/cut-plan.py      # prints the table, writes timeline.json
"""
import json
import math
from pathlib import Path

FPS = 30
TICKS_PER_SECOND = 254016000000
TICKS_PER_FRAME = TICKS_PER_SECOND // FPS
FRAME = 1.0 / FPS
ENV_STEP = 0.01          # envelope frame, seconds
QUIET_DB = -40           # below this is silence (noise floor is about -50)
BRIDGE = 3               # sound split by <= 30 ms of quiet counts as one run
CORE_DB = -20            # a speech run has a loud core ...
CORE_FRAMES = 5          # ... of at least 50 ms
MIN_EDGE_QUIET = 0.08    # shortest silence accepted at a range edge
BREATH_DB = -26          # inside a range, breaths and room tone sit below this
LONG_PAUSE = 0.45        # pauses longer than this inside a range ...
SHORT_PAUSE = 0.30       # ... become this
RANGE_GAP = 0.30         # between kept ranges of one scene
SCENE_GAP = 0.40         # between scenes
OPEN_FRAMES = 2 * FPS    # S00
END_FRAMES = 3 * FPS     # S16

data = Path(__file__).resolve().parent.parent / "data"
transcript = json.loads((data / "transcript.json").read_text(encoding="utf-8"))
envelope = json.loads((data / "envelope.json").read_text(encoding="utf-8"))

CLIP_FILES = {c: rf"C:\Users\Hitesh\Downloads\{c}.mpeg" for c in envelope}

# id, sequence-friendly name, kept source ranges (Whisper seconds), VO as it plays.
SCENES = [
    ("S01", "Hook: three problems", [("aud-01", 0.0, 4.20)],
     "India's campus placement system has three critical problems."),
    ("S02", "Unverified skills", [("aud-01", 5.18, 20.14)],
     "First, unverified skill claims. Students upload PDF resumes claiming any skill with zero proof. "
     "According to India's Skills Report 2026, only 56% of graduates are actually employable. Yet resumes look perfect."),
    ("S03", "Reactive training", [("aud-01", 21.10, 29.20)],
     "Second, reactive training. Colleges realize students lack Docker or React skills after placement season starts. It's too late."),
    ("S04", "Manual chaos", [("aud-01", 29.20, 36.60)],
     "Third, manual chaos. Excel sheets for eligibility, email threads for scheduling, zero transparency."),
    ("S05", "Three innovations", [("aud-01", 37.48, 67.16)],
     "CampusHire solves this with three innovations. First, evidence-based skill verification. Every skill needs proof "
     "from GitHub, projects or assessments. Second, AI-powered gap analysis. Seven agents scan industry demand and flag "
     "skill gaps six months early. Third, automated, explainable workflows. Replace spreadsheets with intelligent "
     "systems where every decision is transparent. Let me show you how it works."),
    ("S06", "Student: skill profile", [("aud-02", 0.0, 24.54)],
     "This is the student experience. First, skill profile, the platform's core innovation. Every skill has a state: "
     "claimed, observed or verified. Nothing shows as verified without evidence from GitHub code, project submissions "
     "or assessment scores. Each skill shows its confidence level and expiry date. This builds trust with recruiters, "
     "because these aren't just claims on a PDF."),
    ("S07", "Student: target roles", [("aud-02", 25.58, 38.70)],
     "Second, target companies. AI agents analyze the student's verified skills against thousands of job openings. "
     "Then rank companies by fit. Each match shows exact percentages and explains why the student matches."),
    # X1 (aud-02 39.42-47.42) cut.
    ("S08", "Student: learning path", [("aud-02", 47.42, 64.26)],
     "Third, learning path. The gap-bridging AI generates a personalized roadmap targeting their specific weaknesses. "
     "Each task creates new verifiable evidence. If they are weak in SQL, the system assigns SQL projects that prove "
     "competency when completed."),
    ("S09", "Student: mock drive", [("aud-02", 65.24, 84.84)],
     "Finally, mock drive. Students take practice rounds mimicking real placements: aptitude tests, coding challenges "
     "and role-based interviews. The report identifies exactly where they lost marks and which topics need work. This "
     "happens six months before placement season, so there is time to improve."),
    # X5 (aud-03 14.00-21.64, "If 60% of CSE students ...") cut.
    ("S10", "Admin: skills tab", [("aud-03", 0.0, 13.42), ("aud-03", 22.34, 26.64)],
     "Now, the admin perspective. This is where placement officers get intelligence. The analytics dashboard has four "
     "critical tabs. Skills shows a heat map of weak skills across the entire cohort. The system tracks improvement "
     "over time, before versus after the intervention."),
    # X2 (aud-03 35.80-42.34) cut.
    ("S11", "Admin: industry trends", [("aud-03", 27.64, 35.24), ("aud-03", 42.84, 47.86)],
     "Industry trends: an AI agent continuously scans job postings across tech companies and identifies rising skills. "
     "This creates a proactive training target, not a reactive scramble when placements fail."),
    # X3 (aud-03 55.32-60.14) and X4 (60.72-66.10) cut.
    ("S12", "Admin: predictions", [("aud-03", 49.18, 55.32), ("aud-03", 66.74, 70.98)],
     "Predictions forecast the batch placement rate using skills, mock scores and learning progress. Officers can "
     "assign mentors early, not after students fail the interview."),
    ("S13", "Admin: agents & fairness", [("aud-03", 71.90, 87.08)],
     "Agents monitors all activity and runs automatic fairness checks. It flags when selection results show bias "
     "across gender, category or branch. Every AI decision is logged, explainable and subject to human review."),
    ("S14", "Drives montage", [("aud-03", 87.76, 103.96)],
     "Officers also manage drives with automatic eligibility rules, coordinated scheduling and zero spreadsheet chaos. "
     "Everything happens in one platform, and every decision is transparent. Students can see exactly why they were "
     "marked eligible or ineligible."),
    ("S15", "Close", [("aud-04", 0.0, 25.56)],
     "CampusHire transforms campus placement from manual, reactive chaos into an intelligent, proactive system. "
     "Evidence-based profiles build trust. AI agents work 24/7, but humans control every critical decision. Seven AI "
     "agents, multi-tenant architecture — this isn't just software. It's placement intelligence for India's 40 million "
     "college students. Thank you."),
]


def speech_runs(clip):
    """Stretches of speech as [start, end) envelope-frame indices.

    A run of sound (>= QUIET_DB, gaps <= BRIDGE bridged) is speech only if it
    has a loud core (>= CORE_FRAMES frames at >= CORE_DB); breaths and clicks
    between sentences have none and count as silence.
    """
    env = envelope[clip]
    runs, i, n = [], 0, len(env)
    while i < n:
        if env[i] >= QUIET_DB:
            j = i
            while j < n and (env[j] >= QUIET_DB or any(v >= QUIET_DB for v in env[j:j + BRIDGE + 1])):
                j += 1
            runs.append((i, j))
            i = j
        else:
            i += 1
    return [r for r in runs if sum(v >= CORE_DB for v in env[r[0]:r[1]]) >= CORE_FRAMES]


def quiet_runs(clip):
    """Silences between speech runs as (start, end) seconds."""
    sp = speech_runs(clip)
    out = [(a[1] * ENV_STEP, b[0] * ENV_STEP) for a, b in zip(sp, sp[1:])]
    # Lead-in and tail of the file count as silences too.
    return [(0.0, sp[0][0] * ENV_STEP)] + out + [(sp[-1][1] * ENV_STEP, clip_len(clip))]


def soft_runs(clip):
    """Stretches with no frame at or above BREATH_DB (silence plus breaths),
    as (start, end) seconds. Used for pause tightening inside a range."""
    env = envelope[clip]
    runs, i, n = [], 0, len(env)
    while i < n:
        if env[i] < BREATH_DB:
            j = i
            while j < n and env[j] < BREATH_DB:
                j += 1
            runs.append((i * ENV_STEP, j * ENV_STEP))
            i = j
        else:
            i += 1
    return runs


def clip_len(clip):
    return len(envelope[clip]) * ENV_STEP


def speech_bounds(clip, a, b):
    """Move Whisper's range edges onto the silences around them."""
    runs = quiet_runs(clip)
    if a <= 0.05:
        first_loud = speech_runs(clip)[0][0]
        start, quiet_before = first_loud * ENV_STEP, first_loud * ENV_STEP
    else:
        cands = [r for r in runs if a - 1.0 <= r[1] <= a + 1.0 and r[1] - r[0] >= MIN_EDGE_QUIET]
        if not cands:
            raise SystemExit(f"{clip} {a}: no silence before the range start")
        r = max(cands, key=lambda r: (r[1] - r[0], -abs(r[1] - a)))
        start, quiet_before = r[1], r[1] - r[0]
    if b >= clip_len(clip) - 0.3:
        last_loud = speech_runs(clip)[-1][1]
        end, quiet_after = last_loud * ENV_STEP, clip_len(clip) - last_loud * ENV_STEP
    else:
        cands = [r for r in runs if b - 1.0 <= r[0] <= b + 1.0 and r[1] - r[0] >= MIN_EDGE_QUIET]
        if not cands:
            raise SystemExit(f"{clip} {b}: no silence after the range end")
        r = max(cands, key=lambda r: (r[1] - r[0], -abs(r[0] - b)))
        end, quiet_after = r[0], r[1] - r[0]
    return start, end, quiet_before, quiet_after


def split_range(clip, a, b):
    """Speech pieces of one kept range, split at every pause > LONG_PAUSE."""
    start, end, q_before, q_after = speech_bounds(clip, a, b)
    pieces, cur = [], [start, None, q_before, None]
    for r0, r1 in soft_runs(clip):
        if r0 > start and r1 < end and r1 - r0 > LONG_PAUSE:
            cur[1], cur[3] = r0, r1 - r0
            pieces.append(cur)
            cur = [r1, None, r1 - r0, None]
    cur[1], cur[3] = end, q_after
    pieces.append(cur)
    return pieces  # [speech_start, speech_end, quiet_before, quiet_after]


def words_in(clip, a, b):
    ws = [w for s in transcript[clip]["segments"] for w in s["words"]]
    return [w for w in ws if w[0] >= a - 0.05 and w[1] <= b + 0.05]


def tc(frames):
    return {"frames": frames, "seconds": round(frames / FPS, 4), "ticks": str(frames * TICKS_PER_FRAME)}


def fmt(sec):
    return f"{int(sec // 60)}:{sec % 60:05.2f}"


# Build the flat list of pieces with the gap that precedes each one.
flat = []  # (scene_index, clip, speech_s, speech_e, q_before, q_after, gap_before)
for si, (_, _, ranges, _) in enumerate(SCENES):
    for ri, (clip, a, b) in enumerate(ranges):
        for pi, (s, e, qb, qa) in enumerate(split_range(clip, a, b)):
            if pi > 0:
                gap = SHORT_PAUSE
            elif ri > 0:
                gap = RANGE_GAP
            elif si > 0:
                gap = SCENE_GAP
            else:
                gap = None  # first piece: starts the timeline after the open
            flat.append([si, clip, s, e, qb, qa, gap])

pieces = []
prev_tl_end = OPEN_FRAMES
prev_tl_speech_end = None
for k, (si, clip, s, e, qb, qa, gap) in enumerate(flat):
    next_gap = flat[k + 1][6] if k + 1 < len(flat) else SCENE_GAP
    head = min((gap or SCENE_GAP) / 2, qb - 0.02)
    tail = min(next_gap / 2, qa - 0.02)
    src_in = max(0, math.ceil((s - head) * FPS - 1e-6))
    src_out = math.floor((e + tail) * FPS + 1e-6)
    lead = s - src_in / FPS  # room tone before the first word, seconds
    if prev_tl_speech_end is None:
        tl_in = OPEN_FRAMES
    else:
        tl_in = max(prev_tl_end, round((prev_tl_speech_end + gap - lead) * FPS))
    tl_out = tl_in + (src_out - src_in)
    pause = None if prev_tl_speech_end is None else tl_in / FPS + lead - prev_tl_speech_end
    pieces.append({
        "scene": SCENES[si][0], "clip": clip,
        "speech": [round(s, 3), round(e, 3)],
        "src_in": tc(src_in), "src_out": tc(src_out),
        "tl_in": tc(tl_in), "tl_out": tc(tl_out),
        "pause_before": None if pause is None else round(pause, 3),
    })
    prev_tl_end = tl_out
    prev_tl_speech_end = tl_in / FPS + (e - src_in / FPS)

scenes = [{
    "id": "S00", "name": "Cold open", "vo": "", "ranges": [], "pieces": [],
    "in": tc(0), "out": tc(OPEN_FRAMES), "duration": tc(OPEN_FRAMES),
}]
for si, (sid, name, ranges, vo) in enumerate(SCENES):
    ps = [p for p in pieces if p["scene"] == sid]
    scenes.append({
        "id": sid, "name": name, "vo": vo,
        "ranges": [{"clip": c, "start": round(ps_[0], 3), "end": round(ps_[1], 3),
                    "whisper": [a, b], "words": len(words_in(c, a, b))}
                   for (c, a, b) in ranges
                   for ps_ in [speech_bounds(c, a, b)]],
        "pieces": ps,
        "in_frames": ps[0]["tl_in"]["frames"],
        "speech_in": round(ps[0]["tl_in"]["seconds"] + ps[0]["speech"][0] - ps[0]["src_in"]["seconds"], 3),
        "speech_out": round(ps[-1]["tl_in"]["seconds"] + ps[-1]["speech"][1] - ps[-1]["src_in"]["seconds"], 3),
    })
# A scene runs from its first piece to the next scene's first piece (no holes).
for k in range(1, len(scenes)):
    sc = scenes[k]
    start = sc.pop("in_frames")
    end = scenes[k + 1]["in_frames"] if k + 1 < len(scenes) else sc["pieces"][-1]["tl_out"]["frames"]
    sc["in"], sc["out"], sc["duration"] = tc(start), tc(end), tc(end - start)
vo_end = scenes[-1]["out"]["frames"]
scenes.append({
    "id": "S16", "name": "End card", "vo": "", "ranges": [], "pieces": [],
    "in": tc(vo_end), "out": tc(vo_end + END_FRAMES), "duration": tc(END_FRAMES),
})
total = vo_end + END_FRAMES

timeline = {
    "fps": FPS, "ticks_per_second": str(TICKS_PER_SECOND), "ticks_per_frame": str(TICKS_PER_FRAME),
    "sequence": {"width": 1920, "height": 1080, "audio_rate": 48000},
    "rules": {"quiet_db": QUIET_DB, "long_pause": LONG_PAUSE, "short_pause": SHORT_PAUSE,
              "range_gap": RANGE_GAP, "scene_gap": SCENE_GAP, "open_s": OPEN_FRAMES / FPS, "end_card_s": END_FRAMES / FPS},
    "cuts_removed": ["X1 aud-02 39.42-47.42", "X2 aud-03 35.80-42.34", "X3 aud-03 55.32-60.14", "X4 aud-03 60.72-66.10", "X5 aud-03 14.00-21.64"],
    "clips": CLIP_FILES,
    "total": tc(total),
    "scenes": scenes,
}
(data / "timeline.json").write_text(json.dumps(timeline, indent=1, ensure_ascii=False), encoding="utf-8")

print(f"{'id':4s} {'name':28s} {'in':>8s} {'out':>8s} {'dur':>6s} pieces")
for sc in scenes:
    print(f"{sc['id']:4s} {sc['name']:28s} {fmt(sc['in']['seconds']):>8s} {fmt(sc['out']['seconds']):>8s} "
          f"{sc['duration']['seconds']:6.2f} {len(sc['pieces'])}")
pauses = [p["pause_before"] for p in pieces if p["pause_before"] is not None]
print(f"pieces {len(pieces)}, pauses {min(pauses):.2f}-{max(pauses):.2f}s")
print(f"TOTAL {fmt(total / FPS)} ({total} frames)  ->  wrote {data / 'timeline.json'}")

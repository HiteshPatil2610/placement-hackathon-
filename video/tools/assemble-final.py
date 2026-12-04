"""Assemble video/edits/CAMPUSHIRE_FINAL.json from the scene specs.

    python video/tools/assemble-final.py [--gain-db 0.0]

- every scene's video clips shifted to its timeline.json start (flattened, same
  track numbers as in the scene spec); scene narration is dropped
- narration once on A1 from VO_MASTER.json, at --gain-db
- S16 per S16_MODE: none (ends on S15, default), landing, or the end card
- SFX on A2–A4 from data/sfx-cues.json
- a 6-frame dip to black between parts (3 frames out, 3 in), PRODUCTION.md §5
- 10-frame fade in at the start and fade out at the end
- V1 gaps filled with black (BG_Black.mov), so V1 has no holes; the
  sequence background is black too, so the picture is unchanged
- markers S00–S16 from VO_MASTER.json
Then run build-xml.py CAMPUSHIRE_FINAL.
"""
import argparse
import copy
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
SCENES = ["S00_S04_problem", "S05_innovations", "S06_skill_profile", "S07_S08_learning_path",
          "S09_mock_drive", "S10_S12_officer", "S13_fairness", "S14_drives_montage", "S15_close"]
PART_STARTS = ["S05", "S06", "S10", "S14", "S15"]   # 1→2, 2→3, 3→4, 4→5, 5→6
RENDERS = "E:/Adobe creation save/campusvid-assets/renders/"
DIP, FADE = 3, 10
S16_MODE = "none"   # "none": the video ends on S15's last frame (prompt 15); "landing": S15 landing scroll continues; "endcard": GFX_S16_EndCard


def load(name):
    return json.loads((root / "edits" / f"{name}.json").read_text(encoding="utf-8"))


def main(gain_db):
    tl = json.loads((root / "data" / "timeline.json").read_text(encoding="utf-8"))
    scene_in = {s["id"]: s["in"]["frames"] for s in tl["scenes"]}
    total = tl["total"]["frames"]
    media, by_path = {}, {}

    def media_key(m):
        p = m["path"]
        if p not in by_path:
            k = re.sub(r"[^A-Za-z0-9]+", "_", Path(p).stem).strip("_")
            while k in media:
                k += "_"
            media[k] = dict(m)
            by_path[p] = k
        return by_path[p]

    video = [[] for _ in range(4)]
    for name in SCENES:
        spec = load(name)
        sid = name.split("_")[0]          # first scene id: S00_S04_problem → S00
        off = scene_in[sid]
        assert spec.get("timeline_in_frame", off) == off, name
        for ti, track in enumerate(spec["video"]):
            while len(video) <= ti:
                video.append([])
            for c in track:
                c = copy.deepcopy(c)
                c["media"] = media_key(spec["media"][c["media"]])
                c["start"] += off
                c["name"] = f"{sid} · {c.get('name', c['media'])}"
                video[ti].append(c)

    s16 = scene_in["S16"]
    if S16_MODE == "none":
        total = s16          # no S16: the sequence ends where S15 ends
    elif S16_MODE == "landing":
        # The S15 landing-page scroll carries on through S16 instead of the end card,
        # continuing from the S15 clip's out-point (prompt 14).
        land = next(c for c in video[0] if c["start"] + c["out"] - c["in"] == s16 and "landing" in c["media"])
        video[0].append({"name": "S16 · landing page scroll (continued)", "media": land["media"],
                         "in": land["out"], "out": land["out"] + total - s16, "start": s16})
    else:
        end = media_key({"path": RENDERS + "GFX_S16_EndCard.mov", "kind": "video", "duration": 90})
        video[0].append({"name": "S16 · GFX_S16_EndCard", "media": end, "in": 0, "out": total - s16, "start": s16})

    # V1 gaps → black filler
    black = media_key({"path": RENDERS + "BG_Black.mov", "kind": "video", "duration": 900})
    v1 = sorted(video[0], key=lambda c: c["start"])
    fill, t = [], 0
    for c in v1 + [{"start": total, "in": 0, "out": 0}]:
        while t < c["start"]:
            n = min(c["start"] - t, 900)
            fill.append({"name": "black (V1 filler)", "media": black, "in": 0, "out": n, "start": t})
            t += n
        t = max(t, c["start"] + c["out"] - c["in"])
    video[0] = sorted(v1 + fill, key=lambda c: c["start"])

    def add_opacity(c, keys):
        if isinstance(c.get("opacity"), list):
            return False          # already animated (e.g. S15 panels fade in themselves)
        c["opacity"] = keys
        return True

    dips = [scene_in[s] for s in PART_STARTS]
    for track in video:
        for c in track:
            d = c["out"] - c["in"]
            if c["start"] in dips:
                add_opacity(c, [[0, 0], [DIP, 100]])
            if c["start"] + d in dips:
                add_opacity(c, [[d - 1 - DIP, 100], [d - 1, 0]])
            if c["start"] == 0 and c["media"] != black:
                add_opacity(c, [[0, 0], [FADE, 100]])
            if c["start"] + d == total:
                add_opacity(c, [[d - 1 - FADE, 100], [d - 1, 0]])

    vo = load("VO_MASTER")
    audio = []
    for c in vo["audio"][0]:
        c = dict(c)
        c["media"] = media_key(vo["media"][c["media"]])
        if gain_db:
            c["level_db"] = gain_db
        audio.append(c)

    # Sound design (data/sfx-cues.json): A2 clicks/ticks/success, A3 whooshes/swells, A4 the intro sting.
    cues = json.loads((root / "data" / "sfx-cues.json").read_text(encoding="utf-8"))["cues"]
    sfx_tracks = {"A2": [], "A3": [], "A4": []}
    for q in cues:
        k = media_key({"path": q["file"], "kind": "audio", "duration": q["length"]})
        c = {"name": f"SFX {q['type']} · {q['marks'][:60]}", "media": k, "in": 0, "out": q["length"], "start": q["frame"]}
        if q.get("gain_db"):
            c["level_db"] = q["gain_db"]
        if q.get("fade"):
            c["fade"] = q["fade"]
        assert q["frame"] + q["length"] <= total, q
        sfx_tracks[q["track"]].append(c)

    spec = {
        "name": "CAMPUSHIRE_FINAL",
        "note": "Generated by video/tools/assemble-final.py from the scene specs and VO_MASTER.json; do not edit by hand.",
        "fps": 30, "width": 1920, "height": 1080, "duration": total,
        "narration_gain_db": gain_db,
        "media": media,
        "video": [sorted(t, key=lambda c: c["start"]) for t in video],
        "audio": [audio] + [sorted(sfx_tracks[t], key=lambda c: c["start"]) for t in ("A2", "A3", "A4")],
        "markers": [m for m in vo["markers"] if m["frame"] < total],
    }
    (root / "edits" / "CAMPUSHIRE_FINAL.json").write_text(json.dumps(spec, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"CAMPUSHIRE_FINAL: {total} frames, {sum(len(t) for t in spec['video'])} video clips "
          f"({len(fill)} black fillers), {len(audio)} narration pieces, gain {gain_db} dB, {len(cues)} SFX cues, "
          f"{len(spec['markers'])} markers, {len(media)} media")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--gain-db", type=float, default=0.0)
    main(ap.parse_args().gain_db)

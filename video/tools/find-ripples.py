"""Find the frames where the capture cursor's click ripple first appears.

    python video/tools/find-ripples.py [--from 1800] [--to 7177]

The recorder (capture/lib/overlays.js) draws a gold (#C39A67) ring around the
cursor dot on every click. For each take used in edits/CAMPUSHIRE_FINAL.json,
the source PNGs are scanned over the clip's source range; a frame whose
gold-pixel count jumps against the previous frame, close to where gold already
was (the cursor dot), is a ripple onset. Prints source frame, timeline frame
and the ripple position, and writes a crop of each hit for checking.
"""
import argparse
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent.parent
GOLD = np.array([195, 154, 103], dtype=np.int16)
TOL = np.array([24, 24, 30], dtype=np.int16)
OUT = Path("E:/Adobe creation save/campusvid-assets/exports/review_sfx")


def gold_mask(path):
    a = np.asarray(Image.open(path).convert("RGB"), dtype=np.int16)
    return (np.abs(a - GOLD) < TOL).all(axis=2)


def frames_dir(mov):
    """footage/<dir>/S15_approve_take01.mov → footage/<dir>/approve_take01/"""
    p = Path(mov)
    stem = re.sub(r"^S\d\d_", "", p.stem)
    for cand in (p.parent / stem, p.parent / p.stem):
        if (cand / "frame_000001.png").exists():
            return cand
    return None


def stats(path):
    """Locate the cursor dot (a round gold blob ~16 px across) and count gold
    pixels in a ring 13-45 px around it, where the ripple ring appears."""
    from scipy import ndimage
    m = gold_mask(path)
    lab, n = ndimage.label(m)
    if n == 0:
        return (str(path), -1, -1, 0)
    objs = ndimage.find_objects(lab)
    sizes = ndimage.sum(m, lab, range(1, n + 1))
    best = None
    for i, (sl, area) in enumerate(zip(objs, sizes)):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if sl[1].start < 70 and sl[0].start < 70:
            continue   # the app's gold logo mark, top-left
        if 120 <= area <= 320 and 12 <= h <= 22 and 12 <= w <= 22 and abs(h - w) <= 3 and 0.6 * h * w < area < 0.88 * h * w:
            best = ((sl[1].start + sl[1].stop) // 2, (sl[0].start + sl[0].stop) // 2)
            break
    if not best:
        return (str(path), -1, -1, 0)
    cx, cy = best
    y0, y1, x0, x1 = max(0, cy - 45), cy + 46, max(0, cx - 45), cx + 46
    sub = m[y0:y1, x0:x1]
    yy, xx = np.mgrid[y0:y0 + sub.shape[0], x0:x0 + sub.shape[1]]
    r = np.hypot(xx - cx, yy - cy)
    ring = int((sub & (r >= 13) & (r <= 45)).sum())
    return (str(path), cx, cy, ring)


def pair(args):
    """Dot position in `cur`, whether it is where it was in `prev`, and the mean
    change of the pixels in a ring 12-34 px around it (ripple or page reacting)."""
    prev, cur = args
    _, x, y, _ = stats(cur)
    _, px, py, _ = stats(prev)
    if x < 0 or px < 0:
        return (cur, x, y, False, 0.0)
    a = np.asarray(Image.open(cur).convert("L"), dtype=np.int16)
    b = np.asarray(Image.open(prev).convert("L"), dtype=np.int16)
    y0, y1, x0, x1 = max(0, y - 34), y + 35, max(0, x - 34), x + 35
    yy, xx = np.mgrid[y0:y0 + a[y0:y1, x0:x1].shape[0], x0:x0 + a[y0:y1, x0:x1].shape[1]]
    r = np.hypot(xx - x, yy - y)
    ring = (r >= 12) & (r <= 34)
    d = float(np.abs(a[y0:y1, x0:x1] - b[y0:y1, x0:x1])[ring].mean())
    return (cur, x, y, abs(x - px) <= 1 and abs(y - py) <= 1, d)


def main(t0, t1):
    from concurrent.futures import ProcessPoolExecutor
    spec = json.loads((root / "edits" / "CAMPUSHIRE_FINAL.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = []
    for track in spec["video"]:
        for c in track:
            mov = spec["media"][c["media"]]["path"]
            d = c["out"] - c["in"]
            if "/footage/" not in mov or "landing" in mov or c["start"] + d < t0 or c["start"] > t1:
                continue
            fd = frames_dir(mov)
            if fd:
                jobs.append((c, fd))
    f = lambda fd, s: str(fd / f"frame_{s + 1:06d}.png")
    pairs = sorted({(f(fd, s - 1), f(fd, s)) for c, fd in jobs for s in range(max(1, c["in"] - 8), c["out"])
                    if Path(f(fd, s)).exists()})
    with ProcessPoolExecutor(max_workers=4) as ex:
        st = {r[0]: r[1:] for r in ex.map(pair, pairs, chunksize=8)}
    hits = []
    for c, fd in jobs:
        last = -99
        for src in range(c["in"], c["out"]):
            cur = st.get(f(fd, src))
            hist = [st.get(f(fd, s)) for s in range(src - 4, src)]
            if not cur or any(h is None for h in hist):
                continue
            still = cur[2] and all(h[2] for h in hist)
            quiet = all(h[3] < 4 for h in hist)
            if still and quiet and cur[3] >= 8 and src - last > 12:
                last = src
                tl = c["start"] + src - c["in"]
                hits.append((tl, src, fd.name, cur[0], cur[1], round(cur[3], 1), c["name"]))
    hits.sort()
    for h in hits:
        print("timeline %5d  src %4d  %-26s dot (%4d,%4d)  ring change %5.1f | %s" % h)
    (OUT / "ripples.json").write_text(json.dumps(hits, indent=1), encoding="utf-8")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="t0", type=int, default=0)
    ap.add_argument("--to", dest="t1", type=int, default=7177)
    a = ap.parse_args()
    main(a.t0, a.t1)

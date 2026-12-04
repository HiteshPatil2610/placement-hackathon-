"""Build a 10 ms loudness envelope (dBFS) of each narration clip.

Input: the 16 kHz mono float32 decodes made by decode-mp3.mjs (aud-0N.f32).
Output: video/data/envelope.json, {clip: [dB per 10 ms frame, ...]}.
cut-plan.py uses it to place every cut inside measured silence, because
Whisper's word edges can be off by 0.2 s.

    python video/tools/envelope.py <folder with aud-0N.f32>
"""
import json
import sys
from pathlib import Path

import numpy as np

src = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
out = {}
for name in ["aud-01", "aud-02", "aud-03", "aud-04"]:
    a = np.fromfile(src / f"{name}.f32", dtype="<f4")
    f = a[: len(a) // 160 * 160].reshape(-1, 160)
    db = 20 * np.log10(np.sqrt((f ** 2).mean(1)) + 1e-9)
    out[name] = [int(round(max(v, -90))) for v in db]
    print(name, f"{len(a) / 16000:.2f}s", len(out[name]), "frames")
dest = Path(__file__).resolve().parent.parent / "data" / "envelope.json"
dest.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
print("wrote", dest)

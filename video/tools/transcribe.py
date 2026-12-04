import json
import sys
from pathlib import Path

import types

# PyAV's DLL is blocked by Smart App Control; audio is passed in already decoded.
sys.modules['av'] = types.ModuleType('av')

import numpy as np
from faster_whisper import WhisperModel

here = Path(__file__).parent
model = WhisperModel(sys.argv[1] if len(sys.argv) > 1 else "base.en", device="cpu", compute_type="int8")
result = {}
for name in ["aud-01", "aud-02", "aud-03", "aud-04"]:
    audio = np.fromfile(here / f"{name}.f32", dtype="<f4")
    segments, info = model.transcribe(audio, language="en", word_timestamps=True, vad_filter=False, beam_size=5)
    segs = []
    for seg in segments:
        segs.append({
            "start": round(seg.start, 2),
            "end": round(seg.end, 2),
            "text": seg.text.strip(),
            "words": [[round(w.start, 2), round(w.end, 2), w.word] for w in (seg.words or [])],
        })
    result[name] = {"duration": round(len(audio) / 16000, 2), "segments": segs}
    print(f"== {name} ({len(audio) / 16000:.1f}s)")
    for s in segs:
        print(f"[{s['start']:6.2f}-{s['end']:6.2f}] {s['text']}")
(here / "transcript.json").write_text(json.dumps(result, indent=1), encoding="utf-8")

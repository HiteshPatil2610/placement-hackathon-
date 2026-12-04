"""Build a Final Cut Pro 7 XML (xmeml v4) sequence from an edit spec.

    python video/tools/build-xml.py <sequence>
    reads  video/edits/<sequence>.json
    writes video/xml/<sequence>.xml

The spec is the single source of truth for a scene's edit (PRODUCTION.md §2).
All times are integer frames at the spec's fps (30). Spec format:

{
  "name": "S06_skill_profile",
  "fps": 30, "width": 1920, "height": 1080,
  "duration": 731,                       # sequence length, frames
  "media": {                             # every file the edit uses
    "aud02":  {"path": "C:/Users/.../aud-02.mpeg", "kind": "audio", "duration": 2592},
    "dash":   {"path": "E:/.../dashboard.mov",     "kind": "video", "duration": 120},
    "cap1":   {"path": "E:/.../CAP_x.mov",         "kind": "video", "duration": 90, "alpha": true},
    "inset":  {"path": "E:/.../inset.mov", "kind": "video", "duration": 816, "width": 960, "height": 540}  # optional size, default = sequence
  },
  "video": [                             # V1, V2, V3 … each a list of clips
    [ {"media": "dash", "in": 0, "out": 60, "start": 0,
       "scale": 100 | [[frame, value], …],         # Motion scale (%); keyframe frames are clip-relative
       "center": [x, y] | [[frame, [x, y]], …],    # Motion position in sequence pixels
       "opacity": 100 | [[frame, value], …]} ]
  ],
  "audio": [ [ {"media": "aud02", "in": 14, "out": 75, "start": 0, "level_db": 0} ] ],
  "markers": [ {"frame": 0, "name": "S06"} ]
}

"in"/"out" are source frames (out exclusive); "start" is the timeline frame.
"""
import json
import sys
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape

root = Path(__file__).resolve().parent.parent


def pathurl(p):
    p = str(p).replace("\\", "/")
    return "file://localhost/" + quote(p, safe="/:")


def rate(fps):
    return f"<rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate>"


def keyed(param_id, name, value, fmt, lo, hi, offset=0):
    """A motion/opacity parameter: a static value or [[frame, value], …] keyframes.

    Keyframe frames in the spec are clip-relative; Premiere reads FCP7 <when>
    as source-media frames, so the clip's in-point is added (offset)."""
    out = [f"<parameter authoringApp=\"PremierePro\"><parameterid>{param_id}</parameterid><name>{name}</name>"]
    if lo is not None:
        out.append(f"<valuemin>{lo}</valuemin><valuemax>{hi}</valuemax>")
    # Keyframes look like [[frame, value], …]; a static centre is [x, y].
    is_keys = isinstance(value, list) and value and isinstance(value[0], list)
    if is_keys:
        out.append(f"<value>{fmt(value[0][1])}</value>")
        for f, v in value:
            out.append(f"<keyframe><when>{int(f) + offset}</when><value>{fmt(v)}</value></keyframe>")
    else:
        out.append(f"<value>{fmt(value)}</value>")
    out.append("</parameter>")
    return "".join(out)


def main(name):
    spec = json.loads((root / "edits" / f"{name}.json").read_text(encoding="utf-8"))
    fps, W, H = spec.get("fps", 30), spec.get("width", 1920), spec.get("height", 1080)
    media = spec["media"]
    seen = set()

    def file_el(key):
        m = media[key]
        fid = f"file-{key}"
        if fid in seen:
            return f'<file id="{fid}"/>'
        seen.add(fid)
        parts = [f'<file id="{fid}"><name>{escape(Path(m["path"]).name)}</name>',
                 f"<pathurl>{pathurl(m['path'])}</pathurl>", rate(fps),
                 f"<duration>{m['duration']}</duration><media>"]
        if m["kind"] == "video":
            # Media smaller than the sequence (e.g. S05's 960×540 insets) declare their own size.
            mw, mh = m.get("width", W), m.get("height", H)
            parts.append(f"<video><samplecharacteristics>{rate(fps)}<width>{mw}</width><height>{mh}</height>"
                         f"<pixelaspectratio>square</pixelaspectratio></samplecharacteristics></video>")
        if m["kind"] == "audio" or m.get("has_audio"):
            parts.append("<audio><samplecharacteristics><depth>16</depth><samplerate>48000</samplerate>"
                         "</samplecharacteristics><channelcount>2</channelcount></audio>")
        parts.append("</media></file>")
        return "".join(parts)

    def center_fmt_for(mw, mh):
        # FCP7 centre: offset from the sequence centre, in sequence pixels, as a
        # fraction of the *clip's* frame size (Premiere reads it that way; for
        # full-frame media that is the sequence size).
        return lambda v: f"<horiz>{(v[0] - W / 2) / mw:.6f}</horiz><vert>{(v[1] - H / 2) / mh:.6f}</vert>"

    cid = 0

    def clipitem(c, track_kind):
        nonlocal cid
        cid += 1
        m = media[c["media"]]
        dur = c["out"] - c["in"]
        x = [f'<clipitem id="clip-{cid}"><name>{escape(c.get("name", Path(m["path"]).stem))}</name>',
             "<enabled>TRUE</enabled>", f"<duration>{m['duration']}</duration>", rate(fps),
             f"<start>{c['start']}</start><end>{c['start'] + dur}</end><in>{c['in']}</in><out>{c['out']}</out>",
             file_el(c["media"])]
        if track_kind == "video":
            if m.get("alpha"):
                x.append("<alphatype>straight</alphatype>")
            effects = []
            if "scale" in c or "center" in c:
                p = ["<filter><effect><name>Basic Motion</name><effectid>basic</effectid>"
                     "<effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype>"]
                if "scale" in c:
                    p.append(keyed("scale", "Scale", c["scale"], lambda v: f"{v:g}", 0, 1000, c["in"]))
                if "center" in c:
                    p.append(keyed("center", "Center", c["center"],
                                   center_fmt_for(m.get("width", W), m.get("height", H)), None, None, c["in"]))
                p.append("</effect></filter>")
                effects.append("".join(p))
            if "opacity" in c:
                effects.append("<filter><effect><name>Opacity</name><effectid>opacity</effectid>"
                               "<effectcategory>motion</effectcategory><effecttype>motion</effecttype><mediatype>video</mediatype>"
                               + keyed("opacity", "opacity", c["opacity"], lambda v: f"{v:g}", 0, 100, c["in"])
                               + "</effect></filter>")
            x.extend(effects)
        else:
            x.append("<sourcetrack><mediatype>audio</mediatype><trackindex>1</trackindex></sourcetrack>")
            fade = c.get("fade")          # [in_frames, out_frames]: linear level ramps from/to silence
            if c.get("level_db", 0) or fade:
                gain = 10 ** (c.get("level_db", 0) / 20)
                keys = ""
                if fade:
                    fi, fo = fade
                    pts = ([(0, 0.0), (fi, gain)] if fi else [(0, gain)]) + ([(dur - fo, gain), (dur, 0.0)] if fo else [(dur, gain)])
                    keys = "".join(f"<keyframe><when>{f + c['in']}</when><value>{v:.5f}</value></keyframe>" for f, v in pts)
                x.append("<filter><effect><name>Audio Levels</name><effectid>audiolevels</effectid>"
                         "<effectcategory>audiolevels</effectcategory><effecttype>audiolevels</effecttype>"
                         f"<mediatype>audio</mediatype><parameter><parameterid>level</parameterid><name>Level</name>"
                         f"<valuemin>0</valuemin><valuemax>3.98109</valuemax><value>{gain:.5f}</value>{keys}</parameter></effect></filter>")
        x.append("</clipitem>")
        return "".join(x)

    v_tracks = "".join("<track>" + "".join(clipitem(c, "video") for c in t) + "</track>" for t in spec.get("video", []))
    a_tracks = "".join("<track>" + "".join(clipitem(c, "audio") for c in t) + "</track>" for t in spec.get("audio", []))
    markers = "".join(f"<marker><name>{escape(mk['name'])}</name><comment>{escape(mk.get('comment', ''))}</comment>"
                      f"<in>{mk['frame']}</in><out>-1</out></marker>" for mk in spec.get("markers", []))
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">'
           f'<sequence id="seq-{escape(spec["name"])}"><name>{escape(spec["name"])}</name>'
           f"<duration>{spec['duration']}</duration>{rate(fps)}"
           "<timecode><rate><timebase>30</timebase><ntsc>FALSE</ntsc></rate><string>00:00:00:00</string>"
           "<frame>0</frame><displayformat>NDF</displayformat></timecode>"
           f"<media><video><format><samplecharacteristics>{rate(fps)}<width>{W}</width><height>{H}</height>"
           "<anamorphic>FALSE</anamorphic><pixelaspectratio>square</pixelaspectratio><fielddominance>none</fielddominance>"
           f"</samplecharacteristics></format>{v_tracks}</video>"
           "<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth>"
           f"<samplerate>48000</samplerate></samplecharacteristics></format>{a_tracks}</audio></media>"
           f"{markers}</sequence></xmeml>\n")
    out = root / "xml" / f"{spec['name']}.xml"
    out.parent.mkdir(exist_ok=True)
    out.write_text(xml, encoding="utf-8")
    # Sanity: every clip fits its media and the sequence.
    for kind in ("video", "audio"):
        for ti, t in enumerate(spec.get(kind, [])):
            for c in t:
                assert 0 <= c["in"] < c["out"] <= media[c["media"]]["duration"], (kind, ti, c)
                assert c["start"] + c["out"] - c["in"] <= spec["duration"], (kind, ti, c)
    print(f"wrote {out}  ({cid} clips, {len(markers and spec['markers'])} markers)")


if __name__ == "__main__":
    main(sys.argv[1])

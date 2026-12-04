"""Duration, picture size, frame rate and audio of an MP4, read from its boxes.

    python video/tools/mp4info.py <file.mp4>

Stands in for ffprobe, which Smart App Control blocks here.
"""
import struct
import sys

CONTAINERS = {b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts"}


def boxes(f, start, end):
    pos = start
    while pos + 8 <= end:
        f.seek(pos)
        size, kind = struct.unpack(">I4s", f.read(8))
        hdr = 8
        if size == 1:
            size = struct.unpack(">Q", f.read(8))[0]; hdr = 16
        elif size == 0:
            size = end - pos
        yield kind, pos + hdr, pos + size
        pos += size


def full(f, s):
    f.seek(s); return f.read(1)[0]


def main(path):
    out = {"tracks": []}
    with open(path, "rb") as f:
        f.seek(0, 2); n = f.tell()
        moov = next((s, e) for k, s, e in boxes(f, 0, n) if k == b"moov")
        for k, s, e in boxes(f, *moov):
            if k == b"mvhd":
                v = full(f, s); f.seek(s + 4 + (16 if v else 8))
                ts, dur = struct.unpack(">IQ" if v else ">II", f.read(12 if v else 8))
                out["duration_s"] = round(dur / ts, 3)
            if k != b"trak":
                continue
            t = {}
            def walk(s0, e0):
                for kk, ss, ee in boxes(f, s0, e0):
                    if kk in CONTAINERS: walk(ss, ee)
                    elif kk == b"tkhd":
                        f.seek(ee - 8); w, h = struct.unpack(">II", f.read(8)); t["size"] = (w >> 16, h >> 16)
                    elif kk == b"mdhd":
                        v = full(f, ss); f.seek(ss + 4 + (16 if v else 8))
                        ts, dur = struct.unpack(">IQ" if v else ">II", f.read(12 if v else 8))
                        t["timescale"], t["duration_s"] = ts, round(dur / ts, 3)
                    elif kk == b"hdlr":
                        f.seek(ss + 8); t.setdefault("type", f.read(4).decode())
                    elif kk == b"stsd":
                        f.seek(ss + 12); t["codec"] = f.read(4).decode(errors="ignore")
                        if t.get("type") == "soun":
                            f.seek(ss + 32); ch, _, _, _, rate = struct.unpack(">HHHHI", f.read(12))
                            t["channels"], t["rate"] = ch, rate >> 16
                    elif kk == b"stts":
                        f.seek(ss + 4); cnt = struct.unpack(">I", f.read(4))[0]
                        frames = sum(struct.unpack(">II", f.read(8))[0] for _ in range(cnt))
                        t["samples"] = frames
                    elif kk == b"stsz":
                        f.seek(ss + 4); sz, cnt = struct.unpack(">II", f.read(8))
                        total = sz * cnt if sz else sum(struct.unpack(">%dI" % cnt, f.read(4 * cnt)))
                        t["bytes"] = total
            walk(s, e)
            if t.get("type") == "vide" and t.get("duration_s"):
                t["fps"] = round(t["samples"] / t["duration_s"], 3)
            if t.get("duration_s"):
                t["kbps"] = round(t["bytes"] * 8 / t["duration_s"] / 1000)
            t.pop("size") if t.get("type") == "soun" else None
            out["tracks"].append(t)
    out["file_mb"] = round(n / 1e6, 1)
    print(out)


if __name__ == "__main__":
    main(sys.argv[1])

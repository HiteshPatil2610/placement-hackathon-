"""Synthesize the UI sound effects for the CampusHire video.

Writes 48 kHz, 16-bit stereo WAVs into the asset folder's sfx/ directory.
Every file is generated from scratch (no samples), so there are no licences
to track. Each file is pre-levelled to the peak listed in PEAKS_DBFS, so the
edit can place them at 0 dB clip gain.

    python video/tools/make-sfx.py [out_dir]
"""

import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48_000
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(r"E:\Adobe creation save\campusvid-assets\sfx")
RNG = np.random.default_rng(7)  # fixed seed: same files on every run

PEAKS_DBFS = {
    "click": -24.0,
    "whoosh": -26.0,
    "swell": -30.0,
    "success": -24.0,
    "tick": -30.0,
    # Music stings: no narration under them, so they sit louder.
    "intro_sting": -5.0,   # about -19.4 LUFS, under the -14 LUFS narration
    "outro_sting": -6.0,   # about -21.3 LUFS
}

# D major add9 voicing, warm and open.
CHORD_HZ = [73.42, 146.83, 220.00, 293.66, 369.99, 659.26]
SPARKLE_HZ = [1174.66, 1479.98, 1760.00, 2349.32]  # D6 F#6 A6 D7


def t_axis(seconds):
    return np.arange(int(seconds * SR)) / SR


def edge_fades(x, fade_in_ms=1.0, fade_out_ms=5.0):
    n_in, n_out = int(SR * fade_in_ms / 1000), int(SR * fade_out_ms / 1000)
    x = x.copy()
    if n_in:
        x[:n_in] *= np.linspace(0, 1, n_in)[:, None]
    if n_out:
        x[-n_out:] *= np.linspace(1, 0, n_out)[:, None]
    return x


def band(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def sweep_lowpass(x, cutoff_hz):
    """One-pole low-pass whose cutoff follows cutoff_hz sample by sample."""
    a = 1 - np.exp(-2 * np.pi * cutoff_hz / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, (s, k) in enumerate(zip(x, a)):
        acc += k * (s - acc)
        y[i] = acc
    return y


def click():
    t = t_axis(0.08)
    tap = np.sin(2 * np.pi * 2200 * t) * np.exp(-t / 0.006)
    body = 0.6 * np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.012)
    noise = RNG.standard_normal(t.size) * np.exp(-t / 0.0015)
    mono = tap + body + 0.5 * band(noise, 1500, 9000)
    return np.stack([mono, mono], axis=1)


def whoosh():
    """Airy filtered-noise pass that moves right to left, like the carousel."""
    t = t_axis(0.6)
    peak = 0.3
    env = np.where(t < peak, (t / peak) ** 2, np.exp(-(t - peak) / 0.09))
    cutoff = 300 + 2700 * np.sin(np.pi * np.clip(t / 0.6, 0, 1)) ** 2
    mono = sweep_lowpass(RNG.standard_normal(t.size), cutoff)
    mono = sosfilt(butter(2, 120, btype="high", fs=SR, output="sos"), mono) * env
    pan = np.linspace(0.85, 0.15, t.size)  # 1 = right, 0 = left
    left, right = mono * np.sqrt(1 - pan), mono * np.sqrt(pan)
    return np.stack([left, right], axis=1)


def swell():
    """Soft rise for punch-ins: filtered noise plus a low tone."""
    t = t_axis(0.5)
    env = np.where(t < 0.38, (t / 0.38) ** 1.5, np.exp(-(t - 0.38) / 0.04))
    cutoff = 400 + 2200 * (t / 0.5)
    air = sweep_lowpass(RNG.standard_normal(t.size), cutoff)
    tone = 0.25 * np.sin(2 * np.pi * (110 + 80 * t / 0.5) * t)
    mono = (air + tone) * env
    return np.stack([mono, mono], axis=1)


def bell(freq, t):
    partials = [(1, 1.0), (2, 0.35), (3, 0.12), (4.2, 0.05)]
    return sum(a * np.sin(2 * np.pi * freq * m * t) * np.exp(-t * (3 + m)) for m, a in partials)


def success():
    """Two-note rising chime (C6 then G6)."""
    t = t_axis(0.9)
    first = bell(1046.5, t)
    second = np.zeros_like(t)
    off = int(0.09 * SR)
    second[off:] = bell(1568.0, t[: t.size - off])
    mono = first * 0.8 + second
    return np.stack([mono, mono], axis=1)


def tick():
    t = t_axis(0.04)
    mono = np.sin(2 * np.pi * 4000 * t) * np.exp(-t / 0.004)
    return np.stack([mono, mono], axis=1)


def pad(t, freqs, attack, decay_from, decay_tau):
    """Soft chord: each note is a slightly detuned pair with two harmonics."""
    out = np.zeros_like(t)
    for f in freqs:
        for detune in (-0.0025, 0.0025):
            ff = f * (1 + detune)
            out += np.sin(2 * np.pi * ff * t) + 0.3 * np.sin(2 * np.pi * 2 * ff * t) + 0.1 * np.sin(2 * np.pi * 3 * ff * t)
    env = np.clip(t / attack, 0, 1) ** 2
    env *= np.where(t < decay_from, 1.0, np.exp(-(t - decay_from) / decay_tau))
    return out * env / len(freqs)


def sting(length, hit_at, tail_tau, fade_out):
    """Logo sting: riser into a chord hit with a low boom and sparkles.

    hit_at is when the logo lands; everything is silent by `length`.
    """
    t = t_axis(length)
    # Riser: noise sweeping up into the hit.
    rise_env = np.clip(t / hit_at, 0, 1) ** 3 * (t < hit_at + 0.02)
    riser = sweep_lowpass(RNG.standard_normal(t.size), 300 + 5000 * np.clip(t / hit_at, 0, 1) ** 2) * rise_env
    # Pad swells in under the riser and blooms after the hit.
    body = pad(t, CHORD_HZ, attack=hit_at, decay_from=hit_at + 0.15, decay_tau=tail_tau)
    # Hit: soft sub boom plus bell chord at the landing frame.
    th = np.clip(t - hit_at, 0, None)
    on = t >= hit_at
    boom = np.sin(2 * np.pi * (48 + 30 * np.exp(-th / 0.05)) * th) * np.exp(-th / 0.35) * on
    bells = sum(bell(f, th) for f in (587.33, 880.00, 1174.66)) * on * 0.5
    # Sparkles: a quick upward arpeggio after the hit.
    sparkle = np.zeros_like(t)
    for i, f in enumerate(SPARKLE_HZ):
        start = hit_at + 0.06 + i * 0.07
        ts = np.clip(t - start, 0, None)
        sparkle += np.sin(2 * np.pi * f * ts) * np.exp(-ts / 0.25) * (t >= start) * (0.5 - 0.08 * i)
    mono = 0.35 * riser + 1.0 * body + 0.9 * boom + 0.6 * bells + 0.35 * sparkle
    # Fade to silence at the end so nothing runs into what follows.
    fade_start = length - fade_out
    mono *= np.where(t < fade_start, 1.0, np.cos(0.5 * np.pi * (t - fade_start) / fade_out) ** 2)
    # Light stereo width: sparkles alternate sides, a tiny delay on the right.
    delay = int(0.012 * SR)
    right = np.concatenate([np.zeros(delay), mono[:-delay]])
    left = mono + 0.15 * sparkle
    right = right + 0.15 * np.roll(sparkle, int(0.03 * SR))
    return np.stack([left, right], axis=1)


def intro_sting():
    # GFX_S00_Open: mark lands at 0.7 s; narration starts at 2.0 s.
    return sting(length=2.0, hit_at=0.70, tail_tau=0.5, fade_out=0.55)


def outro_sting():
    # GFX_S16_EndCard: same build as the open, tagline at 0.85 s; video fades over its last 10 frames.
    return sting(length=3.0, hit_at=0.70, tail_tau=0.9, fade_out=0.8)


def level(x, peak_dbfs):
    return x * (10 ** (peak_dbfs / 20) / np.max(np.abs(x)))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, make in [("click", click), ("whoosh", whoosh), ("swell", swell), ("success", success), ("tick", tick),
                       ("intro_sting", intro_sting), ("outro_sting", outro_sting)]:
        x = level(edge_fades(make()), PEAKS_DBFS[name])
        path = OUT / f"{name}.wav"
        wavfile.write(path, SR, np.round(x * 32767).astype(np.int16))
        peak = 20 * np.log10(np.max(np.abs(x)))
        print(f"{path.name:12} {x.shape[0] / SR:5.3f} s  peak {peak:6.1f} dBFS")


if __name__ == "__main__":
    main()

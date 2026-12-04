"""Integrated loudness (ITU-R BS.1770-4 / EBU R128, gated) and true peak of a WAV.

    python video/tools/loudness.py <file.wav> [--target -14]

numpy/scipy only (FFmpeg/ffprobe are blocked by Smart App Control here).
True peak: 4x oversampled (polyphase), as BS.1770 Annex 2.
"""
import argparse
import numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter, resample_poly


def k_weight(x, fs):
    # BS.1770 pre-filter (high shelf) and RLB high-pass, coefficients for any fs.
    import math
    f0, G, Q = 1681.974450955533, 3.999843853973347, 0.7071752369554196
    K = math.tan(math.pi * f0 / fs); Vh = 10 ** (G / 20); Vb = Vh ** 0.4996667741545416
    a0 = 1 + K / Q + K * K
    b1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]
    a1 = [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
    f0, Q = 38.13547087602444, 0.5003270373238773
    K = math.tan(math.pi * f0 / fs)
    a2 = [1, 2 * (K * K - 1) / (1 + K / Q + K * K), (1 - K / Q + K * K) / (1 + K / Q + K * K)]
    b2 = [1, -2, 1]
    return lfilter(b2, a2, lfilter(b1, a1, x, axis=0), axis=0)


def measure(path):
    fs, x = wavfile.read(path)
    scale = 32768.0 if x.dtype == np.int16 else (2.0 ** 31 if x.dtype == np.int32 else 1.0)
    x = x.astype(np.float64) / scale
    x = x.reshape(len(x), -1)
    y = k_weight(x, fs)
    blk, hop = int(0.4 * fs), int(0.1 * fs)
    n = 1 + (len(y) - blk) // hop
    ms = np.array([np.mean(y[i * hop:i * hop + blk] ** 2, axis=0) for i in range(n)])
    z = ms.sum(axis=1)                       # stereo L/R weights are 1.0
    lk = -0.691 + 10 * np.log10(np.maximum(z, 1e-20))
    g = z[lk > -70]
    rel = -0.691 + 10 * np.log10(g.mean()) - 10
    g2 = z[(lk > -70) & (lk > rel)]
    integrated = -0.691 + 10 * np.log10(g2.mean())
    tp = max(np.max(np.abs(resample_poly(x[:, c], 4, 1))) for c in range(x.shape[1]))
    return {"seconds": len(x) / fs, "rate": fs, "channels": x.shape[1],
            "integrated_lufs": round(integrated, 2), "true_peak_dbtp": round(20 * np.log10(tp), 2),
            "sample_peak_dbfs": round(20 * np.log10(np.max(np.abs(x))), 2)}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("wav"); ap.add_argument("--target", type=float, default=-14)
    a = ap.parse_args(); m = measure(a.wav)
    m["gain_to_target_db"] = round(a.target - m["integrated_lufs"], 2)
    m["true_peak_after_gain"] = round(m["true_peak_dbtp"] + m["gain_to_target_db"], 2)
    print(m)

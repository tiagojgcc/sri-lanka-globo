"""Soundtrack for the story videos, synthesised here (no licensed music): a soft pad, a light
plucked pattern while travelling, and small cues on arrival and when the print lands.
Usage: make(info, fps, path) where info is what __S.plan() returns."""
import math, wave
import numpy as np

SR = 44100
PENTA = [293.66, 369.99, 440.0, 493.88, 587.33, 739.99]      # D major pentatonic


def _env(n, a, r):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na) ** 2
    if nr: e[-nr:] *= np.linspace(1, 0, nr) ** 2
    return e


def _add(buf, t0, sig):
    i = int(t0 * SR)
    if i >= len(buf): return
    sig = sig[: len(buf) - i]; buf[i:i + len(sig)] += sig


def _pluck(f, dur=0.9, vol=0.16):
    t = np.arange(int(dur * SR)) / SR
    return vol * np.exp(-t * 5.5) * (np.sin(2 * math.pi * f * t) + 0.35 * np.sin(2 * math.pi * 2 * f * t) * np.exp(-t * 9) + 0.12 * np.sin(2 * math.pi * 4 * f * t) * np.exp(-t * 14))


def _noise(dur, lo, hi, vol, seed):
    n = int(dur * SR); rng = np.random.default_rng(seed)
    spec = np.fft.rfft(rng.standard_normal(n)); fr = np.fft.rfftfreq(n, 1 / SR)
    spec[(fr < lo) | (fr > hi)] = 0
    sig = np.fft.irfft(spec, n); return vol * sig / (np.abs(sig).max() + 1e-9)


def make(info, fps, path):
    total = info["total"] / fps; n = int(total * SR); t = np.arange(n) / SR
    L = np.zeros(n); Rr = np.zeros(n)
    FA, FB, FC, FPs = info["FA"] / fps, info["FB"] / fps, info["FC"] / fps, info["FPs"] / fps
    # pad: D add9, slow shimmer
    pad = np.zeros(n)
    for f, v in ((146.83, .05), (220.0, .04), (293.66, .035), (329.63, .022), (440.0, .018)):
        pad += v * np.sin(2 * math.pi * f * t + 0.6 * np.sin(2 * math.pi * 0.11 * t))
    pad *= _env(n, 1.0, 0.9) * (0.85 + 0.15 * np.sin(2 * math.pi * 0.2 * t))
    L += pad; Rr += pad
    # dive / flight: air
    air = _noise(FA + 0.4, 300, 2200, 0.05 if not info.get("fly") else 0.08, 1) * _env(int((FA + 0.4) * SR), FA * 0.5, 0.5)
    _add(L, 0, air); _add(Rr, 0, air[::-1])
    # travelling: light plucked pattern, 112 bpm eighths
    if info.get("moving"):
        step = 60 / 112 / 2; pat = [0, 2, 3, 2, 4, 2, 3, 1]; k = 0; tt = FA + 0.15
        while tt < FA + FB - 0.2:
            p = _pluck(PENTA[pat[k % len(pat)]] * (0.5 if k % 8 == 0 else 1), vol=0.13 if k % 2 else 0.17)
            _add(L, tt, p * (0.9 if k % 2 else 0.6)); _add(Rr, tt, p * (0.6 if k % 2 else 0.9)); tt += step; k += 1
    else:
        for j, tt in enumerate(np.arange(FA + 0.3, FA + FB - 0.3, 1.07)):
            p = _pluck(PENTA[[0, 3, 2, 4][j % 4]], 1.6, 0.13); _add(L, tt, p); _add(Rr, tt, p * 0.8)
    # arrival: two rising notes
    ta = FA + FB * (0.95 if info.get("moving") else 0.6)
    for j, f in enumerate((587.33, 880.0)):
        p = _pluck(f, 1.2, 0.2); _add(L, ta + j * 0.12, p); _add(Rr, ta + j * 0.12, p)
    # pull-back: soft air
    sw = _noise(FC + 0.3, 400, 3000, 0.045, 2) * _env(int((FC + 0.3) * SR), FC * 0.6, 0.3); _add(L, FA + FB, sw); _add(Rr, FA + FB, sw)
    if info.get("print"):   # print lands: paper swish + soft thud, then a low chord
        tp = FPs + 0.55
        sw = _noise(0.35, 1500, 7000, 0.07, 3) * _env(int(0.35 * SR), 0.2, 0.12); _add(L, tp - 0.32, sw); _add(Rr, tp - 0.32, sw)
        tn = np.arange(int(0.5 * SR)) / SR; thud = 0.32 * np.sin(2 * math.pi * (95 - 60 * tn) * tn) * np.exp(-tn * 13); _add(L, tp, thud); _add(Rr, tp, thud)
        for f in (293.66, 440.0, 739.99):
            p = _pluck(f, 2.2, 0.12); _add(L, tp + 0.05, p); _add(Rr, tp + 0.05, p)
    if info.get("takeoff"):   # last day: rising air as the plane leaves
        d2 = total - FPs; sw = _noise(d2, 250, 2600, 0.09, 5) * _env(int(d2 * SR), d2 * 0.7, 0.25); _add(L, FPs, sw); _add(Rr, FPs, sw[::-1])
    mix = np.stack([L, Rr], 1); mix *= _env(n, 0.05, 0.35)[:, None]
    mix = np.tanh(mix * 1.6) * 0.8
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())

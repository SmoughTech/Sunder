#!/bin/sh
# Makes game/video/title.webm from the frames and footfall list that tools/title-render.js wrote.  usage: tools/title-encode.sh <frames-dir>
set -e
DIR=$1; HERE=$(cd "$(dirname "$0")/.." && pwd)
python3 - "$DIR" <<'PY'
import sys, json, wave, numpy as np
d = sys.argv[1]; steps = json.load(open(d + '/steps.json')); sr = 44100; n = int(6.3 * sr); L = np.zeros(n); R = np.zeros(n); rng = np.random.default_rng(7)
def lowpass(x, f):
    a = 1 - np.exp(-2 * np.pi * f / sr); y = np.zeros_like(x); s = 0.0
    for i in range(len(x)): s += a * (x[i] - s); y[i] = s
    return y
def burst(dur, f, vol):
    m = int(dur * sr); return lowpass(rng.standard_normal(m), f) * np.exp(-np.linspace(0, 7, m)) * vol
for t, who, x in steps:
    s = burst(0.09, 230 if who else 330, 1.5 if who else 1.15)                       # the swordsman lands heavier
    if who: c = rng.standard_normal(int(0.035 * sr)); c = (c - lowpass(c, 2200)) * np.exp(-np.linspace(0, 6, len(c))) * 0.1; s[:len(c)] += c   # a clink of mail
    i = int(t * sr); m = min(len(s), n - i)
    if m <= 0: continue
    pan = max(-1.0, min(1.0, x)) * 0.6; near = 1 - 0.45 * abs(x)
    L[i:i + m] += s[:m] * near * (1 - pan) / 2 * 1.6; R[i:i + m] += s[:m] * near * (1 + pan) / 2 * 1.6
pk = max(np.abs(L).max(), np.abs(R).max(), 1e-6); k = min(1.0, 0.5 / pk)
w = wave.open(d + '/steps.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr)
w.writeframes((np.stack([L, R], 1) * k * 32767).astype('<i2').tobytes()); w.close(); print('footfalls', len(steps))
PY
mkdir -p "$HERE/game/video"
ffmpeg -hide_banner -loglevel error -y -framerate 60 -i "$DIR/f%04d.png" -i "$DIR/steps.wav" -c:v libvpx-vp9 -b:v 0 -crf 24 -pix_fmt yuv420p -color_range tv -row-mt 1 -g 60 -c:a libopus -b:a 96k -shortest "$HERE/game/video/title.webm"
ls -l "$HERE/game/video/title.webm"

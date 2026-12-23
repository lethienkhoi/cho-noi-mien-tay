"""Hai bản nhạc nền tự soạn (không lấy giai điệu bài nào), hoà âm bằng code. -> assets/audio/nhac/{1,2}.mp3 + playlist.json
1 "Chiều quê": chậm, sáo + đờn bầu + ghi-ta rải.  2 "Sông nước": dàn dây dâng lên, đờn tranh, sáo, trống nhẹ."""
import os, json, subprocess, numpy as np
SR = 32000; OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'assets/audio/nhac')); rng = np.random.default_rng(4)
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11, 'b': 10}
def hz(n): return 440 * 2 ** ((N[n[0]] + 12 * (int(n[-1]) + 1) - 69) / 12)
class T:
    def __init__(s, sec): s.n = int(sec * SR); s.x = np.zeros(s.n + SR * 6)
    def put(s, t, y): i = int(t * SR); y = y[:max(0, len(s.x) - i)]; s.x[i:i + len(y)] += y
def pluck(f, d, a=1., br=.55):
    n = int(min(d + 1.6, 3.2) * SR); t = np.arange(n) / SR; o = 0
    for h in range(1, 9):
        if f * h < SR * .45: o = o + np.sin(2 * np.pi * f * h * t * (1 + .0002 * h * h) + h) * br ** (h - 1) * np.exp(-t * (1.5 + .9 * h))
    return a * o * np.minimum(1, t / .003) * np.minimum(1, (n / SR - t) / .1)
def lead(f, d, a, kind, f0=None):
    n = int((d + .28) * SR); t = np.arange(n) / SR
    vib = np.clip((t - .28) / .35, 0, 1) * (.011 if kind == 'bau' else .006) * np.sin(2 * np.pi * 5.1 * t)
    gl = np.log2((f0 or f * .944) / f) * np.exp(-t / (.07 if kind == 'bau' else .025))
    ph = 2 * np.pi * np.cumsum(f * 2 ** gl * (1 + vib)) / SR
    env = np.minimum(1, t / (.02 if kind == 'bau' else .07)) * np.clip((d + .28 - t) / .28, 0, 1)
    if kind == 'bau': y = (np.sin(ph) + .22 * np.sin(2 * ph) + .06 * np.sin(3 * ph)) * np.exp(-t * .55)
    else:
        w = rng.standard_normal(n); w = np.convolve(w, np.ones(12) / 12, 'same')
        y = np.sin(ph) + .3 * np.sin(2 * ph) + .1 * np.sin(3 * ph) + .16 * w
    return a * y * env
def strings(fs, d, a):
    n = int((d + 1.2) * SR); t = np.arange(n) / SR; o = np.zeros(n)
    for f in fs:
        for det in (-.004, -.0015, .002, .0045):
            ph = 2 * np.pi * f * (1 + det) * t + rng.random() * 6 + .05 * np.sin(2 * np.pi * (4.6 + rng.random()) * t)
            for h in range(1, 8):
                if f * h < 6000: o += np.sin(h * ph) / h ** 1.55
    return a * o * np.minimum(1, t / .7) * np.clip((d + 1.2 - t) / 1.2, 0, 1) / len(fs)
def reverb(x, wet=.3):
    n = int(2.2 * SR); t = np.arange(n) / SR; ir = rng.standard_normal(n) * np.exp(-t * 2.7); ir = np.convolve(ir, np.ones(9) / 9, 'same'); ir /= np.sqrt((ir ** 2).sum())
    m = 1 << int(np.ceil(np.log2(len(x) + n))); y = np.fft.irfft(np.fft.rfft(x, m) * np.fft.rfft(ir, m), m)[:len(x)]
    return x * (1 - wet) + y * wet
def melody(tr, s, beat, t0, a, kind):
    t = t0; prev = None
    for tok in s.split():
        n, d = tok.split(':'); d = float(d) * beat
        if n != '-': tr.put(t, lead(hz(n), d * .96, a, kind, prev)); prev = hz(n)
        else: prev = None
        t += d
def save(tr, name, end):
    x = reverb(tr.x)[:int(end * SR)]; k = np.ones(len(x)); f = int(2.2 * SR); k[-f:] = np.linspace(1, 0, f) ** 1.5; x = x * k
    x = x / np.sqrt((x ** 2).mean()) * .1; x = np.tanh(x * 1.1) / 1.1
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '72k', f'{OUT}/{name}.mp3'], stdin=subprocess.PIPE)
    p.communicate((np.clip(x, -1, 1) * 32000).astype('<i2').tobytes()); print(name, round(end, 1), 's', os.path.getsize(f'{OUT}/{name}.mp3') // 1024, 'KB')
# 1 ---- 70 nhịp/phút, 20 ô 4/4
b = 60 / 70; CH = {'Dm': 'D3 A3 D4 F4 A4', 'C': 'C3 G3 C4 E4 G4', 'F': 'F2 C3 F3 A3 C4', 'G': 'G2 D3 G3 C4 D4', 'Am': 'A2 E3 A3 C4 E4', 'b': 'b2 F3 b3 D4 F4'}
seq = 'Dm Dm C Dm F C Am Dm Dm b C F G Am Dm Dm F C Am Dm'.split(); tr = T(len(seq) * 4 * b)
for i, c in enumerate(seq):
    ns = [hz(x) for x in CH[c].split()]
    for k, j in enumerate((0, 2, 3, 4, 1, 3, 4, 2)): tr.put((i * 4 + k * .5) * b + rng.random() * .012, pluck(ns[j], .5 * b, .2 if k else .28))
    tr.put(i * 4 * b, strings(ns[1:4], 4 * b, .05))
melody(tr, 'A4:1.5 C5:.5 D5:2 C5:1 A4:.5 G4:.5 A4:2 F4:1.5 G4:.5 A4:1 C5:1 G4:1 F4:.5 D4:.5 D4:2 A4:1 C5:1 D5:1 F5:1 G5:1.5 F5:.5 D5:2 C5:1 D5:.5 C5:.5 A4:1 G4:1 F4:.5 G4:.5 D4:3', b, 8 * b, .3, 'sao')
melody(tr, 'D4:2 F4:1 G4:1 A4:3 G4:1 F4:1 G4:.5 F4:.5 D4:2 C4:1 D4:1 F4:2', b, 40 * b, .3, 'bau')
melody(tr, 'G4:1.5 A4:.5 C5:2 A4:1 G4:1 F4:1 G4:1 A4:4 D5:2 C5:1 A4:1 G4:1 A4:.5 G4:.5 F4:2 G4:1 F4:1 E4:2 D4:4', b, 48 * b, .3, 'sao')
save(tr, '1', len(seq) * 4 * b + 1)
# 2 ---- 96 nhịp/phút
b = 60 / 96; CH = {'C': 'C3 G3 C4 E4', 'G': 'G2 D3 G3 B3', 'Am': 'A2 E3 A3 C4', 'F': 'F2 C3 F3 A3', 'Em': 'E2 B2 E3 G3', 'Dm': 'D2 A2 D3 F3'}
seq = 'C G Am F C G F G Am Em F C Dm Am F G C G Am Em F C F G C C'.split(); tr = T(len(seq) * 4 * b)
for i, c in enumerate(seq):
    ns = [hz(x) for x in CH[c].split()]; dyn = .06 + .06 * np.sin(np.pi * min(1, i / 20)) ** 1
    tr.put(i * 4 * b, strings(ns, 4 * b, dyn * 1.5)); tr.put(i * 4 * b, strings([n * 2 for n in ns[1:]], 4 * b, dyn * (i >= 8)))
    pent = [hz(x) for x in ('G4 C5 D5 E5 G5 A5 C6' if c != 'G' else 'G4 A4 D5 E5 G5 A5 D6').split()]
    if i >= 2:
        for k in range(8): tr.put((i * 4 + k * .5) * b, pluck(pent[(k * 2 + i) % 7 if k % 3 else k % 5], .4 * b, .1, .62))
    if i % 4 == 3:
        for k in range(12): tr.put((i * 4 + 3) * b + k * .045, pluck(pent[k % 7] * (2 if k > 6 else 1), .2, .09, .6))
    if i >= 8:
        for q, a in ((0, .5), (2, .3), (3.5, .2)):
            t = np.arange(int(.5 * SR)) / SR; tr.put((i * 4 + q) * b, a * np.sin(2 * np.pi * (62 * t - 3 * np.exp(-t * 20))) * np.exp(-t * 7))
melody(tr, 'E5:1.5 G5:.5 A5:2 G5:1 E5:1 D5:2 E5:1 D5:.5 C5:.5 A4:2 C5:4 E5:1.5 D5:.5 C5:1 E5:1 G5:3 E5:1 A5:2 G5:2 D5:4', b, 0, .001, 'sao')
melody(tr, 'E5:1.5 G5:.5 A5:2 G5:1 E5:1 D5:2 E5:1 D5:.5 C5:.5 A4:2 C5:4 E5:1.5 D5:.5 C5:1 E5:1 G5:3 E5:1 A5:2 G5:2 D5:4', b, 8 * b, .24, 'sao')
melody(tr, 'A4:1 C5:1 D5:1 E5:1 G5:3 E5:1 D5:1.5 E5:.5 C5:2 G4:4 A4:1 D5:1 E5:2 G5:2 A5:2 C6:3 A5:1 G5:2 D5:2 E5:1.5 G5:.5 A5:2 G5:1 E5:1 D5:2 C5:1 E5:1 A4:2 G4:4 A4:2 C5:2 E5:2 D5:2 F5:2 A5:2 G5:4 C5:6', b, 40 * b, .26, 'sao')
save(tr, '2', len(seq) * 4 * b + 1)
json.dump({'_note': 'Nhạc nền phát lần lượt rồi lặp lại từ đầu. Muốn đổi bài: chép file mp3/m4a mà bạn có quyền dùng vào thư mục này rồi sửa tên trong tracks.', 'tracks': ['1.mp3', '2.mp3']}, open(OUT + '/playlist.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

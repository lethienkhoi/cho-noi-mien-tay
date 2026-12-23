"""Cảnh nền mới 2026-12-23 (trời/nước vẽ bằng canvas, bờ sông là 2 dải ảnh nối vòng trôi theo ghe).
python3 dev/tools/scenery.py  -> ghi thêm sprite vào assets/sprites + manifest. Hàm vẽ nhân vật/ghe giữ nguyên từ art.py."""
import os, json, math, random, asyncio, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import art, export_sprites as X
from art import P, L, C, E, G, lg, sh, tube, person, stall, OUT, rambutan, VCOLS, VK
R = random.Random(11)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUTD = os.path.join(ROOT, 'assets/sprites')
art.DEFS['b05'] = '<filter id="b05" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation=".7"/></filter>'
SW = 1.6

def frond(a, ln, droop, col):
    """tàu dừa: sống lá cong + răng lược lá rủ"""
    a = math.radians(a); x2, y2 = math.cos(a) * ln, math.sin(a) * ln + droop
    cx, cy = math.cos(a) * ln * .55, math.sin(a) * ln * .55 - ln * .22
    q = lambda t: ((1-t)**2*0 + 2*(1-t)*t*cx + t*t*x2, 2*(1-t)*t*cy + t*t*y2)
    up, dn = [], []
    n = 7
    for i in range(1, n + 1):
        x, y = q(i / n); w = ln * .27 * math.sin(math.pi * (i / n) ** .7) + 1
        x0, y0 = q((i - .5) / n)
        dn += [(x - (x2 * .04), y + w), (x0 + (x - x0) * .9, y0 + w * .35)]
        up.append((x0, y0 - w * .18))
    d = 'M0,0 ' + ' '.join(f'L{x:.1f},{y:.1f}' for x, y in up) + f' L{x2:.1f},{y2:.1f} ' + ' '.join(f'L{x:.1f},{y:.1f}' for x, y in reversed(dn)) + ' Z'
    return P(d, col, SW) + L(f'M0,0 Q{cx:.1f},{cy:.1f} {x2:.1f},{y2:.1f}', 1.1, sh(col, 1.35) if col[0] == '#' else '#bfe08a', .8)
def palm(h, lean, g='#2f9155'):
    o = P(f'M-4,0 Q{lean*.2-3:.0f},{-h*.5:.0f} {lean-2.4:.0f},{-h} L{lean+2.4:.0f},{-h} Q{lean*.2+4:.0f},{-h*.5:.0f} 5,0 Z', lg('#a77b4f'), SW)
    for i in range(1, 8):
        t = i / 8; x = 2*(1-t)*t*lean*.2 + t*t*lean; o += L(f'M{x-3.2+t:.1f},{-h*t:.1f} q3,1.6 {6-t*1.6:.1f},0', 1, '#7a5636')
    f = ''
    for a, ln, dr, m in ((-158, 40, 22, .8), (-22, 40, 22, .8), (-125, 38, 8, .9), (-55, 38, 8, .9), (178, 38, 26, 1), (2, 38, 26, 1), (-104, 32, 2, 1.12), (-74, 32, 2, 1.06)):
        f += frond(a, ln, dr, sh(g, m))
    f += C(-4, 3, 4.4, '#7fae3f', SW) + C(4, 4, 4.4, '#6f9f38', SW) + C(0, 7, 4.2, '#8dbb4a', SW)
    return o + G(f, lean, -h)
def nipa(s=1, g='#3a9b57'):
    o = ''
    for a, ln in ((-150, 34), (-30, 34), (-128, 44), (-52, 44), (-106, 50), (-74, 50), (-90, 54)):
        r = math.radians(a); x, y = math.cos(r) * ln, math.sin(r) * ln; nx, ny = -math.sin(r) * 4.6, math.cos(r) * 4.6
        o += P(f'M0,2 Q{x*.45+nx:.1f},{y*.5+ny:.1f} {x:.1f},{y:.1f} Q{x*.45-nx:.1f},{y*.5-ny:.1f} 0,2 Z', sh(g, .82 + (abs(a + 90) / 190)), 1.4)
        o += L(f'M0,0 L{x*.86:.1f},{y*.86:.1f}', .8, '#c9e59a', .7)
    return G(o, 0, 0, s)
def bush(w, h, g):
    o = ''
    for i in range(6): 
        x = -w + i * w * .4; r = h * R.uniform(.42, .62); o += C(x, -r * .8, r, g, 0) + E(x - r * .25, -r * 1.15, r * .5, r * .3, sh(g, 1.22), 0)
    return o
def plank(x, y, w, h, c):
    o = P(f'M{x},{y} h{w} v{h} h{-w} Z', lg(c), SW)
    return o + ''.join(L(f'M{x+1},{y+j} h{w-2}', .8, sh(c, .72), .8) for j in range(6, int(h), 6))
def house(w, h, wall, roof, sign=None, awn=None, porch=True):
    """nhà sàn: cọc xuống nước, vách ván, mái tôn, hàng hiên, đèn"""
    fl = -16; o = ''
    for i in range(5): x = -w / 2 - 4 + i * (w + 20) / 4; o += P(f'M{x-1.8:.1f},{fl} h3.6 V6 h-3.6 Z', '#7b5a3e', 1.3)
    o += L(f'M{-w/2-4},-2 L{w/2+14},-10', 1.6, '#7b5a3e')
    o += plank(-w / 2, fl - h, w, h, wall)
    o += P(f'M{-w/2-9},{fl-h+3} L{-w*.36:.0f},{fl-h-22} L{w*.36:.0f},{fl-h-22} L{w/2+9},{fl-h+3} Z', lg(roof), SW)
    n = int(w / 8)
    for i in range(1, n): t = i / n; o += L(f'M{-w*.36+t*w*.72:.1f},{fl-h-21} L{-w/2-9+t*(w+18):.1f},{fl-h+2}', .9, sh(roof, .7), .8)
    o += L(f'M{-w*.34:.0f},{fl-h-19.6} L{w*.34:.0f},{fl-h-19.6}', 1.6, sh(roof, 1.4), .7)
    dx = -w * .3
    o += P(f'M{dx:.1f},{fl} v-{h*.72:.1f} h13 v{h*.72:.1f} Z', '#5d3f2c', SW) + P(f'M{dx+14:.1f},{fl} v-{h*.72:.1f} l5,2 v{h*.72-1:.1f} Z', '#8a6142', 1.2)
    wx = w * .1
    o += P(f'M{wx:.1f},{fl-h*.72:.1f} h{w*.28:.1f} v{h*.38:.1f} h{-w*.28:.1f} Z', '#ffe9a6', SW) + L(f'M{wx+w*.14:.1f},{fl-h*.72:.1f} v{h*.38:.1f} M{wx:.1f},{fl-h*.53:.1f} h{w*.28:.1f}', 1.2)
    if awn:
        aw = w * .34; ax = wx - w * .03; k = 5
        for i in range(k): o += P(f'M{ax+i*aw/k:.1f},{fl-h*.78:.1f} h{aw/k:.1f} v7 q{-aw/k/2:.1f},4 {-aw/k:.1f},0 Z', awn if i % 2 == 0 else '#fff7e3', 1.1)
    if porch:
        o += P(f'M{-w/2-10},{fl-3} h{w+30} v5 h{-w-30} Z', '#b98a58', SW)
        o += ''.join(L(f'M{x},{fl-3} v-11', 1.5, '#7b5a3e') for x in (w / 2 + 6, w / 2 + 12, w / 2 + 18)) + L(f'M{w/2+3},{fl-14} h17', 1.8, '#7b5a3e')
        o += C(-w / 2 - 4, fl - 7, 4.4, '#46a85f', 1.2) + P(f'M{-w/2-8},{fl-6} h8 l-1.4,4 h-5 Z', '#c8602f', 1.1)
    if sign:
        o += P(f'M{-len(sign)*3.6:.1f},{fl-h-14} h{len(sign)*7.2:.1f} v12 h{-len(sign)*7.2:.1f} Z', '#fff7e3', SW)
        o += f'<text x="{-len(sign)*3.05:.1f}" y="{fl-h-4.6}" font-size="10.5" fill="#c2331c">{sign}</text>'
    o += L(f'M{-w/2-6},{fl-h+4} v5', 1) + E(-w / 2 - 6, fl - h + 13, 4, 5, '#e8402a', 1.2) + L(f'M{-w/2-6},{fl-h+18} v4', 1, '#ffd23f')
    return o
def laundry(w):
    o = L(f'M0,-44 Q{w/2},-37 {w},-44', 1.1) + L(f'M0,-46 V2 M{w},-46 V2', 2.4, '#7b5a3e')
    for i, c in enumerate(('#7b4fb8', '#f08db0', '#fff7e3', '#3aa7c9')):
        x = 6 + i * (w - 12) / 3.4; o += P(f'M{x-6:.1f},-40 l3,-1 h6 l3,1 l-1.6,4 l-1.4,-.6 v11 h-6 v-11 l-1.4,.6 Z', c, 1.1)
    return o
def monkey_bridge(w):
    o = ''.join(L(f'M{x-7},4 L{x+5},-34 M{x+7},4 L{x-5},-34', 2.2, '#8a6742') for x in (w * .25, w * .5, w * .75))
    return L(f'M0,-16 Q{w/2},-26 {w},-16', 4.6, OUT) + L(f'M0,-16 Q{w/2},-26 {w},-16', 2.6, '#c99a55') + o + L(f'M0,-34 Q{w/2},-42 {w},-34', 2, '#8a6742')
def sampan(c): return P('M-34,-7 Q0,4 34,-7 Q28,5 18,6 L-18,6 Q-28,5 -34,-7 Z', lg(c), SW) + L('M-26,-1 Q0,5 26,-1', 1, sh(c, 1.4), .8)

def wrap(items, W):
    o = ''
    for x, y, s, inner, r in items:
        for dx in (0, -W, W):
            if -r <= x + dx <= W + r: o += G(inner, x + dx, y, s)
    return o
def near_bank(W=1040, H=190):
    pts = [(x, -26 - 8 * math.sin(2 * math.pi * x / W * 3) - 5 * math.sin(2 * math.pi * x / W * 7 + 1)) for x in range(0, W + 1, 20)]
    land = 'M0,2 ' + ' '.join(f'L{x},{y:.1f}' for x, y in pts) + f' L{W},2 Z'
    back = [(x, -20, 1, bush(40, 52, ('#4fa86a', '#3f9a62', '#5cb374')[i % 3]), 70) for i, x in enumerate(range(20, W, 66))]
    pal = [(x, -16, s, palm(h, l), 70) for x, h, l, s in ((60, 92, 14, 1), (96, 74, -12, .9), (262, 104, -16, 1), (392, 82, 16, .95), (424, 112, -10, 1), (590, 90, 14, 1), (735, 108, 12, 1), (770, 80, -16, .9), (905, 96, -12, 1), (985, 78, 12, .9))]
    hs = [(168, 0, 1, house(74, 40, '#e8b06a', '#c8452c', awn='#c8452c'), 90), (330, 0, 1, house(64, 36, '#79b8c9', '#7d8a96', 'CÀ PHÊ', '#2c6e91'), 90),
          (520, 0, 1, house(84, 42, '#f0cf7a', '#3e8e5a', awn='#3e8e5a'), 90), (672, 0, 1, house(62, 36, '#e79aa8', '#6b4e9b'), 90), (842, 0, 1, house(82, 42, '#a8c97a', '#d9793c', 'TẠP HÓA', '#e4572e'), 90)]
    ex = [(396, 0, 1, laundry(54), 60), (930, 0, 1, monkey_bridge(92), 100), (236, 3, 1, sampan('#c8452c'), 50), (744, 3, 1, sampan('#3aa7c9'), 50), (590, 3, .9, sampan('#e0a126'), 50)]
    grass = P('M0,2 ' + ' '.join(f'L{x},{-11 - 3.5*abs(math.sin(math.pi*x/W*26)) - 2*math.sin(2*math.pi*x/W*4):.1f}' for x in range(0, W + 1, 5)) + f' L{W},2 Z', lg('#7cc46a', 1.12, .8, True), 0)
    np_ = [(x, 5, s, nipa(1), 60) for x, s in ((20, .8), (98, .72), (262, .66), (286, .8), (455, .8), (612, .74), (762, .7), (782, .84), (912, .7), (1020, .78))]
    return (f'<g filter="url(#b05)">' + wrap(back, W) + '</g>' + P(land, lg('#62b26f', 1.1, .85, True), 0) + wrap(pal, W) + grass + wrap(hs, W) + wrap(ex, W) + wrap(np_, W)), (0, -H, W, H + 12)
def far_bank(W=900, H=130):
    o = ''
    for k, (amp, base, col) in enumerate((( 9, -34, '#a9d3c4'), (7, -20, '#86c0a6'))):
        d = f'M0,3 ' + ' '.join(f'L{x},{base - amp*math.sin(2*math.pi*x/W*(2+k)+k) - 4*abs(math.sin(2*math.pi*x/W*(17+k*6))):.1f}' for x in range(0, W + 1, 6)) + f' L{W},3 Z'
        if k == 1:                                       # cầu dây văng ở xa
            c = '#8fb9bd'; b = L('M110,-30 L560,-30', 4, c)
            for tx in (240, 430):
                b += P(f'M{tx-5},0 L{tx-1.5},-104 h3 L{tx+5},0 Z', c, 0)
                b += ''.join(L(f'M{tx},{-100+i*7} L{tx+s*(18+i*13)},-30', .9, c, .9) for i in range(6) for s in (-1, 1))
            b += ''.join(P(f'M{x},-30 h4 V0 h-4 Z', c, 0) for x in range(130, 560, 46))
            o += b
        o += P(d, col, 0)
    for x in (30, 70, 640, 690, 760, 845): o += G(palm(58, (-1) ** x * 8, '#8cc2a4').replace(OUT, '#79ab93').replace('url(#lga77b4f)', '#93a68c'), x, -14, .62)
    return o, (0, -H, W, H + 4)

def hyacinth(n=9, w=74):
    o = ''
    for i in range(n):
        x = -w + i * 2 * w / (n - 1); y = R.uniform(-3, 7); g = R.choice(['#2f9c5a', '#46b36c', '#3a9e5e'])
        o += E(x, y, 19, 9, lg(g), 2.6, R.uniform(-18, 18)) + L(f'M{x-9:.0f},{y:.0f} q9,-4 18,0', 1.3, '#a7e08f', .8)
    for x, h in ((-38, 30), (6, 40), (44, 27)):
        o += L(f'M{x},0 q3,{-h/2} 1,{-h}', 3, '#2f7d48')
        for j in range(7): a = j * .9; o += P(f'M0,0 q-5,-5 0,-11 q5,6 0,11 Z', '#b48ae3' if j % 2 else '#9a6fd6', 1.4).replace('<path', f'<path transform="translate({x+1+math.cos(a)*4:.1f},{-h+4-j*2.2:.1f}) rotate({(j%3-1)*42})"', 1)
        o += C(x + 1, -h - 6, 2.4, '#ffd84a', 0)
    return o
def leaf(x, y, rot, s=1, c='#2f9c5a'): return G(P('M0,0 Q18,-20 52,-8 Q34,16 0,0 Z', lg(c), 2.4) + L('M4,-1 Q24,-8 46,-7', 1.4, '#a7e08f', .8), x, y, s, rot)
def branch():
    o = tube([(96, -20), (52, 20), (6, 34)], '#7b5636', 4)
    o += ''.join(leaf(x, y, r, s, c) for x, y, r, s, c in ((70, 4, 200, 1, '#2f9c5a'), (62, 14, 120, .9, '#46b36c'), (40, 26, 215, .95, '#3a9e5e'), (30, 30, 110, .85, '#2f9c5a'), (8, 34, 190, .9, '#46b36c'), (84, -8, 95, 1, '#3a9e5e')))
    return o + G(rambutan(), 48, 62, 1.15) + G(rambutan(), 66, 54, 1.05) + G(rambutan(), 58, 78, 1.1)
def egret():
    return P('M-15,2 Q-4,-6 9,-1 L17,-3 L10,2 Q-2,8 -15,2 Z', '#ffffff', 1.5) + L('M17,-3 l6,.6', 1.8, '#f0a92e')
def wing(up): return P('M-3,0 Q-14,-18 -30,-17 Q-16,-9 5,1 Z' if up else 'M-3,0 Q-14,12 -26,14 Q-14,4 5,-1 Z', '#ffffff', 1.5)

def duck(big=True):
    c = '#ffffff' if big else '#ffd84a'
    o = E(0, 3, 21, 4, '#0d5a66', 0).replace('fill="#0d5a66"', 'fill="#0d5a66" opacity=".28"')
    o += P('M-20,-8 Q-14,2 0,2 Q14,2 14,-8 Q8,-14 0,-11 Q-10,-8 -20,-13 Z', lg(c, 1.1, .84, True), 2.4) + P('M-9,-7 Q0,-11 7,-6 Q0,1 -9,-7 Z', sh(c, .88), 1.6)
    o += P('M9,-9 Q8,-20 14,-21 L18,-10 Z', c, 0) + C(14, -21, 7.4, c, 2.4) + P('M20,-22 Q28,-21 28,-18.6 Q23,-17 19.6,-18.6 Z', '#f58a2e', 1.8) + C(16.4, -22.6, 1.5, '#1b1718', 0) + E(12, -17.6, 2.4, 1.4, '#f7a8a0', 0)
    return o + (P('M12,-28 q2,-6 5,-4 q-2,2 -1,5 Z', c, 1.6) if big else '')
def lotus():
    o = ''.join(E(x, y, rx, 6.5, lg(g), 2.4, r) for x, y, rx, g, r in ((-24, 2, 20, '#2f9c5a', -5), (22, 4, 23, '#3a9e5e', 4), (0, 8, 18, '#46b36c', 0)))
    o += ''.join(L(f'M{x-9},{y} q9,-3.4 18,0', 1.2, '#a7e08f', .8) for x, y in ((-24, 2), (22, 4), (0, 8)))
    def fl(x, y, k):
        q = ''
        for a, c in ((-62, '#f48fb1'), (62, '#f48fb1'), (-34, '#f8a9c4'), (34, '#f8a9c4'), (0, '#fcc6d8')): q += G(P('M0,0 Q-8,-11 0,-24 Q8,-11 0,0 Z', lg(c, 1.12, .9, True), 2), 0, 0, 1, a)
        return L(f'M{x},{y} q-2,12 0,20', 3, '#2f7d48') + G(q + E(0, -2, 5, 2.6, '#ffd84a', 1.4), x, y, k)
    return o + fl(6, -16, 1) + fl(-21, -8, .72)
NEW = {}
def main():
    X.SPR.clear()
    a, bx = near_bank(); X.add('bank_near', a, box=bx)
    a, bx = far_bank(); X.add('bank_far', a, box=bx)
    X.add('fg_hyacinth', hyacinth(), {}); X.add('fg_branch', branch(), {})
    X.add('duck', duck(), {}); X.add('duckling', G(duck(False), 0, 0, .62), {}); X.add('fg_lotus', lotus(), {})
    X.add('egret_up', wing(True) + egret() + wing(True).replace('#ffffff', '#e8eef0'), {}); X.add('egret_dn', egret() + wing(False), {})
    FAR = [('trai-cay', 'girl', 'happy'), ('ca-phe', 'dude', 'laugh'), ('bun-rieu', 'oldman', 'grin'), ('rau', 'granny', 'happy')]
    for i, (k, v, ex) in enumerate(FAR): X.add(f'far_{i}', G(stall(k, VCOLS[i], VCOLS[(i + 3) % 7], person(v, ex)), 0, 0, .22, filt='b05'), {'water': [0, 2.6]})
    for i, (k, v, ex) in enumerate([('hu-tieu', 'cool', 'laugh'), ('banh', 'girl', 'happy')]): X.add(f'mid_{i}', G(stall(k, VCOLS[i + 4], VCOLS[i + 1], person(v, ex)), 0, 0, .3), {'water': [0, 3.6]})
    man = json.load(open(OUTD + '/manifest.json', encoding='utf-8'))
    for n in X.SPR: X.SPR[n]['svg'] = X.outline_text(X.SPR[n]['svg'])
    boxes = asyncio.run(X.measure([n for n in X.SPR if X.SPR[n]['box'] is None]))
    for n, s in X.SPR.items():
        s['box'] = s['box'] or boxes[n]; x, y, w, h = s['box']
        open(f'{OUTD}/{n}.svg', 'w', encoding='utf-8').write(X.doc(s['svg'], s['box']))
        m = {'file': n + '.svg', 'w': w, 'h': h, 'ox': -x, 'oy': -y}
        if s['anchors']: m['anchors'] = s['anchors']
        man['sprites'][n] = m
    man['sprites'].pop('background', None); man.pop('background', None)
    if os.path.exists(OUTD + '/background.svg'): os.remove(OUTD + '/background.svg')
    json.dump(man, open(OUTD + '/manifest.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(X.SPR), 'sprite', {n: os.path.getsize(f'{OUTD}/{n}.svg') // 1024 for n in X.SPR})
if __name__ == '__main__': main()

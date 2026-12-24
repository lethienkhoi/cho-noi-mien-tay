"""Dựng data/phrases.json từ kho câu dev/data/cau/*.txt, kèm rà lỗi.  python3 dev/tools/build_phrases.py

Quy tắc: xem giong(). Không dùng lại đuôi -ng/-c giả (ăng, mộc, téc), wá, ghẻ ghề.
"""
import os, re, json, glob, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import os, re, json, glob, sys, unicodedata as U
from collections import Counter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
WORD = {'về': 'dìa', 'vậy': 'dậy', 'không': 'hông', 'rượu': 'rụ'}
# chữ đổi ra nghĩa khác hẳn hoặc nghe kỳ thì giữ nguyên
KEEPW = set('vái vãi rặn rạng rán rắn rong rận ra-gu ruốc vắt trị triệu trạng trội trư vương việt vũ vọng vĩnh vạn'.split())
def giong(w):
    """một chữ thường -> cách nói miền Tây (2026-12-23 lần 2, Khôi: cá gô bỏ dô gổ, bánh tráng chộn, chơi năm mừ)"""
    if w in WORD: return WORD[w]
    if w in KEEPW: return w
    nfd = U.normalize('NFD', w); tone = ''.join(c for c in nfd if c in '\u0300\u0301\u0303\u0309\u0323'); b = detone(w)
    if b.startswith('tr'): b = 'ch' + b[2:]
    elif b.startswith('v'): b = 'd' + b[1:]
    elif b.startswith('r') and b[1] not in 'iêey': b = 'g' + b[1:]          # rẻ, riêu, rền… giữ nguyên (khỏi ra "ghẻ")
    b = re.sub('ươi$', 'ừ' if tone == '\u0300' else 'ưi', b)   # mười → mừ; bưởi → bửi, tươi → tưi
    if tone == '\u0300' and b.endswith('ừ'): return b
    b = re.sub('uôi$', 'ui', b)
    if len(b) > 1 and w not in ('riêu',): b = re.sub('iêu$', 'iu', b)
    if not tone or b == detone(w): return w if b == detone(w) else b
    # đặt dấu lên nguyên âm chính
    vs = [i for i, c in enumerate(b) if detone(c)[0] in 'aăâeêioôơuưy']
    if b.startswith('gi') and len(vs) > 1: vs = vs[1:]
    if b.startswith('qu'): vs = vs[1:]
    main = next((i for i in vs if b[i] in 'êơôâăư' and not (b[i] == 'ư' and i + 1 in vs and b[i + 1] == 'ơ')), None)
    if main is None: main = vs[-1] if len(vs) > 1 and b[-1] not in 'aeioôơuưyăâê' else vs[0] if len(vs) < 3 else vs[1]
    return U.normalize('NFC', b[:main] + U.normalize('NFC', b[main] + tone) + b[main + 1:])

# ca dao, tục ngữ: giữ nguyên chữ, không đổi âm
PROV = ('gió đưa', 'bầu ơi', 'cần thơ gạo trắng', 'ai đi đến đó', 'trời đánh', 'nhà bè', 'chiều chiều', 'hò ơi', 'đèn sài gòn', 'bìm bịp', 'đêm qua')
DROP = {'tiết canh', 'lêkima', 'vịt lộn', 'cháo vịt thanh đa', 'tôm thịt mực', 'pizza hủ tiếu cái răng', 'trái cám',
        'pizza hủ tiếu chiên giòn ở chợ cái răng', 'cốm dẹp cúng trăng của bà con khmer', 'trà vinh nhiều chùa khmer',
        'gà trống gáy ò ó o sáng sớm', 'đồng đăng xa lắm ai ơi, về miền tây trước rồi chơi cho đã'}
OTHER = ['ca-dong', 'trai-cay', 'rau', 'nuoc', 'banh', 'ca-phe', 'hu-tieu', 'snack', 'bun-rieu', 'com-tam', 'vit']
INI = 'ngh|ng|nh|ch|tr|th|ph|kh|gh|gi|qu|b|c|d|đ|g|h|k|l|m|n|p|r|s|t|v|x'
NUC = ('a|ă|â|e|ê|i|o|ô|ơ|u|ư|y|ai|ao|au|ay|âu|ây|eo|êu|ia|iê|iu|iêu|oa|oă|oe|oai|oay|oi|oo|ôi|ơi|ua|uâ|uây|uê|ui|uô|uôi|uơ|uy|uyê|uya|uyu|'
       'ưa|ươ|ươi|ươu|ưi|ưu|yê|yêu')
SYL = re.compile(f'^({INI})?({NUC})(ng|nh|ch|c|m|n|p|t)?$')
TONE = dict.fromkeys(map(ord, '\u0300\u0301\u0303\u0309\u0323'))
detone = lambda w: U.normalize('NFC', U.normalize('NFD', w).translate(TONE))
words = lambda s: re.findall(r'[^\W\d_]+', s.lower())

from them_giong import them, NATIVE, KEEP
def level(n): return 1 if n <= 4 else 2 if n <= 6 else 3 if n <= 9 else 4 if n <= 13 else 5

NAMES = ('Vàm', 'Vàng', 'Trà', 'Vĩnh', 'Tràm', 'Răng', 'Vồn', 'Trời Nam', 'Tre', 'Vung', 'Rồng', 'Rèn', 'Kiều', 'Liêu', 'Mười', 'Trường')   # tên riêng giữ nguyên
def phien_am(s):
    if s.lower().startswith(PROV): return s
    first = True
    def rep(m):
        nonlocal first
        w = m.group(0); r = giong(w.lower()); f, first = first, False
        if w in NAMES and not f: return w
        return r[0].upper() + r[1:] if w[0].isupper() else r
    return re.sub(r'[^\W\d_]+', rep, s)

def main():
    out, seen, bad, k = [], {}, [], 0
    for f in sorted(glob.glob(os.path.join(ROOT, 'dev/data/cau/*.txt'))):
        st = None; leo = os.path.basename(f).startswith('5-')
        for line in U.normalize('NFC', open(f, encoding='utf-8').read()).split('\n'):
            if line.startswith('## '): st = line[3:].strip(); continue
            if line.startswith('#') or not line.strip(): continue
            for p in (x.strip() for x in line.split('|')):
                raw = p.startswith('='); p = p.lstrip('=')
                ws = words(p); key = ' '.join(ws)
                if not p or p.lower() in DROP or key in seen: continue
                seen[key] = 1
                for w in ws:                                   # rà chính tả: âm tiết phải ghép được theo luật tiếng Việt
                    d = detone(w); m = SYL.match(d)
                    if not m: bad.append((w, p)); continue
                    ini, nuc, coda = m.group(1) or '', m.group(2), m.group(3) or ''
                    if ini in ('c', 'g', 'ng') and nuc[0] in 'eêiy' and d not in ('gi', 'gì'): bad.append((w, p))
                    if ini in ('k', 'gh', 'ngh') and nuc[0] not in 'eêiy': bad.append((w, p))
                    if coda in ('c', 'ch', 'p', 't') and not re.search('[\u0301\u0323]', U.normalize('NFD', w)): bad.append((w, p))
                if phien_am(p) == p and not leo and not os.path.basename(f).startswith('6-'): p = them(p, st, st); ws = words(p); key = ' '.join(ws)
                if key in seen and seen[key] == 2: continue
                seen[key] = 2
                s = st
                if st == 'any': s = OTHER[k % len(OTHER)]; k += 1
                out.append({'id': 100 + len(out), 'stall': s, 'chinhTa': p, 'phienAm': p if raw else phien_am(p), 'level': level(len(ws)), 'words': len(ws), **({'leo': 1} if leo else {}), **({'vc': 1} if os.path.basename(f).startswith('6-') else {})})
    old = json.load(open(os.path.join(ROOT, 'data/phrases.json'), encoding='utf-8'))
    new = {'_note': 'Sinh bởi dev/tools/build_phrases.py từ dev/data/cau/*.txt. Sửa câu ở đó rồi chạy lại, đừng sửa tay mục phrases.',
           'rules': 'tr→ch, v→d, r→g (trừ trước i, e, ê), ười→ừ, ươi→ưi, uôi→ui, iêu→iu; ' + ', '.join(f'{a}→{b}' for a, b in WORD.items())}
    body = ',\n'.join('    ' + json.dumps(p, ensure_ascii=False) for p in out)
    rest = json.dumps({'taunts': old['taunts'], 'vehicles': old['vehicles']}, ensure_ascii=False, indent=2)[1:]
    txt = json.dumps(new, ensure_ascii=False, indent=2)[:-2] + ',\n  "phrases": [\n' + body + '\n  ],' + rest
    json.loads(txt)
    for q in ('data/phrases.json', 'dev/data/phrases.json'): open(os.path.join(ROOT, q), 'w', encoding='utf-8').write(txt)
    print(len(out), 'câu', dict(sorted(Counter(p['level'] for p in out).items())), 'có âm miền Tây:', sum(p['chinhTa'] != p['phienAm'] for p in out),
          'chữ khác nhau:', len({w for p in out for w in words(p['chinhTa'])}))
    for b in bad: print('  LỖI?', b)
    return bad
if __name__ == '__main__': sys.exit(1 if main() else 0)

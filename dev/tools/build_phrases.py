"""Dựng data/phrases.json từ kho câu dev/data/cau/*.txt, kèm rà lỗi.  python3 dev/tools/build_phrases.py

Quy tắc 2026-12-23 (Khôi: bỏ từ kiểu ngọng và vô lý): KHÔNG đổi âm hàng loạt nữa (ăng, mộc, téc, wá, ghẻ ghề…).
Chỉ giữ các chữ người miền Tây vẫn viết và nói quen: bảng PA dưới đây. Còn lại hiện đúng chính tả.
"""
import os, re, json, glob, sys, unicodedata as U
from collections import Counter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PA = {'vô': 'dô', 'về': 'dìa', 'vui': 'dui', 'vậy': 'dậy', 'trời': 'chời', 'không': 'hông', 'rô': 'gô', 'rổ': 'gổ'}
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

def level(n): return 1 if n <= 3 else 2 if n <= 6 else 3 if n <= 9 else 4 if n <= 13 else 5

def phien_am(s):
    low = s.lower()
    if low.startswith(PROV): return s
    lock = [(m.start(), m.end()) for m in re.finditer('trời', low)       # chỉ câu cảm thán mới viết "chời"
            if not (re.match(r'trời (đất|ơi|thần)', low[m.start():]) or re.search(r'(quá|ý) $', low[:m.start()]))]
    def rep(m):
        w = m.group(0); r = PA.get(w.lower())
        if not r or any(a <= m.start() < b for a, b in lock): return w
        return r[0].upper() + r[1:] if w[0].isupper() else r
    return re.sub(r'[^\W\d_]+', rep, s)

def main():
    out, seen, bad, k = [], {}, [], 0
    for f in sorted(glob.glob(os.path.join(ROOT, 'dev/data/cau/*.txt'))):
        st = None
        for line in U.normalize('NFC', open(f, encoding='utf-8').read()).split('\n'):
            if line.startswith('## '): st = line[3:].strip(); continue
            if line.startswith('#') or not line.strip(): continue
            for p in (x.strip() for x in line.split('|')):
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
                s = st
                if st == 'any': s = OTHER[k % len(OTHER)]; k += 1
                out.append({'id': 100 + len(out), 'stall': s, 'chinhTa': p, 'phienAm': phien_am(p), 'level': level(len(ws))})
    old = json.load(open(os.path.join(ROOT, 'data/phrases.json'), encoding='utf-8'))
    new = {'_note': 'Sinh bởi dev/tools/build_phrases.py từ dev/data/cau/*.txt. Sửa câu ở đó rồi chạy lại, đừng sửa tay mục phrases.',
           'rules': ', '.join(f'{a}→{b}' for a, b in PA.items())}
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

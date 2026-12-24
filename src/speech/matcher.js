// Bộ chấm câu đọc. Hàm thuần, không đụng DOM: chạy được cả trên trình duyệt lẫn node (dev/tests).
//
// Một câu khớp khi trong transcript có một dãy chữ liên tiếp, đúng thứ tự, đủ số chữ của câu. Mỗi vị trí được chấm điểm
// so với chữ chính tả HOẶC chữ phiên âm cùng vị trí (lấy điểm cao hơn):
//   1    trùng chính xác;
//   0.95 cùng âm theo giọng miền Tây (xem southern());
//   0.75 chỉ sai dấu thanh (máy nghe iPhone hay nhầm dấu);
//   0.5  sai 1 ký tự nhưng cùng phụ âm đầu (chữ dài ≥ 3 ký tự);
//   0    sai chữ / sai phụ âm đầu.
// Qua khi KHÔNG vị trí nào 0 và điểm trung bình ≥ PASS_AVG. Đọc lộn thứ tự, thiếu chữ, sai chữ → không qua.
// (2026-11-17: Khôi thử iPhone thấy máy nghe sai nhiều, nới từ "trùng chính xác" sang chấm điểm như trên.)
// Chữ thừa trước/sau dãy khớp thì vẫn được.
// dialect = có ít nhất một vị trí (chính tả ≠ phiên âm) mà chữ nghe được trùng CHÍNH XÁC dạng phiên âm.

export const PASS_AVG = 0.8;
// câu 2–3 chữ: máy nghe ít ngữ cảnh nên hay lệch, nới tay hơn (lệch một chữ gần đúng vẫn qua)
export let SIM_HI = 0.76, SIM_LO = 0.6, TRACK_AVG = 0.6;
export const setSim = (h, l, a) => { SIM_HI = h; SIM_LO = l; TRACK_AVG = a; };          // chỉ dùng khi đo
export const passAvg = (n) => (n <= 3 ? 0.7 : PASS_AVG);

const DIGITS = { 0: 'không', 1: 'một', 2: 'hai', 3: 'ba', 4: 'bốn', 5: 'năm', 6: 'sáu', 7: 'bảy', 8: 'tám', 9: 'chín', 10: 'mười' };

// NFC, chữ thường, bỏ dấu câu (gạch nối coi như khoảng trắng), gộp khoảng trắng → mảng chữ.
// "ghẻ" và "gẻ", "nghe" và "nge" là cùng một âm (chính tả bắt viết gh/ngh trước e, ê, i): so sánh theo một dạng.
const canon = (w) => w.replace(/^ngh/, 'ng').replace(/^gh/, 'g');

export function normalizeWords(text) {
  if (!text) return [];
  const s = String(text).normalize('NFC').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim();
  if (!s) return [];
  return s.split(/\s+/).map((w) => canon(Object.prototype.hasOwnProperty.call(DIGITS, w) ? DIGITS[w] : w));
}
export const normalizeText = (text) => normalizeWords(text).join(' ');

const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g;
export const detone = (w) => w.normalize('NFD').replace(TONES, '').normalize('NFC');
const ONSET = /^(ngh|ng|nh|ch|tr|th|ph|kh|gh|gi|qu|[bcdđghklmnprstvxw])/;
const onset = (w) => (w.match(ONSET) || [''])[0];
function lev1(a, b) { // khoảng cách sửa có ≤ 1 không
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return d + (a.length - i) + (b.length - j) <= 1;
}

// Giọng miền Tây (2026-12-23): bảng chữ không còn viết âm kiểu "ăng, mộc, téc" nữa, nên bộ chấm tự hiểu giọng:
// v/gi=d, r=g, tr=ch, s=x, qu=w; đuôi n=ng, t=c; ngã=hỏi. Hai chữ gập về cùng một dạng thì coi như đọc đúng.
const ON = { gi: 'd', v: 'd', r: 'g', tr: 'ch', s: 'x', qu: 'w', gh: 'g' };
const foldCache = new Map();
export function southern(w) {
  let r = foldCache.get(w);
  if (r !== undefined) return r;
  r = w.normalize('NFD').replace(/\u0303/g, '\u0309').normalize('NFC');
  const on = onset(r);
  if (ON[on] && r.length > on.length) r = ON[on] + r.slice(on.length);
  // ươi=ưi, uôi=ui, iêu=iu, ươu=u (mười/mừi, chuối/chúi, tiếu/tíu, rượu/rụ)
  const d = r.normalize('NFD'), tone = (d.match(/[\u0300\u0301\u0309\u0323]/) || [''])[0];
  let b = detone(r), b0 = b;
  b = b.replace(/ươi$/, 'ưi').replace(/uôi$/, 'ui').replace(/iêu$/, 'iu').replace(/ươu$/, 'u');
  if (b !== b0) r = b + tone;                 // chỉ để so, không cần đặt dấu đúng chỗ
  else if (/(ưi|ui|iu|u)$/.test(b) && tone) r = b + tone;
  r = r.replace(/n$/, 'ng').replace(/t$/, 'c');
  if (foldCache.size > 4000) foldCache.clear();
  foldCache.set(w, r);
  return r;
}
// chữ nghe được mang rõ giọng miền Tây so với chính tả (đổi phụ âm đầu hoặc đuôi đúng chiều)
const VOW = [[/ươi$/, /ưi$/], [/uôi$/, /ui$/], [/iêu$/, /iu$/], [/ươu$/, /u$/]];
export function isSouthernForm(heard, ct) {
  if (heard === ct || southern(heard) !== southern(ct)) return false;
  const a = onset(ct), b = onset(heard);
  if (a !== b) return (ON[a] === b) || (a === 'v' && b === 'gi');
  const dc = detone(ct), dh = detone(heard);
  if (VOW.some(([x, y]) => x.test(dc) && y.test(dh) && !x.test(dh))) return true;
  return (/n$/.test(ct) && /ng$/.test(heard)) || (/t$/.test(ct) && /c$/.test(heard));
}

// ---- độ giống về ÂM (2026-12-24): máy hay nghe chệch phụ âm gần nhau (gau → khau, dìa → rìa), vần gần nhau, lệch dấu.
// So từng phần của âm tiết: phụ âm đầu 0,3 · nguyên âm 0,4 · đuôi 0,15 · dấu 0,15. Trả 0..1.
const G_ON = [['c', 'k', 'q', 'kh', 'g', 'h', 'w'], ['d', 'g', 'gi', 'nh', 'l'], ['ch', 'x', 'th', 't'], ['b', 'm', 'p', 'ph'], ['đ', 't', 'n', 'l'], ['n', 'l', 'nh', 'ng'], ['h', 'th', 'ph', '']];
const G_NU = [['a', 'ă', 'â', 'e', 'ai', 'ay', 'ây', 'au', 'ao', 'âu', 'eo'], ['o', 'ô', 'ơ', 'oi', 'ôi', 'ơi', 'uô', 'ươ'], ['u', 'ư', 'ô', 'o', 'ui', 'ưi', 'uô', 'ươ', 'ưu', 'iu'], ['i', 'ê', 'e', 'iê', 'ia', 'y', 'iu', 'yê', 'êu']];
const near = (G, a, b) => G.some((g) => g.includes(a) && g.includes(b));
const partCache = new Map();
function parts(w) {
  let p = partCache.get(w); if (p) return p;
  const f = southern(w), tone = (f.normalize('NFD').match(/[\u0300\u0301\u0309\u0323]/) || [''])[0], b = detone(f);
  const on = onset(b), rest = b.slice(on.length), m = rest.match(/^(.*?)(ng|nh|ch|c|m|n|p|t)?$/);
  p = { on, nu: m[1], co: m[2] || '', tone };
  if (partCache.size > 4000) partCache.clear();
  partCache.set(w, p); return p;
}
export function soundSim(h, t) {
  const a = parts(h), b = parts(t);
  if (!a.nu || !b.nu) return 0;
  const on = a.on === b.on ? 1 : near(G_ON, a.on, b.on) ? 0.6 : 0;
  const nu = a.nu === b.nu ? 1 : near(G_NU, a.nu, b.nu) ? 0.55 : 0;
  const nas = (c) => ['ng', 'nh', 'n', 'm'].includes(c), st = (c) => ['c', 'ch', 't', 'p'].includes(c);
  const co = a.co === b.co ? 1 : (nas(a.co) && nas(b.co)) || (st(a.co) && st(b.co)) ? 0.7 : 0.25;
  return 0.3 * on + 0.4 * nu + 0.15 * co + 0.15 * (a.tone === b.tone ? 1 : 0.4);
}

// Điểm của một chữ nghe được so với chữ đích (xem bảng ở đầu file).
export function wordScore(heard, target) {
  if (heard === target) return 1;
  if (southern(heard) === southern(target)) return 0.95;
  const h = detone(heard), t = detone(target);
  if (h === t) return 0.75;
  if (t.length >= 3 && onset(h) === onset(t) && lev1(h, t)) return 0.5;
  // máy nghe lộn phụ âm đầu nhưng vần và dấu y nguyên (gỏi → hỏi)
  const rh = southern(heard).slice(onset(southern(heard)).length), rt = southern(target).slice(onset(southern(target)).length);
  if (rt.length >= 2 && rh === rt) return 0.5;
  const v = soundSim(heard, target);
  return v >= SIM_HI ? 0.6 : v >= SIM_LO ? 0.5 : 0;
}
// giữ tên cũ cho chỗ khác dùng: 0 = trùng, Infinity = không tính được
export function wordDistance(heard, target) { return heard === target ? 0 : Infinity; }

// Chuẩn bị câu: hai dạng chữ, cùng số chữ thì so theo vị trí; lệch số chữ thì xét từng dạng riêng.
export function preparePhrase(phrase) {
  const ct = normalizeWords(phrase.chinhTa), pa = normalizeWords(phrase.phienAm);
  if (ct.length === pa.length) return [{ ct, pa }];
  // dữ liệu lệch số chữ: mỗi dạng tự khớp; khớp trọn dạng phiên âm thì tính giọng miền Tây
  return [{ ct, pa: ct }, { ct: pa, pa, dialectIfMatched: pa.join(' ') !== ct.join(' ') }];
}

// Khớp theo DÃY CON đúng thứ tự (2026-11-18, theo Khôi): các chữ của câu phải xuất hiện đúng thứ tự trong transcript,
// nhưng ĐƯỢC CHEN chữ lạ ở giữa — đọc trật một chữ thì đọc lại chữ đó / đọc tiếp phần còn lại vẫn được tính.
// Giới hạn chữ chen: tối đa MAX_GAP_WORDS(n) chữ lạ trong cả đoạn khớp, để nói lung tung không tự lọt qua.
export const MAX_GAP_WORDS = (n) => 2 * n + 4;

// Câu dài được máy nghe SÓT vài chữ (2026-12-23: một chữ máy nghe lộn trong câu 12 chữ là đụng oan). Câu dưới 7 chữ phải đủ.
// Trong số được sót, chữ CUỐI câu sót tối đa 1 — nhờ vậy câu dài nhảy ngay khi đọc gần xong, không chờ chữ chót.
export const MAX_MISS = (n) => (n >= 14 ? 3 : n >= 10 ? 2 : n >= 7 ? 1 : 0);

// Khớp cho phép sót: quy hoạch động trên lưới (chữ đích i, chữ nghe j, số chữ sót).
function matchWithMiss(words, form) {
  const n = form.ct.length, m = words.length, X = MAX_MISS(n);
  if (!X || m < n - X) return null;
  let best = null;
  let cur = [{ x: 0, sum: 0, start: -1, end: -1, d: false }];
  for (let i = 0; i < n; i++) {
    const next = new Map();
    const put = (s) => { const k = s.x + ':' + s.end, o = next.get(k); if (!o || s.sum > o.sum || (s.sum === o.sum && s.start > o.start)) next.set(k, s); };
    for (const s of cur) {
      if (s.x < X) put({ ...s, x: s.x + 1 });
      for (let j = s.end + 1; j < m; j++) {
        if (s.start >= 0 && j - s.start > n + MAX_GAP_WORDS(n)) break;
        const a = wordScore(words[j], form.ct[i]), v = Math.max(a, wordScore(words[j], form.pa[i]));
        if (v) put({ x: s.x, sum: s.sum + v, start: s.start < 0 ? j : s.start, end: j, last: i,
          d: s.d || (form.ct[i] !== form.pa[i] && words[j] === form.pa[i]) || isSouthernForm(words[j], form.ct[i]) });
      }
    }
    cur = [...next.values()];
  }
  for (const s of cur) {
    const hit = n - s.x;
    if (s.start < 0 || s.last < n - 2 || s.sum / hit < PASS_AVG) continue;
    const c = { score: s.sum / hit, start: s.start, end: s.end, dialect: s.d, x: s.x };
    if (!best || c.x < best.x || (c.x === best.x && c.score > best.score)) best = c;
  }
  return best;
}

// Quy hoạch động: tìm cách khớp n chữ đích vào words (đúng thứ tự, mỗi chữ nghe dùng 1 lần) có tổng điểm cao nhất
// trong các cách có số chữ chen ≤ giới hạn. Trả { k: số chữ đích khớp được tính từ đầu, score, start, end, dialect } cho k = n.
function bestSubsequence(words, form) {
  const n = form.ct.length, m = words.length;
  if (!n || !m) return null;
  const sc = form.ct.map((ct, i) => words.map((h) => {
    const a = wordScore(h, ct), b = wordScore(h, form.pa[i]);
    return { s: Math.max(a, b), dialect: (ct !== form.pa[i] && h === form.pa[i]) || isSouthernForm(h, ct) };
  }));
  let best = null;
  // thử mọi điểm bắt đầu (chữ đích đầu tiên khớp ở words[s]); n, m nhỏ nên đủ nhanh
  for (let s = 0; s < m; s++) {
    if (!sc[0][s].s) continue;
    // dp[i] = {sum, end, dialect} tốt nhất khi đã khớp i+1 chữ đầu, chữ thứ i ở vị trí end
    let cur = { sum: sc[0][s].s, end: s, dialect: sc[0][s].dialect };
    const limit = s + n + MAX_GAP_WORDS(n);
    let ok = true;
    for (let i = 1; i < n; i++) {
      // tham lam có nhìn trước: chọn vị trí kế tiếp có điểm cao nhất trong cửa sổ trước khi gặp chữ đích kế sau đó
      let pick = -1;
      for (let j = cur.end + 1; j < Math.min(m, limit); j++) {
        if (!sc[i][j].s) continue;
        if (pick < 0 || sc[i][j].s > sc[i][pick].s) pick = j;
        if (sc[i][j].s === 1) break;
        // nếu chữ đích kế tiếp đã xuất hiện thì thôi tìm xa hơn (không vượt mặt chữ sau)
        if (i + 1 < n && sc[i + 1][j] && sc[i + 1][j].s === 1 && pick >= 0) break;
      }
      if (pick < 0) { ok = false; break; }
      cur = { sum: cur.sum + sc[i][pick].s, end: pick, dialect: cur.dialect || sc[i][pick].dialect };
    }
    if (!ok) continue;
    const avg = cur.sum / n;
    if (avg < passAvg(n)) continue;
    const cand = { score: avg, start: s, end: cur.end, dialect: cur.dialect };
    if (!best || (cand.dialect && !best.dialect) || (cand.dialect === best.dialect && cand.score > best.score)) best = cand;
  }
  return best;
}

// words: mảng chữ đã chuẩn hoá. Trả { matched, dialect, start, length } — length = số chữ nghe từ đầu tới cuối đoạn khớp.
export function matchPhrase(words, phrase) {
  let best = null;
  for (const form of preparePhrase(phrase)) {
    const r = bestSubsequence(words, form) || matchWithMiss(words, form);
    if (!r) continue;
    const dialect = r.dialect || !!form.dialectIfMatched;
    const cand = { matched: true, dialect, start: r.start, length: r.end - r.start + 1 };
    if (!best || (dialect && !best.dialect)) best = cand;
  }
  return best || { matched: false, dialect: false, start: -1, length: 0 };
}

// Số chữ đầu câu đã đọc đúng (để tô dần trên khung chữ): khớp dãy con đúng thứ tự, được chen chữ lạ, dài nhất có thể.
// Đọc trật rồi đọc tiếp thì phần đã đúng vẫn giữ màu.
export function matchProgress(words, phrase) {
  let bestK = 0;
  for (const form of preparePhrase(phrase)) {
    const n = form.ct.length;
    for (let s = 0; s < words.length; s++) {
      if (Math.max(wordScore(words[s], form.ct[0]), wordScore(words[s], form.pa[0])) === 0) continue;
      let k = 1, pos = s, gaps = 0;
      for (let j = s + 1; j < words.length && k < n; j++) {
        if (Math.max(wordScore(words[j], form.ct[k]), wordScore(words[j], form.pa[k])) > 0) { k++; pos = j; }
        else if (MAX_MISS(n) && k + 1 < n && Math.max(wordScore(words[j], form.ct[k + 1]), wordScore(words[j], form.pa[k + 1])) >= 0.95) { k += 2; pos = j; } // máy sót 1 chữ
        else if (++gaps > MAX_GAP_WORDS(n)) break;
      }
      if (k > bestK) bestK = k;
      if (bestK === n) return n;
    }
  }
  return bestK;
}

// ---------------------------------------------------------------- ghi nhận từng chữ (2026-12-23, theo Khôi)
// Đọc tới đâu ghi nhận tới đó: chữ nào đã đọc đúng thì khoá luôn cho tới hết câu; còn thiếu chữ nào chỉ cần đọc bù chữ đó.
// từ vốn của miền Tây: câu không có chữ đổi âm thì đọc rõ mấy từ này cũng được thưởng
const NATIVE = new Set('nghen hen nè hổng hông hôn tui chèn mèn dữ ghê bển trển trỏng ngoải ổng bả đét dìa dô'.split(' ').map((w) => canon(w.normalize('NFC'))));

// tiếng đuôi nhẹ, máy hay nuốt mất: thiếu cũng cho qua (có thì được tính thưởng)
const SOFT = new Set('nghen nè hen hông không ghê dữ đi nha'.split(' ').map((w) => canon(w.normalize('NFC'))));

export class PhraseTracker {
  constructor(phrase) {
    let ct = normalizeWords(phrase.chinhTa), pa = normalizeWords(phrase.phienAm);
    if (pa.length !== ct.length) ct = pa;
    this.ct = ct; this.pa = pa; this.n = ct.length; this.leo = !!phrase.leo;
    this.score = new Array(this.n).fill(0); this.dialect = false;
    this.soft = this.ct.map((w, i) => i === this.n - 1 && this.n >= 3 && (SOFT.has(w) || SOFT.has(this.pa[i])));
    this.plain = this.ct.every((w, i) => w === this.pa[i]);
  }
  s(h, i) { return Math.max(wordScore(h, this.ct[i]), wordScore(h, this.pa[i])); }
  // gióng các chữ nghe được (hs) với các vị trí đích (ts), đúng thứ tự, tổng điểm cao nhất; hoà thì lấy vị trí sớm hơn
  align(words, hs, ts, min) {
    const a = hs.length, b = ts.length, D = Array.from({ length: a + 1 }, () => new Float32Array(b + 1));
    for (let i = a - 1; i >= 0; i--) for (let j = b - 1; j >= 0; j--) {
      const v = this.s(words[hs[i]], ts[j]);
      D[i][j] = Math.max(D[i + 1][j], D[i][j + 1], v >= min ? v + D[i + 1][j + 1] : 0);
    }
    const out = [];
    for (let i = 0, j = 0; i < a && j < b;) {
      const v = this.s(words[hs[i]], ts[j]);
      if (v >= min && Math.abs(D[i][j] - (v + D[i + 1][j + 1])) < 1e-4) { out.push([hs[i], ts[j], v]); i++; j++; }
      else if (Math.abs(D[i][j] - D[i + 1][j]) < 1e-4) i++; else j++;
    }
    return out;
  }
  // words: mọi chữ nghe được từ đầu câu tới giờ (máy có thể viết lại phần trước, chữ đã khoá vẫn giữ)
  update(words) {
    if (!words.length) return this;
    let hs = words.map((_, i) => i), ts = this.ct.map((_, i) => i), min = 0.5;
    for (let round = 0; round < 6 && hs.length && ts.length; round++) {
      const hit = this.align(words, hs, ts, min); if (!hit.length) break;
      const uh = new Set(), ut = new Set();
      for (const [h, t, v] of hit) {
        uh.add(h); ut.add(t); if (v > this.score[t]) this.score[t] = v;
        if ((this.ct[t] !== this.pa[t] && words[h] === this.pa[t]) || isSouthernForm(words[h], this.ct[t]) || (this.plain && v === 1 && NATIVE.has(this.ct[t]))) this.dialect = true;
      }
      hs = hs.filter((x) => !uh.has(x)); ts = ts.filter((x) => !ut.has(x) && !this.score[x]);
      min = 0.75;                                   // chữ đọc bù phải rõ hơn, kẻo tiếng ồn lấp bừa
    }
    return this;
  }
  get got() { return this.score.map((v) => v > 0); }
  get count() { return this.score.reduce((k, v) => k + (v > 0 ? 1 : 0), 0); }
  get matched() {
    let n = 0, k = 0, sum = 0, last = -1;                       // bỏ qua tiếng đuôi nhẹ chưa nghe được
    for (let i = 0; i < this.n; i++) { if (this.soft[i] && !this.score[i]) continue; n++; last = i; if (this.score[i]) { k++; sum += this.score[i]; } }
    if (!n || !k) return false;
    const avg = sum / k, miss = n - k;
    // câu lẹo lưỡi: chữ na ná nhau, máy hay nghe sót nên cho hụt khoảng 30%
    if (miss > Math.max(MAX_MISS(n), n >= 5 ? 1 : 0, this.leo ? Math.floor(n * 0.3) : 0)) return false;
    if (n > 1 && !this.score[last] && !this.score[last - 1]) return false;     // chưa đọc tới cuối câu
    return avg >= TRACK_AVG;
  }
  // các cụm còn thiếu (gợi ý cho máy nghe)
  missing() {
    const out = [];
    for (const form of [this.ct, this.pa]) {
      let run = [];
      for (let i = 0; i <= this.n; i++) { if (i < this.n && !this.score[i]) run.push(form[i]); else if (run.length) { const t = run.join(' '); if (!out.includes(t)) out.push(t); run = []; } }
    }
    return out;
  }
}

// ---------------------------------------------------------------- con trỏ transcript
// Web Speech trả về danh sách result (cái cuối có thể còn tạm thời và bị sửa). Con trỏ ghi lại "đã nghe tới đâu"
// lúc câu hiện tại bắt đầu: chỉ số result + số chữ đã dùng trong result đó. Chỉ chữ sau con trỏ được chấm.
// Khi phiên nhận giọng tự khởi động lại (danh sách result làm lại từ đầu), chữ của câu hiện tại được giữ trong carry.
export class TranscriptCursor {
  constructor() { this.results = []; this.ri = 0; this.skip = 0; this.carry = []; }

  // results: [{ transcript, isFinal }] — toàn bộ danh sách của phiên hiện tại
  setResults(results) { this.results = results.map((r) => ({ words: normalizeWords(r.transcript), isFinal: !!r.isFinal })); }

  // câu mới bắt đầu: mọi chữ đã nghe tới giờ không tính nữa
  mark() {
    const R = this.results, last = R[R.length - 1];
    this.carry = [];
    if (!last) { this.ri = 0; this.skip = 0; return; }
    if (last.isFinal) { this.ri = R.length; this.skip = 0; } else { this.ri = R.length - 1; this.skip = last.words.length; }
  }

  // phiên nhận giọng kết thúc (sẽ khởi động lại): giữ chữ của câu hiện tại, danh sách mới bắt đầu từ 0
  newSession() { this.carry = this.words(); this.results = []; this.ri = 0; this.skip = 0; }

  // Dự phòng cho iPhone (viết lại kết quả tạm thời làm con trỏ lệch): mọi chữ của phiên hiện tại, kèm vị trí con trỏ.
  // Chỉ nên nhận một lần khớp có KẾT THÚC sau vị trí con trỏ (tức có chữ nói sau khi câu bắt đầu).
  allWords() {
    const out = [];
    let mark = 0;
    for (let i = 0; i < this.results.length; i++) {
      if (i < this.ri) mark += this.results[i].words.length;
      else if (i === this.ri) mark += Math.min(this.skip, this.results[i].words.length);
      out.push(...this.results[i].words);
    }
    return { words: this.carry.length ? this.carry.concat(out.slice(mark)) : out, mark: this.carry.length ? 0 : mark };
  }

  words() {
    const out = this.carry.slice();
    for (let i = this.ri; i < this.results.length; i++) {
      const w = this.results[i].words;
      out.push(...(i === this.ri ? w.slice(this.skip) : w));
    }
    return out;
  }
}

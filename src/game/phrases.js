// Chọn câu theo điểm, thời gian mỗi câu, tô đỏ chữ miền Tây.
import { CONFIG } from '../config.js?v=910d7a06';

export function levelForScore(score) {
  let lv = 1;
  CONFIG.LEVEL_SCORE.forEach((at, i) => { if (score >= at) lv = i + 1; });
  return lv;
}

export function wordCount(text) {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

// thời gian đọc (giây) = lúc thanh thời gian hết; chưa tính ân hạn CONFIG.TIME_GRACE
// Từ HARD_FROM điểm: giây cho mỗi chữ rút dần mãi theo điểm, nên câu càng dài mà đọc phải càng lẹ.
export function roundTime(phrase, passed, score = 0) {
  const n = wordCount(phrase.phienAm);
  const k = score <= CONFIG.HARD_FROM ? 1 : Math.exp(-(score - CONFIG.HARD_FROM) / CONFIG.HARD_SPAN);
  const base = CONFIG.HARD_BASE + (CONFIG.TIME_BASE - CONFIG.HARD_BASE) * k;
  const per = CONFIG.HARD_PER_WORD + (CONFIG.TIME_PER_WORD - CONFIG.HARD_PER_WORD) * k;
  return (base + per * n) * Math.max(CONFIG.TIME_MIN_FACTOR, 1 - passed * CONFIG.TIME_DECAY_PER_PASS);
}

// số chữ muốn có ở điểm này: [ít nhất, nhiều nhất]
export function wordRange(score) {
  const A = CONFIG.WORDS_AT;
  if (score < A[0][0]) return [2, A[0][1] - 1];
  let w = A[A.length - 1][1];
  for (let i = 0; i + 1 < A.length; i++) if (score < A[i + 1][0]) { w = A[i][1] + (A[i + 1][1] - A[i][1]) * (score - A[i][0]) / (A[i + 1][0] - A[i][0]); break; }
  return [Math.round(w - 1), Math.round(w + 1)];
}

// Chọn câu không lặp (2026-12-23): mỗi mức là một "bộ bài" xáo sẵn, nhớ trên máy (localStorage) nên chơi lại, mở lại trang
// vẫn chỉ ra câu CHƯA gặp; rút hết bộ mới xáo lại. Ngoài ra tránh câu cùng ghe hoặc na ná mấy câu vừa đọc.
const wordsOf = (p) => new Set(p.chinhTa.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean));
export class PhrasePicker {
  constructor(list, rnd = Math.random, key = CONFIG.SEEN_KEY) {
    this.list = list; this.rnd = rnd; this.key = key; this.recent = [];
    this.ids = new Set(list.map((p) => p.id));
    this.seen = new Set(this.load());
  }
  load() {
    try { const a = JSON.parse(window.localStorage.getItem(this.key) || '[]'); return Array.isArray(a) ? a.filter((i) => this.ids.has(i)) : []; }
    catch (e) { return []; }
  }
  save() { try { window.localStorage.setItem(this.key, JSON.stringify([...this.seen])); } catch (e) { /* không ghi được: nhớ trong RAM */ } }
  reset() { /* giữ nguyên bộ bài giữa các ván */ }
  // các câu có số chữ trong [lo, hi] mà chưa gặp; ít quá thì nới dần, hết hẳn thì xáo lại
  pool(lo, hi, tag) {
    const n = (p) => p.words || wordCount(p.phienAm);
    const src = tag ? this.list.filter((p) => p[tag]) : this.list;
    for (let w = 0; w <= 3; w++) {
      const f = src.filter((p) => n(p) >= lo - (lo > 4 ? w : 0) && n(p) <= hi + (lo > 4 ? w : 0) && !this.seen.has(p.id));
      if (f.length >= 4 || (f.length && w === 3)) return f;
      if (lo <= 4) { if (f.length) return f; break; }
    }
    if (tag) return [];
    const last = new Set(this.recent.map((p) => p.id)), all = src.filter((p) => n(p) >= lo - 1 && n(p) <= hi + 1);
    for (const p of all) if (!last.has(p.id)) this.seen.delete(p.id);
    return all.filter((p) => !last.has(p.id));
  }
  pick(score) {
    const [lo, hi] = wordRange(score);
    // câu lẹo lưỡi: ít ở đầu, từ 500 điểm nhiều dần, trên 1000 điểm hơn nửa
    const odds = score < 500 ? 0.12 : score < 1000 ? 0.35 : Math.min(0.65, 0.5 + (score - 1000) / 10000);
    const r = this.rnd();                                  // 1/6 số câu là vọng cổ, câu hò
    let pool = r < 1 / 6 ? this.pool(lo, hi, 'vc') : r < 1 / 6 + odds * 5 / 6 ? this.pool(lo, hi, 'leo') : [];
    if (!pool.length) pool = this.pool(lo, hi);
    if (!pool.length) pool = this.list;
    // tránh trùng ghe với câu vừa rồi và trùng từ 2 chữ trở lên với mấy câu gần đây
    const near = this.recent.slice(-CONFIG.AVOID_RECENT), nearWords = near.map(wordsOf), last = near[near.length - 1];
    const alike = (p) => { const w = wordsOf(p); return nearWords.some((n) => { let k = 0; for (const x of w) if (n.has(x)) k++; return k >= 2; }); };
    const best = pool.filter((p) => (!last || p.stall !== last.stall) && !alike(p));
    const from = best.length ? best : pool;
    const p = from[Math.floor(this.rnd() * from.length)];
    this.recent.push(p); if (this.recent.length > 12) this.recent.shift();
    this.seen.add(p.id); this.save();
    return p;
  }
}

// ---------------------------------------------------------------- tô đỏ chữ miền Tây
export const WEST = new Set(('nghen hen nè hông hổng hôn tui chèn mèn đét dữ ghê bển trển trỏng ngoải ổng bả ảnh cổ dìa dô chời hột bông tía má biểu coi lẹ rầu mắc '
  + 'trớt quớt nhứt chưn ngó xài giựt lượm bự ghe xuồng miệt kinh đờn thiệt mơi').normalize('NFC').split(' '));

// Trả về mảng đoạn [{t, hl}] cho chữ phiên âm.
export function phoneticSegments(phienAm, chinhTa) {
  const A = phienAm.split(/(\s+)/), B = chinhTa.split(/\s+/);
  const out = [];
  let wi = 0;
  for (const tok of A) {
    if (/^\s+$/.test(tok) || !tok) { out.push({ t: tok, hl: false }); continue; }
    const b = B[wi++] || '';
    const m = tok.match(/^([^\p{L}]*)([\p{L}]+)([^\p{L}]*)$/u), n = b.match(/^([^\p{L}]*)([\p{L}]+)([^\p{L}]*)$/u);
    if (!m) { out.push({ t: tok, hl: false }); continue; }
    // tô đỏ NGUYÊN chữ: chữ đọc trại theo giọng, hoặc từ vốn của miền Tây (2026-12-24, Khôi)
    const w = m[2].toLowerCase(), hl = (!!n && w !== n[2].toLowerCase()) || WEST.has(w);
    if (m[1]) out.push({ t: m[1], hl: false });
    out.push({ t: m[2], hl });
    if (m[3]) out.push({ t: m[3], hl: false });
  }
  // gộp đoạn liền kề cùng loại
  const merged = [];
  for (const s of out) {
    const last = merged[merged.length - 1];
    if (last && last.hl === s.hl) last.t += s.t; else merged.push({ ...s });
  }
  return merged;
}

// Chọn câu theo level + tách phần âm đổi (tô đỏ) giữa phiên âm và chính tả.
import { CONFIG } from '../config.js?v=54e2da89';

export function levelForPasses(passed) {
  let lv = 1;
  CONFIG.LEVEL_AT.forEach((at, i) => { if (passed >= at) lv = i + 1; });
  return lv;
}

export function wordCount(text) {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

// thời gian đọc (giây) = lúc thanh thời gian hết; chưa tính ân hạn CONFIG.TIME_GRACE
export function roundTime(phrase, passed) {
  const n = wordCount(phrase.phienAm);
  const base = CONFIG.TIME_BASE + CONFIG.TIME_PER_WORD * n;
  const f = Math.max(CONFIG.TIME_MIN_FACTOR, 1 - passed * CONFIG.TIME_DECAY_PER_PASS);
  const floor = CONFIG.TIME_FLOOR_BASE + CONFIG.TIME_FLOOR_PER_WORD * n;
  return Math.max(floor, base * f);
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
  pool(level) {
    const all = this.list.filter((p) => p.level === level);
    let fresh = all.filter((p) => !this.seen.has(p.id));
    if (!fresh.length && all.length) {                       // hết bộ: xáo lại, chừa các câu vừa đọc
      const last = new Set(this.recent.map((p) => p.id));
      for (const p of all) if (!last.has(p.id)) this.seen.delete(p.id);
      fresh = all.filter((p) => !this.seen.has(p.id));
      if (!fresh.length) fresh = all;
    }
    return fresh;
  }
  pick(passed) {
    const lv = levelForPasses(passed);
    let want = lv;
    if (lv > 1 && this.rnd() < CONFIG.LOWER_LEVEL_CHANCE) want = lv - 1;   // thỉnh thoảng câu nhẹ hơn một mức cho đỡ ngộp
    let pool = [];
    for (let l = want; !pool.length && l >= 1; l--) pool = this.pool(l);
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

// ---------------------------------------------------------------- tô đỏ âm đổi
// Tách âm tiết thành phụ âm đầu + vần chính + âm cuối, so từng phần với chữ chính tả tương ứng.
const ONSETS = ['ngh', 'ng', 'nh', 'ch', 'tr', 'th', 'ph', 'kh', 'gh', 'gi', 'qu', 'b', 'c', 'd', 'đ', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x', 'w'];
const CODAS = ['ng', 'nh', 'ch', 'c', 'm', 'n', 'p', 't'];
const VOWEL = /[aăâeêioôơuưyáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;

function split(syl) {
  const low = syl.toLowerCase();
  let on = '';
  for (const o of ONSETS) {
    if (low.startsWith(o)) {
      // "gi"/"qu" chỉ là phụ âm đầu khi sau nó còn nguyên âm (gì = g + ì)
      if ((o === 'gi' || o === 'qu') && !VOWEL.test(low.slice(2))) continue;
      on = o; break;
    }
  }
  let rest = low.slice(on.length), co = '';
  for (const c of CODAS) { if (rest.endsWith(c) && rest.length > c.length) { co = c; break; } }
  return [on.length, rest.length - co.length, co.length];
}

// Trả về mảng đoạn [{t, hl}] cho chữ phiên âm.
export function phoneticSegments(phienAm, chinhTa) {
  const A = phienAm.split(/(\s+)/), B = chinhTa.split(/\s+/);
  const out = [];
  let wi = 0;
  for (const tok of A) {
    if (/^\s+$/.test(tok) || !tok) { out.push({ t: tok, hl: false }); continue; }
    const b = B[wi++] || '';
    const m = tok.match(/^([^\p{L}]*)([\p{L}]+)([^\p{L}]*)$/u), n = b.match(/^([^\p{L}]*)([\p{L}]+)([^\p{L}]*)$/u);
    if (!m || !n || m[2].toLowerCase() === n[2].toLowerCase()) { out.push({ t: tok, hl: false }); continue; }
    const w = m[2], sa = split(w), sb = split(n[2]);
    const pa = [w.slice(0, sa[0]), w.slice(sa[0], sa[0] + sa[1]), w.slice(sa[0] + sa[1])];
    const lb = n[2].toLowerCase();
    const pb = [lb.slice(0, sb[0]), lb.slice(sb[0], sb[0] + sb[1]), lb.slice(sb[0] + sb[1])];
    if (m[1]) out.push({ t: m[1], hl: false });
    // "gi" + "êu" đọc như "r" + "iêu": so vần có tính chữ i nằm trong "gi"
    const nuc = (on, v) => (on === 'gi' && !/^[iíìỉĩị]/.test(v) ? 'i' + v : v);
    const same = [pa[0].toLowerCase() === pb[0], nuc(pa[0].toLowerCase(), pa[1].toLowerCase()) === nuc(pb[0], pb[1]), pa[2].toLowerCase() === pb[2]];
    for (let i = 0; i < 3; i++) if (pa[i]) out.push({ t: pa[i], hl: !same[i] });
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

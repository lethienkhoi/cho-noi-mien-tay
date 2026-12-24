// Web Worker của bộ nghe cục bộ (B4b). Script thường (importScripts), chạy riêng luồng để game không giật.
// Việc: tải mô hình (có Cache Storage + tiến độ) -> khởi tạo sherpa-onnx WebAssembly -> đo tốc độ ->
// nhận âm thanh 16 kHz từ trang -> VAD theo năng lượng -> giải mã lặp lại đoạn âm thanh từ lúc câu hiện tại bắt đầu.
//
// Tin vào:  {type:'load', base, manifest, opts}  | {type:'audio', samples:Float32Array}
//           {type:'context', id, hotwords, maxSec} (id=0: tạm ngừng giải mã) | {type:'reset'}
// Tin ra:   {type:'progress', loaded, total} | {type:'ready', rtf, benchMs, loadMs, heapMB, cached}
//           {type:'load-error', code:'network'|'init', message} | {type:'activity', on}
//           {type:'result', id, text, ms, audioSec, at (giây âm thanh tính từ lúc mở micro, cuối đoạn), interval}
/* global ChoNoiAsrCore, createChoNoiAsr */
'use strict';
importScripts('asr-core.js?v=910d7a06');

const SR = 16000;
const FRAME = 320;                 // 20 ms
const PREROLL = 0.3 * SR;          // lấy thêm 0,3 s trước tiếng đầu tiên
const MIN_NEW = 0.15 * SR;         // có ít nhất 150 ms âm thanh mới mới giải mã lại
const MIN_GAP_MS = 250;            // nhịp giải mã tối thiểu
const MAX_GAP_MS = 1500;
const HANGOVER_FRAMES = 30;        // 600 ms im lặng thì coi là hết tiếng
// 2026-12-23, câu dài nhanh hơn: chốt dần từng đoạn, mỗi lượt chỉ giải mã đoạn đang đọc chứ không nghe lại từ đầu câu.
const PAUSE_FRAMES = 14;           // nghỉ ≥ 280 ms: chốt đoạn vừa đọc
const TAIL_FRAMES = 8;             // im 160 ms: giải mã ngay, không chờ hết nhịp
const MAX_SEG = 3.6 * SR;          // đọc liền một hơi: quá 3,6 s thì chốt tại chỗ nhỏ tiếng nhất
const FORCE_AFTER = 2 * SR;
const RING_SEC = 30;
const CACHE_PREFIX = 'cho-noi-asr-';

let engine = null, opts = {};
// ---------------------------------------------------------------- bộ đệm vòng
const ring = new Float32Array(RING_SEC * SR);
let total = 0;                       // tổng số mẫu đã nhận (vị trí tuyệt đối)
function push(x) {
  let off = total % ring.length, i = 0;
  while (i < x.length) {
    const n = Math.min(x.length - i, ring.length - off);
    ring.set(x.subarray(i, i + n), off);
    i += n; off = 0;
  }
  total += x.length;
}
function slice(a, b) {               // [a, b) tuyệt đối
  a = Math.max(a, total - ring.length, 0); b = Math.min(b, total);
  const out = new Float32Array(Math.max(0, b - a));
  let o = 0;
  for (let p = a; p < b;) {
    const off = p % ring.length, n = Math.min(b - p, ring.length - off);
    out.set(ring.subarray(off, off + n), o);
    o += n; p += n;
  }
  return out;
}

// ---------------------------------------------------------------- VAD theo năng lượng
let frameBuf = new Float32Array(FRAME), frameLen = 0;
const energy = new Float32Array(Math.ceil(RING_SEC * SR / FRAME)); let frameNo = 0;   // độ to từng khung, để tìm chỗ cắt
let floor = 0.002, voicedRun = 0, silentRun = 0, speaking = false, lastVoiceAt = 0;
function vad(x) {
  for (let i = 0; i < x.length; i++) {
    frameBuf[frameLen++] = x[i];
    if (frameLen < FRAME) continue;
    frameLen = 0;
    let e = 0;
    for (let k = 0; k < FRAME; k++) e += frameBuf[k] * frameBuf[k];
    const rms = Math.sqrt(e / FRAME);
    const voiced = rms > Math.max(0.006, floor * 3);
    // nền ồn: theo xuống nhanh, lên chậm
    floor = rms < floor ? floor * 0.9 + rms * 0.1 : floor + (rms - floor) * 0.003;
    const at = total - x.length + i + 1;
    energy[(frameNo = Math.floor(at / FRAME)) % energy.length] = rms;
    if (voiced) {
      voicedRun++; silentRun = 0; lastVoiceAt = at;
      if (voicedRun === 3) onVoice(at - 3 * FRAME);
    } else {
      voicedRun = 0; silentRun++;
      if (silentRun === TAIL_FRAMES || silentRun === PAUSE_FRAMES) hurry();
      // nền ồn (chợ, quạt, nhạc) át ngưỡng: câu hiện ra đã lâu mà chưa mở được đoạn nào thì cứ nghe thử, đừng im re
      if (ctx && ctx.seg < 0 && !speaking && rms > 0.004 && at - ctx.start > FORCE_AFTER) { ctx.seg = at - FORCE_AFTER; ctx.forced = at; schedule(); }
      if (speaking && silentRun >= HANGOVER_FRAMES) { speaking = false; postMessage({ type: 'activity', on: false }); }
    }
  }
}

// ---------------------------------------------------------------- câu hiện tại + lịch giải mã
let ctx = null;            // { id, hotwords, start, seg (đầu đoạn đang đọc, -1 = chờ tiếng), done [chữ đã chốt], decodedTo, lastText }
let timer = 0, nextAt = 0, gap = MIN_GAP_MS;

function onVoice(at) {
  if (!speaking) { speaking = true; postMessage({ type: 'activity', on: true }); }
  if (ctx && ctx.seg < 0) ctx.seg = Math.max(ctx.start, at - PREROLL);
  schedule();
}
function hurry() {
  if (!ctx || ctx.seg < 0) return;
  nextAt = 0; clearTimeout(timer); timer = 0; schedule(true);
}

function schedule(force) {
  if (timer || !engine || !ctx || ctx.seg < 0) return;
  if (!force && total - ctx.decodedTo < MIN_NEW) return;
  timer = setTimeout(run, Math.max(0, nextAt - Date.now()));
}

// Gợi ý cho đoạn kế: phần còn lại của câu, tính từ khoảng chữ đã chốt (lệch ±1 vì máy có thể nghe thừa/thiếu một chữ)
function restHotwords() {
  const k = ctx.done.join(' ').split(/\s+/).filter(Boolean).length, out = [];
  if (!k) return ctx.full;
  if (ctx.hint) out.push(...ctx.hint.split('/'));
  for (const t of ctx.full.split('/')) {
    const w = t.split(' ');
    for (const i of [k, k - 1, k + 1]) { const h = w.slice(Math.max(0, Math.min(i, w.length - 2))).join(' '); if (h && !out.includes(h)) out.push(h); }
  }
  return out.join('/');
}

// chỗ nhỏ tiếng nhất trong khoảng [a, b) (vị trí tuyệt đối)
function quietest(a, b) {
  let best = Infinity, at = b;
  for (let f = Math.ceil(a / FRAME); f <= Math.floor(b / FRAME); f++) {
    const e = energy[f % energy.length] + energy[(f + 1) % energy.length];
    if (e < best) { best = e; at = f * FRAME; }
  }
  return at;
}

function send(text, ms, len, end) {
  text = text.replace(/\s+/g, ' ').trim();
  if (text === ctx.lastText) return;
  ctx.lastText = text;
  postMessage({ type: 'result', id: ctx.id, text, ms: Math.round(ms), audioSec: +(len / SR).toFixed(2), at: +(end / SR).toFixed(2), interval: Math.round(gap) });
}

// Đoạn vừa chốt mà câu vẫn chưa qua: nghe lại đúng đoạn đó một lượt KHÔNG gợi ý. Với câu lẹo lưỡi, gợi ý đôi khi làm máy
// bỏ dở giữa chừng; chữ nghe được ở lượt nào cũng tính. Chạy sau một nhịp: câu đã qua thì ctx đã đổi, khỏi tốn công.
function second(x, first, end) {
  const c = ctx, i = c.done.length - 1;
  if (!c.hotwords) return;
  setTimeout(() => {
    if (ctx !== c || !engine) return;
    const q = engine.decode(x, ''), t = q.text || '';
    if (!t || t === first) return;
    const d = c.done.slice(); d[i] = t;
    send(d.join(' '), q.ms, x.length, end);
    if (t.split(' ').length > first.split(' ').length) { c.done = d; if (c.seg < 0) c.hotwords = restHotwords(); }
  }, 40);
}

function run() {
  timer = 0;
  if (!engine || !ctx || ctx.seg < 0) return;
  const end = total, x = slice(ctx.seg, end);
  if (x.length < 0.2 * SR) return;
  const r = engine.decode(x, ctx.hotwords);
  ctx.decodedTo = end;
  // giải mã chậm thì giãn nhịp, không để dồn hàng
  gap = Math.min(MAX_GAP_MS, Math.max(MIN_GAP_MS, r.ms * 1.2));
  nextAt = Date.now() + gap;
  send(ctx.done.concat(r.text || []).join(' '), r.ms, x.length, end);
  if (silentRun >= PAUSE_FRAMES) {                       // người đọc đang nghỉ: chốt đoạn, đoạn sau tính từ tiếng kế tiếp
    ctx.done.push(r.text || '');
    second(x, r.text || '', end);
    ctx.hotwords = restHotwords();
    ctx.start = end; ctx.seg = -1;
    return;
  }
  if (x.length > MAX_SEG) {                              // đọc liền một hơi: chốt, đoạn sau lùi về chỗ nhỏ tiếng nhất vừa qua
    ctx.done.push(r.text || ''); second(x, r.text || '', end);   // (chữ ở chỗ nối có thể lặp lại — bộ chấm cho phép chữ thừa)
    ctx.hotwords = restHotwords();
    ctx.seg = quietest(end - 1.5 * SR, end - 0.5 * SR);
  }
  schedule();
}

// ---------------------------------------------------------------- tải mô hình (Cache Storage + tiến độ)
async function openCache(version) {
  if (typeof caches === 'undefined') return null;
  try {
    const name = CACHE_PREFIX + version;
    for (const k of await caches.keys()) if (k.startsWith(CACHE_PREFIX) && k !== name) caches.delete(k);
    return await caches.open(name);
  } catch (e) { return null; }
}

async function fetchBytes(url, size, onBytes) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status + ' ' + url), { code: 'network' });
  if (!res.body || !res.body.getReader) {
    const b = new Uint8Array(await res.arrayBuffer()); onBytes(b.length); return b;
  }
  const reader = res.body.getReader();
  let out = new Uint8Array(size || 1 << 20), n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (n + value.length > out.length) { const t = new Uint8Array(Math.max(out.length * 2, n + value.length)); t.set(out.subarray(0, n)); out = t; }
    out.set(value, n); n += value.length;
    onBytes(value.length);
  }
  return n === out.length ? out : out.slice(0, n);
}

// Một tệp trong manifest: {name, size, parts?:[{name,size}]} (tệp > 95 MB được chia phần, ghép lại ở đây).
// Có Cache Storage: luồng tải đổ thẳng vào cache (không giữ thêm bản sao trong bộ nhớ), rồi đọc ra một lần.
async function getPiece(cache, base, version, name, size, progress) {
  const key = new URL(name + '?v=' + version, base).href;
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit) {
        const b = new Uint8Array(await hit.arrayBuffer());
        if (b.length === size) { progress(size); return { bytes: b, cached: true }; }
        await cache.delete(key);
      }
    } catch (e) { /* đọc cache lỗi: tải lại */ }
  }
  if (cache && typeof TransformStream === 'function') {
    let ok = false;
    try {
      const res = await fetch(key, { cache: 'no-cache' });
      if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status + ' ' + name), { code: 'network' });
      const counter = new TransformStream({ transform(chunk, c) { progress(chunk.length); c.enqueue(chunk); } });
      await cache.put(key, new Response(res.body.pipeThrough(counter), { headers: { 'Content-Type': 'application/octet-stream' } }));
      ok = true;
    } catch (e) {
      if (e && e.code === 'network') throw e;
      if (e && e.name !== 'QuotaExceededError') throw Object.assign(new Error(String(e && e.message || e)), { code: 'network' });
      // đầy bộ nhớ: tải thẳng không cache
    }
    if (ok) {
      const hit = await cache.match(key);
      const b = hit ? new Uint8Array(await hit.arrayBuffer()) : null;
      if (b && b.length === size) return { bytes: b, cached: false };
      try { await cache.delete(key); } catch (e) { /* bỏ qua */ }
      throw Object.assign(new Error(`tải thiếu ${name}: ${b ? b.length : 0}/${size}`), { code: 'network' });
    }
  }
  const bytes = await fetchBytes(key, size, progress);
  if (bytes.length !== size) throw Object.assign(new Error(`tải thiếu ${name}: ${bytes.length}/${size}`), { code: 'network' });
  return { bytes, cached: false };
}

async function getFile(cache, base, version, f, progress) {
  if (!f.parts || !f.parts.length) return getPiece(cache, base, version, f.name, f.size, progress);
  const bytes = new Uint8Array(f.size);
  let o = 0, cached = true;
  for (const p of f.parts) {
    const r = await getPiece(cache, base, version, p.name, p.size, progress);
    bytes.set(r.bytes, o); o += r.bytes.length; cached = cached && r.cached;
  }
  if (o !== f.size) throw Object.assign(new Error('ghép sai kích thước ' + f.name), { code: 'network' });
  return { bytes, cached };
}

let loading = false;
async function load(msg) {
  if (engine || loading) { if (engine) postMessage(readyMsg); return; }
  loading = true;
  const t0 = Date.now();
  const { base, manifest } = msg;
  opts = msg.opts || {};
  const totalBytes = manifest.files.reduce((s, f) => s + f.size, 0);
  let loaded = 0, lastPost = 0;
  const progress = (n) => {
    loaded += n;
    const now = Date.now();
    if (now - lastPost > 120 || loaded >= totalBytes) { lastPost = now; postMessage({ type: 'progress', loaded, total: totalBytes }); }
  };
  postMessage({ type: 'progress', loaded: 0, total: totalBytes });
  let files = {}, allCached = true;
  try {
    const cache = await openCache(manifest.version);
    // tải lần lượt (đỡ tốn bộ nhớ đỉnh hơn tải song song)
    for (const f of manifest.files) {
      const r = await getFile(cache, base, manifest.version, f, progress);
      files[f.name] = r.bytes; allCached = allCached && r.cached;
    }
  } catch (e) {
    loading = false; files = null;
    postMessage({ type: 'load-error', code: e.code || 'network', message: String(e && e.message || e) });
    return;
  }
  try {
    // phần JS của module cũng lấy từ cache (qua Blob URL) để lần sau không cần mạng
    const glue = files['chonoi-asr.js']; files['chonoi-asr.js'] = null;
    const glueUrl = URL.createObjectURL(new Blob([glue], { type: 'text/javascript' }));
    try { importScripts(glueUrl); } finally { URL.revokeObjectURL(glueUrl); }
    const wasmBinary = files['chonoi-asr.wasm']; files['chonoi-asr.wasm'] = null;
    const Module = await createChoNoiAsr({ wasmBinary, print() {}, printErr(t) { if (opts.debug) console.warn('[asr]', t); } });
    engine = ChoNoiAsrCore.createEngine(Module, files, { method: opts.method || 'modified_beam_search', hotwordsScore: opts.hotwordsScore || 2.0 });
    files = null;
    const b = ChoNoiAsrCore.benchmark(engine, 3);
    readyMsg = { type: 'ready', rtf: +b.rtf.toFixed(3), benchMs: Math.round(b.ms), loadMs: Date.now() - t0, heapMB: Math.round(engine.heapBytes() / 1048576), cached: allCached };
    loading = false;
    postMessage(readyMsg);
  } catch (e) {
    loading = false; engine = null;
    postMessage({ type: 'load-error', code: 'init', message: String(e && e.message || e) });
  }
}
let readyMsg = null;

function reset() {
  clearTimeout(timer); timer = 0;
  ctx = null; speaking = false; voicedRun = 0; silentRun = 0; frameLen = 0;
}

onmessage = (e) => {
  const m = e.data;
  if (m.type === 'audio') {
    push(m.samples); vad(m.samples);
    schedule();
  } else if (m.type === 'context') {
    clearTimeout(timer); timer = 0;
    if (!m.id) { ctx = null; return; }
    ctx = { id: m.id, hotwords: m.hotwords || '', full: m.hotwords || '', start: total, seg: -1, done: [], decodedTo: total, lastText: '' };
    // đang nói dở lúc câu mới bắt đầu: tính từ đây (lùi chút cho khỏi mất âm đầu)
    if (speaking && silentRun < PAUSE_FRAMES) ctx.seg = Math.max(0, total - Math.round(0.15 * SR));
    nextAt = 0;
    schedule();
  } else if (m.type === 'hint') {
    // tới sau khi đoạn trước đã chốt thì cập nhật luôn gợi ý cho đoạn kế
    if (ctx && ctx.id === m.id) { ctx.hint = m.hotwords; if (ctx.done.length) ctx.hotwords = restHotwords(); }
  } else if (m.type === 'reset') {
    reset();
  } else if (m.type === 'load') {
    load(m);
  }
};

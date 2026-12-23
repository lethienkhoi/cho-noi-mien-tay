// Đo độ trễ của ĐÚNG src/speech/asr-worker.js với đồng hồ ảo: giải mã thật, thời gian giải mã nhân --slow (giả lập iPhone).
//   node dev/tools/asr_latency.cjs --wavs <thư mục> [--worker f.js] [--core f.js] [--slow 4]
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..'), A = path.join(ROOT, 'assets/asr');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const Core = require(path.resolve(arg('core', path.join(ROOT, 'src/speech/asr-core.js')))), slow = +arg('slow', 4), dir = arg('wavs');
(async () => {
  const M = await import(path.join(ROOT, 'src/speech/matcher.js'));
  const Module = await require(path.join(A, 'chonoi-asr.js'))({ wasmBinary: fs.readFileSync(path.join(A, 'chonoi-asr.wasm')), print() {}, printErr() {} });
  const files = {}; for (const n of Core.MODEL_FILES) files[n] = new Uint8Array(fs.readFileSync(path.join(A, n)));
  const real = Core.createEngine(Module, files, { method: 'modified_beam_search', hotwordsScore: 2 });
  const labels = JSON.parse(fs.readFileSync(path.join(dir, 'labels.json')));
  const src = fs.readFileSync(arg('worker', path.join(ROOT, 'src/speech/asr-worker.js')), 'utf8') + '\nglobalThis.__set=(e)=>{engine=e};';
  const stat = {}; let maxMs = 0;
  for (const [fn, l] of Object.entries(labels)) {
    const b = fs.readFileSync(path.join(dir, fn)), pcm = new Int16Array(b.buffer.slice(b.byteOffset + 44)), x = Float32Array.from(pcm, (v) => v / 32768);
    let now = 0, tm = null, hit = -1, hint = null; const tr = new M.PhraseTracker(l); const box = { importScripts() {}, console, Float32Array, Math, Object, Date: { now: () => now }, ChoNoiAsrCore: Core,
      setTimeout: (f, w) => { tm = { f, at: now + w }; return 1; }, clearTimeout: () => { tm = null; },
      postMessage: (m) => { if (m.type === 'result' && hit < 0) { const c = tr.count; if (tr.update(M.normalizeWords(m.text)).matched) hit = now; else if (tr.count !== c) hint = tr.missing().map(Core.hotwordText).join('/'); } } };
    vm.createContext(box); vm.runInContext(src, box);
    box.__set({ decode(s, h) { const r = real.decode(s, h); now += r.ms * slow; maxMs = Math.max(maxMs, r.ms * slow); return r; } });
    box.onmessage({ data: { type: 'context', id: 1, hotwords: Core.phraseHotwords(l), maxSec: 20 } });
    const N = 640; let i = 0;
    const pad = x.length + 16000 * 1.5;
    while (i < pad || (tm && tm.at < pad / 16 + 4000)) {
      const at = i < pad ? (i + N) / 16 : Infinity;
      if (tm && Math.max(tm.at, now) < at) { const t = tm; tm = null; now = Math.max(now, t.at); t.f(); if (hint !== null) { const h = hint; hint = null; box.onmessage({ data: { type: 'hint', id: 1, hotwords: h } }); } }
      else if (i < pad) { now = Math.max(now, at); const c = new Float32Array(N); c.set(x.subarray(Math.min(i, x.length), i + N)); i += N; box.onmessage({ data: { type: 'audio', samples: c } }); }
      else break;
      if (hit >= 0) break;
    }
    const n = M.normalizeWords(l.chinhTa).length, k = n <= 3 ? '1' : n <= 6 ? '2' : n <= 9 ? '3' : n <= 13 ? '4' : '5';
    const s = stat[k] = stat[k] || { n: 0, ok: 0, lag: [] }; s.n++; if (hit >= 0) { s.ok++; s.lag.push(hit - l.end * 1000); }
    else if (process.argv.includes('-v')) console.log('trượt:', l.chinhTa);
  }
  for (const k in stat) { const s = stat[k]; s.lag.sort((a, b) => a - b); console.log(`mức ${k}: qua ${s.ok}/${s.n}, trễ sau khi đọc xong: giữa ${Math.round(s.lag[s.lag.length >> 1])} ms, tệ nhất ${Math.round(s.lag[s.lag.length - 1])} ms`); }
  console.log('một lượt giải mã lâu nhất', Math.round(maxMs), 'ms (đã nhân', slow + ')');
})();

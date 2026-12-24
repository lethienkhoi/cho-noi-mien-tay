// Test bộ chấm câu (B4). Chạy: node --test dev/tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  normalizeWords, wordDistance, matchPhrase, matchProgress, PhraseTracker, TranscriptCursor,
} from '../../src/speech/matcher.js';

const DATA = JSON.parse(readFileSync(fileURLToPath(new URL('./fixture_phrases.json', import.meta.url)), 'utf8'));
const LIVE = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/phrases.json', import.meta.url)), 'utf8'));
const P = Object.fromEntries(DATA.phrases.map((p) => [p.id, p]));
const m = (text, id) => matchPhrase(normalizeWords(text), P[id]);

test('chuẩn hoá: NFC, chữ thường, bỏ dấu câu, gộp khoảng trắng, số thành chữ', () => {
  const nfd = 'Bún riêu'.normalize('NFD');
  assert.deepEqual(normalizeWords(`  ${nfd},  CUA!! `), ['bún', 'riêu', 'cua']);
  assert.deepEqual(normalizeWords('ốp-la... ăn 1 lần'), ['ốp', 'la', 'ăn', 'một', 'lần']);
  assert.deepEqual(normalizeWords(''), []);
});

test('1. đọc chính tả câu ngắn', () => {
  const r = m('bún riêu', 2);
  assert.equal(r.matched, true); assert.equal(r.dialect, false);
});

test('2. đọc phiên âm → chuẩn miền Tây', () => {
  const r = m('búng giêu', 2);
  assert.equal(r.matched, true); assert.equal(r.dialect, true);
});

test('3. câu dài đọc chính tả, có dấu câu và hoa thường', () => {
  const r = m('Con cá rô bỏ trong rổ. Rổ rách, cá rô ra rạch!', 16);
  assert.equal(r.matched, true); assert.equal(r.dialect, false);
});

test('4. câu dài đọc phiên âm', () => {
  const r = m('gụ ga gồi góc ga ly gáng dô mộc ly gồi dìa', 17);
  assert.equal(r.matched, true); assert.equal(r.dialect, true);
});

test('5. trộn chính tả và phiên âm từng chữ', () => {
  const r = m('vịt dìa rồi dịch vô vườn rau', 15);
  assert.equal(r.matched, true); assert.equal(r.dialect, true);
});

test('6. thiếu chữ → không qua', () => {
  assert.equal(m('cơm tấm sườn', 7).matched, false);
  assert.equal(m('cà phê sữa đá liền', 8).matched, false);
});

test('7. thừa chữ trước và sau → vẫn qua', () => {
  const r = m('ờ ờ cho tui sầu riêng nha cô', 4);
  assert.equal(r.matched, true); assert.equal(r.start, 4);
});

test('8. đọc trật rồi đọc tiếp / chen chữ lạ giữa câu → vẫn qua (2026-11-18, theo Khôi)', () => {
  assert.equal(m('bún ờ riêu', 2).matched, true);
  assert.equal(m('nước mía rẻ tề rẻ rề', 5).matched, true);       // trật "rẻ tề" rồi đọc lại
  assert.equal(m('nước mía ừm ừm gẻ gề', 5).matched, true);        // ngập ngừng rồi đọc tiếp
  assert.equal(m('nước mía ghẻ ghề', 5).matched, true);            // máy viết đúng chính tả gh
  assert.equal(m('nước mía ghẻ ghề', 5).dialect, true);
  assert.equal(m('nước mía', 5).matched, false);                   // thiếu chữ vẫn không qua
  assert.equal(matchProgress(normalizeWords('nước mía ờ ờ rẻ'), P[5]), 3);
});

test('8b. chen quá nhiều chữ lạ → không qua', () => {
  assert.equal(m('bún a b c d e f g h i riêu', 2).matched, false);
});

test('9–11. câu ngắn: lệch một chữ gần đúng thì qua, sai hẳn thì không', () => {
  for (const [t, id] of [['rau muốm', 3], ['sầu riếng', 4], ['cá rồ', 1], ['lau muống', 3]]) assert.equal(m(t, id).matched, true, t);
  assert.equal(m('cơm tấm sường bì', 7).matched, true);
  assert.equal(m('bánh tét lá cẫm', 6).matched, true);
  for (const [t, id] of [['cá lóc', 1], ['sầu đời', 4], ['rau răm', 3], ['bún mắm', 2]]) assert.equal(m(t, id).matched, false, t);
});

test('9b. câu dài máy nghe sót 1–2 chữ vẫn qua, bỏ nửa câu thì không', () => {
  assert.equal(m('Con cá rô bỏ trong rổ rổ rách cá ra rạch', 16).matched, true);
  assert.equal(m('Con cá rô bỏ trong rổ', 16).matched, false);
});

test('12. đảo thứ tự hai chữ → không qua', () => {
  assert.equal(m('riêu bún', 2).matched, false);
  assert.equal(m('nước mía rề rẻ', 5).matched, false);
  assert.equal(m('cà phê đá sữa vô liền', 8).matched, false);
});

test('12b. sai một chữ trong câu dài → không qua', () => {
  assert.equal(m('nước mía rẻ rề', 5).matched, true);
  assert.equal(m('nước cam rẻ rề', 5).matched, false);
});

test('13. dialect chỉ khi chữ nghe gần dạng phiên âm hơn', () => {
  assert.equal(m('rau muốn', 3).dialect, true);   // muốn = dạng phiên âm
  assert.equal(m('rau muống', 3).dialect, false);
  assert.equal(m('cá rô', 1).dialect, false);
});

test('14. câu khác hẳn → không qua', () => {
  assert.equal(m('hủ tiếu ngon quá trời', 2).matched, false);
  assert.equal(m('', 2).matched, false);
});

test('15. tô dần: số chữ đầu câu đã đọc đúng', () => {
  assert.equal(matchProgress(normalizeWords('cơm tấm'), P[7]), 2);
  assert.equal(matchProgress(normalizeWords('ừ cơm tấm sừng'), P[7]), 3);
  assert.equal(matchProgress(normalizeWords('trời ơi'), P[7]), 0);
  assert.equal(matchProgress(normalizeWords('cơm tấm sườn bì'), P[7]), 4);
});

test('16. con trỏ: transcript câu trước không được tính (result đã final)', () => {
  const c = new TranscriptCursor();
  c.setResults([{ transcript: 'búng giêu', isFinal: true }]);
  c.mark();                                   // câu mới bắt đầu
  assert.deepEqual(c.words(), []);
  assert.equal(matchPhrase(c.words(), P[2]).matched, false);
  c.setResults([{ transcript: 'búng giêu', isFinal: true }, { transcript: 'cá gô', isFinal: false }]);
  assert.deepEqual(c.words(), ['cá', 'gô']);
});

test('17. con trỏ: result tạm thời đang dở → chỉ lấy chữ mới thêm', () => {
  const c = new TranscriptCursor();
  c.setResults([{ transcript: 'bún riêu', isFinal: false }]);
  c.mark();
  c.setResults([{ transcript: 'bún riêu bún', isFinal: false }]);
  assert.equal(matchPhrase(c.words(), P[2]).matched, false); // "bún riêu" cũ không được tính lại
  c.setResults([{ transcript: 'bún riêu bún riêu', isFinal: true }]);
  assert.equal(matchPhrase(c.words(), P[2]).matched, true);
});

test('18. con trỏ: phiên khởi động lại giữ chữ của câu hiện tại', () => {
  const c = new TranscriptCursor();
  c.setResults([{ transcript: 'cá rô', isFinal: true }]);
  c.mark();
  c.setResults([{ transcript: 'cá rô', isFinal: true }, { transcript: 'cơm tấm', isFinal: true }]);
  c.newSession();
  c.setResults([{ transcript: 'sừng bì', isFinal: false }]);
  assert.deepEqual(c.words(), ['cơm', 'tấm', 'sừng', 'bì']);
  assert.deepEqual(matchPhrase(c.words(), P[7]), { matched: true, dialect: true, start: 0, length: 4 });
  c.mark(); // câu kế: bỏ hết
  assert.deepEqual(c.words(), []);
});

test('19. mọi câu trong data khớp được cả 2 dạng', () => {
  assert.ok(LIVE.phrases.length >= 1062);
  for (const p of LIVE.phrases) {
    const a = matchPhrase(normalizeWords(p.chinhTa), p), b = matchPhrase(normalizeWords(p.phienAm), p);
    assert.equal(a.matched, true, p.chinhTa); assert.equal(a.dialect, false, p.chinhTa);
    assert.equal(b.matched, true, p.phienAm); assert.equal(b.dialect, p.chinhTa !== p.phienAm, p.phienAm);
  }
});

test('20. đọc giọng miền Tây ở câu ghi đúng chính tả vẫn qua và được thưởng', () => {
  const p = { chinhTa: 'Rau muống xào tỏi ăn hết', phienAm: 'Rau muống xào tỏi ăn hết' };
  const r = matchPhrase(normalizeWords('gau muống xào tỏi ăng hếc'), p);
  assert.equal(r.matched, true); assert.equal(r.dialect, true);
  assert.equal(matchPhrase(normalizeWords('bông muống xào tỏi ăn hết'), p).matched, false);
});

test('21. bộ chọn câu: 60 ván liền không lặp câu nào khi bộ bài còn', async () => {
  const mem = {}; globalThis.window = { localStorage: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } } };
  const { PhrasePicker } = await import('../../src/game/phrases.js');
  const seen = new Set();
  for (let g = 0; g < 60; g++) {                    // mỗi ván tạo bộ chọn mới = mở lại trang
    const pk = new PhrasePicker(LIVE.phrases);
    for (let i = 0; i < 7; i++) { const p = pk.pick(i * 200); assert.ok(!seen.has(p.id), 'lặp: ' + p.chinhTa); seen.add(p.id); }
  }
  assert.equal(seen.size, 420);
});

test('22. đọc tới đâu ghi nhận tới đó, chỉ đọc bù chữ còn thiếu', () => {
  const p = { chinhTa: 'Cá lóc nướng trui', phienAm: 'Cá lóc nướng trui' }, w = normalizeWords;
  let t = new PhraseTracker(p);
  t.update(w('cá lóc')); assert.deepEqual(t.got, [true, true, false, false]); assert.equal(t.matched, false);
  t.update(w('trui')); assert.deepEqual(t.got, [true, true, false, true]);      // máy viết lại, chữ cũ vẫn khoá
  assert.deepEqual(t.missing(), ['nướng']);
  t.update(w('nướng')); assert.equal(t.matched, true);
  t = new PhraseTracker(p); assert.equal(t.update(w('cá lóc trui nướng')).matched, true);   // bù chữ giữa ngay sau đó
  t = new PhraseTracker(p); assert.equal(t.update(w('cá cá cá cá')).matched, false);
  t = new PhraseTracker(LIVE.phrases.find((x) => x.chinhTa.startsWith('Chú Sáu ơi cho con ba tô')));
  t.update(w('chú sáu ơi cho con ba tô')); assert.equal(t.count, 7);
  for (const q of LIVE.phrases) assert.equal(new PhraseTracker(q).update(w(q.phienAm)).matched, true, q.phienAm);
});

test('23. vần miền Tây: mừi/mừ = mười, chúi = chuối, tíu = tiếu, chộn = trộn', () => {
  for (const [ct, pa, h] of [['Chơi năm mười', 'Chơi năm mừ', 'chơi năm mừi'], ['Chơi năm mười', 'Chơi năm mừ', 'chơi năm mừ'], ['Chuối nướng', 'Chúi nướng', 'chúi nướng'], ['Bánh tráng trộn', 'Bánh cháng chộn', 'bánh tráng chộn']]) {
    const r = matchPhrase(normalizeWords(h), { chinhTa: ct, phienAm: pa }); assert.equal(r.matched, true, h); assert.equal(r.dialect, true, h);
  }
});

test('24. nghe chệch âm gần, nuốt tiếng đuôi vẫn qua; đọc sai món thì rớt', () => {
  const go = (pa, ct, h) => new PhraseTracker({ chinhTa: ct, phienAm: pa }).update(normalizeWords(h)).matched;
  assert.equal(go('Mua cá hú dìa', 'Mua cá hú về', 'mua cá hú rìa'), true);
  assert.equal(go('Bánh dừa nướng nghen', 'Bánh dừa nướng nghen', 'bánh dừa nướng'), true);
  assert.equal(go('Ai bánh pía hông', 'Ai bánh pía không', 'ai bánh tía hùng'), true);
  for (const [a, b, h] of [['Con cá gô bỏ dô gổ', 'Con cá rô bỏ vô rổ', 'con cá lóc bỏ trong nồi'], ['Dô ăn bánh bò', 'Vô ăn bánh bò', 'vô ăn bánh xèo'], ['Cà phê đá nè', 'Cà phê đá nè', 'cà phê sữa nè'], ['Lẩu cá linh nghen', 'Lẩu cá linh nghen', 'lẩu cua đồng nghen']]) assert.equal(go(a, b, h), false, h);
});

test('25. từ 1000 điểm câu dài dần, giây mỗi chữ rút dần', async () => {
  const { roundTime, wordRange } = await import('../../src/game/phrases.js');
  let w = 0, per = 9;
  for (const s of [1000, 1500, 2000, 2500, 3000, 4000, 6000]) {
    const hi = wordRange(s)[1], n = 12, t = roundTime({ phienAm: Array(n).fill('a').join(' ') }, 8, s) / n;
    assert.ok(hi >= w && t < per, String(s)); w = hi; per = t;
  }
  assert.deepEqual(wordRange(0), [2, 4]);
});

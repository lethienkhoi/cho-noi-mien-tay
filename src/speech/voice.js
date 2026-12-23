// Nối bộ nhận giọng với vòng chơi: mỗi câu mới đặt con trỏ transcript, chấm trên kết quả tạm thời,
// khớp là gọi game.onPhraseMatched(roundId, {dialect}) ngay (không chờ kết quả cuối).
import { TranscriptCursor, PhraseTracker, matchPhrase } from './matcher.js?v=bda44ecb';

export class VoiceControl {
  constructor({ game, speech, panel }) {
    this.game = game; this.speech = speech; this.panel = panel;
    this.cursor = new TranscriptCursor();
    this.roundId = 0; this.phrase = null; this.done = false; this.prevPhraseId = null;

    game.addEventListener('round', (e) => {
      this.prevPhraseId = this.phrase ? this.phrase.id : null;
      this.roundId = e.detail.id; this.phrase = e.detail.phrase; this.done = false;
      this.track = new PhraseTracker(this.phrase); this.lastCount = 0;
      this.cursor.mark();
      panel.setHeard(''); panel.setGot([]);
    });
    speech.addEventListener('result', (e) => {
      this.cursor.setResults(e.detail.results);
      panel.pulseMic();
      this.evaluate();
    });
    speech.addEventListener('end', () => this.cursor.newSession());
  }

  evaluate() {
    const g = this.game;
    if (!this.phrase || this.done || g.state !== 'playing' || g.paused || !g.round || g.round.id !== this.roundId) return;
    const words = this.cursor.words();
    this.panel.setHeard(words.slice(-7).join(' '));
    // ghi nhận từng chữ: chữ đã đúng thì khoá, đọc bù chữ còn thiếu là qua
    const tr = this.track.update(words);
    let ok = tr.matched, dialect = tr.dialect;
    // iPhone hay viết lại kết quả tạm thời làm con trỏ lệch: thử khớp trên cả phiên, miễn không phải câu vừa đọc ở lượt trước
    if (!ok && this.phrase.id !== this.prevPhraseId) {
      const all = this.cursor.allWords(), m = matchPhrase(all.words, this.phrase);
      if (m.matched && m.start + m.length > all.mark) { ok = true; dialect = m.dialect; }
    }
    if (ok) { this.done = g.onPhraseMatched(this.roundId, { dialect }); return; }
    this.panel.setGot(tr.got);
    if (tr.count !== this.lastCount) {
      this.lastCount = tr.count;
      if (this.speech.setHint) this.speech.setHint(tr.missing());
    }
    if (g.notePartial) g.notePartial(this.roundId, tr.count);
  }
}

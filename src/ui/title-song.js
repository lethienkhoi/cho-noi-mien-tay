// Bài mở đầu: "Hồn Quê" (Linda), phát bằng trình phát nhúng CHÍNH THỨC của TikTok — không chép file nhạc vào game.
// Tài liệu: developers.tiktok.com/doc/embed-player. Mở ở màn bắt đầu, bấm chơi thì gỡ hẳn (micro không nghe nhầm tiếng hát).
// Trình duyệt chỉ cho phát tiếng sau cú chạm đầu tiên. TikTok không phát được sau 4 giây thì dùng nhạc tự soạn.
const ID = '7630845815073819924';
const ORIGIN = 'https://www.tiktok.com';

export class TitleSong {
  constructor(el, sfx) {
    this.el = el; this.sfx = sfx; this.frame = null; this.ready = false; this.want = false; this.timer = 0;
    this.off = !!navigator.webdriver && !/[?&]tt=1/.test(location.search);        // bài kiểm tự động: không gọi ra mạng ngoài
    window.addEventListener('message', (e) => {
      if (e.origin !== ORIGIN || !this.frame || e.source !== this.frame.contentWindow) return;
      const m = e.data; if (!m || !m['x-tiktok-player']) return;
      if (m.type === 'onPlayerReady') { this.ready = true; if (this.want) this.go(); }
      else if (m.type === 'onMute' || m.type === 'onStateChange') {
        if (m.type === 'onMute') this.muted = !!m.value; else this.playing = m.value === 1 || m.value === 3;
        const on = this.playing && this.muted === false;     // TikTok tự chạy nhưng câm cho tới cú chạm đầu tiên
        this.audible = on; if (on) clearTimeout(this.timer);
        this.sfx.setHold(on || (this.want && !this.gaveUp)); this.el.classList.toggle('is-on', on);
      } else if (m.type === 'onError' || m.type === 'onPlayerError') this.fallback();
    });
    sfx.onMode((m) => { if (this.ready) this.send(m === 'all' ? 'unMute' : 'mute'); });
  }
  send(type, value) { try { this.frame.contentWindow.postMessage({ type, value, 'x-tiktok-player': true }, ORIGIN); } catch (e) { /* khung chưa sẵn */ } }
  go() { if (this.sfx.mode === 'all') { this.send('unMute'); this.send('play'); } }
  open(play) {
    if (this.off || this.frame) return;
    const f = this.frame = document.createElement('iframe');
    f.title = 'Hồn Quê — Linda (TikTok)'; f.allow = 'autoplay; encrypted-media';
    f.src = `${ORIGIN}/player/v1/${ID}?autoplay=1&loop=1&controls=0&progress_bar=0&play_button=1&volume_control=0&fullscreen_button=0&timestamp=0&music_info=0&description=0&rel=0&native_context_menu=0&closed_caption=0`;
    this.el.querySelector('.song-box').appendChild(f); this.el.hidden = false;
    if (play) this.play();
  }
  play() {
    if (this.off || !this.frame) return;
    this.want = true; this.gaveUp = false; this.sfx.setHold(true);
    if (this.ready) this.go();
    clearTimeout(this.timer); this.timer = setTimeout(() => { if (!this.audible) this.fallback(); }, 4000);
  }
  fallback() { this.gaveUp = true; this.sfx.setHold(false); }
  close() {
    clearTimeout(this.timer); this.want = this.ready = this.playing = this.audible = this.gaveUp = false; this.muted = undefined;
    if (this.frame) { this.frame.remove(); this.frame = null; }
    this.el.hidden = true; this.el.classList.remove('is-on'); this.sfx.setHold(false);
  }
}

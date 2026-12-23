// Nạp sprite SVG (assets/sprites) thành Image rồi "nướng" sẵn ra canvas bitmap đúng độ phân giải màn.
// Lý do: drawImage từ SVG mỗi khung hình buộc trình duyệt raster lại vector + filter blur (rất chậm trên Safari iOS);
// nướng một lần thì mỗi khung chỉ còn là chép bitmap -> giữ 60fps trên máy tầm trung.

const SPRITE_DIR = 'assets/sprites/';
const VER = new URL(import.meta.url).search;

export class Assets {
  constructor() {
    this.manifest = null;
    this.images = new Map();   // tên -> HTMLImageElement
    this.baked = new Map();    // tên -> { canvas, k }  (k = số pixel bitmap trên 1u vẽ)
    this.failed = [];
  }

  async loadManifest() {
    const res = await fetch(SPRITE_DIR + 'manifest.json' + VER);
    if (!res.ok) throw new Error('manifest ' + res.status);
    this.manifest = await res.json();
    return this.manifest;
  }

  meta(name) { return this.manifest && this.manifest.sprites[name]; }
  url(name) { const m = this.meta(name); return m ? SPRITE_DIR + m.file + VER : ''; }

  // Nạp một hình, thử lại tối đa 4 lần. (2026-12-24: Android trong Instagram rớt 1 hình là hiện bảng lỗi.
  // Dựa vào onload, không dùng img.decode(): decode() trên WebView Android hay báo lỗi giả với SVG khi máy bận.)
  loadOne(name) {
    const m = this.meta(name);
    if (!m) return Promise.reject(new Error('không có trong manifest'));
    const go = (n) => new Promise((ok, bad) => {
      const img = new Image(), t = setTimeout(() => bad(new Error('chờ lâu')), 12000);
      img.onload = () => { clearTimeout(t); ok(img); };
      img.onerror = () => { clearTimeout(t); bad(new Error('lỗi tải')); };
      img.src = SPRITE_DIR + m.file + VER + (n ? (VER ? '&' : '?') + 'r=' + n : '');
    }).catch((e) => { if (n >= 3) throw e; return new Promise((r) => setTimeout(r, 300 * (n + 1))).then(() => go(n + 1)); });
    return go(0).then((img) => { this.images.set(name, img); return img; });
  }
  // Nạp danh sách, mỗi lúc 6 hình cho mạng yếu đỡ rớt; không ném lỗi, trả tên hình nạp hỏng.
  async loadImages(names, onProgress) {
    let done = 0, i = 0;
    const work = async () => {
      while (i < names.length) {
        const name = names[i++];
        try { await this.loadOne(name); } catch (e) { this.failed.push(name); }
        done++; if (onProgress) onProgress(done / names.length);
      }
    };
    await Promise.all(Array.from({ length: 6 }, work));
    return this.failed.slice();
  }

  // Nướng sprite ở mật độ k (pixel bitmap / 1u). Nướng lại khi k đổi (xoay màn, đổi cỡ cửa sổ).
  bake(name, k) {
    const cur = this.baked.get(name);
    if (cur && Math.abs(cur.k - k) < 0.01) return cur;
    const img = this.images.get(name), m = this.meta(name);
    if (!img || !m) return null;
    const cw = Math.max(1, Math.ceil(m.w * k)), ch = Math.max(1, Math.ceil(m.h * k));
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const g = c.getContext('2d');
    try { g.drawImage(img, 0, 0, cw, ch); }
    catch (e) { return null; }
    const out = { canvas: c, k, m };
    this.baked.set(name, out);
    return out;
  }

  get(name) { return this.baked.get(name) || null; }
}

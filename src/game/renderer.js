// Vẽ cảnh bằng Canvas 2D từ sprite đã nướng sẵn (xem assets.js).
// Toạ độ thế giới: đơn vị u (khung thiết kế rộng 390u như keyframe), chiều cao = chiều cao màn / tỉ lệ.
import { CONFIG } from '../config.js?v=910d7a06';

const DEG = Math.PI / 180;

// mật độ nướng tối đa theo nhóm sprite (= cỡ vẽ lớn nhất trong game, B5: ghe nhỏ chạy ngang)
function maxScale(name, man) {
  if (name.startsWith('hero_boat') || name.startsWith('veh_')) {
    const minW = Math.min(...man.vehicles.map((v) => (man.sprites[v.play || v.sprite] || { w: 234 }).w));
    return (Math.max(...CONFIG.HERO_WS) / minW) * 1.0;
  }
  if (name.startsWith('stall_') || /_(normal|shock|yell)$/.test(name)) return (CONFIG.STALL_W / 281) * 1.05;
  if (name === 'hero_scream' || name === 'nonla') return 0.5;
  if (name === 'bowl' || name === 'fish' || name === 'durian') return 0.8;
  return 1;
}

const OUT = '#2a2420';
const easeOutBack = (k) => { const c = 1.9; k = Math.min(1, Math.max(0, k)) - 1; return 1 + (c + 1) * k * k * k + c * k * k; };

export class Renderer {
  constructor(canvas, assets, game) {
    this.cv = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.assets = assets; this.game = game;
    this.unit = 1; this.dpr = 1; this.W = CONFIG.DESIGN_W; this.H = 844;
    this.names = [];
    this.uiTop = 100; this.uiBottom = 680; // mép dưới HUD / mép trên khung chữ (u), main.js đo
    this.fps = 60; this._fpsAcc = 0; this._fpsN = 0;
    this.initScenery();
  }

  setSprites(names) { this.names = names; }

  // gọi khi đổi cỡ khung. Trả về true nếu cần nướng lại.
  resize(cssW, cssH) {
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.MAX_DPR);
    this.cssW = cssW; this.cssH = cssH;
    this.unit = cssW / CONFIG.DESIGN_W; this.dpr = dpr;
    this.H = cssH / this.unit;
    this.game.viewH = this.H;
    this.cv.width = Math.max(1, Math.round(cssW * dpr));
    this.cv.height = Math.max(1, Math.round(cssH * dpr));
    this.cv.style.width = cssW + 'px'; this.cv.style.height = cssH + 'px';
    if (this.game.stall && this.game.state === 'playing') this.game.placeStall();
  }

  bakeAll() {
    const k0 = this.unit * this.dpr;
    for (const n of this.names) this.assets.bake(n, k0 * maxScale(n, this.assets.manifest));
  }

  initScenery() {
    const R = Math.random;
    this.streaks = Array.from({ length: CONFIG.WATER_STREAKS }, () => ({ x: R() * 420, t: R() ** 1.3 }));
    this.twinkles = Array.from({ length: 16 }, () => ({ x: R() * 390, t: R(), ph: R() * 6 }));
    this.far = [0, 1, 2, 3].map((i) => ({ name: 'far_' + i, x: 390 * (0.05 + i * 0.29), flip: i % 2 === 0, dy: (i % 2) * 7 }));
    this.mid = [0, 1].map((i) => ({ name: 'mid_' + i, x: 390 * (0.2 + i * 0.62), flip: i === 1 }));
    this.fg = [{ name: 'fg_hyacinth', x: 330, fb: 214 }, { name: 'fg_hyacinth', x: 20, fb: 168 }];
    this.clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 105 + R() * 40, y: 74 + (i * 37) % 78, s: 0.6 + (i % 3) * 0.28 }));
    this.birds = [0, 1, 2].map((i) => ({ x: 420 + i * 26, y: 128 + (i % 2) * 13 + i * 4, ph: i * 1.3 }));
    this.stars = Array.from({ length: 46 }, () => ({ x: R() * 390, y: R() * 185, r: 0.5 + R() * 1.1, ph: R() * 6 }));
    this.lotus = [{ x: 60, dy: 92 }, { x: 300, dy: 138 }, { x: 520, dy: 76 }];
    this.ducks = { x: 250, dy: 56 };
    this.leap = { t: -3, x: 230 };
    this.bankX = { far: 0, near: 0 };
    this.fx = []; this.floats = []; this.banner = null;
    this.scene = 0; this.prevScene = 0; this.sceneT = 9; this.sky = new Map(); this.tinted = new Map();
  }

  // ---------------------------------------------------------------- cảnh theo giờ (nướng sẵn mỗi cảnh một lần)
  skyCanvas(i) {
    const key = i + ':' + this.cv.height;
    if (this.sky.has(key)) return this.sky.get(key);
    for (const k of this.sky.keys()) if (!k.endsWith(':' + this.cv.height)) this.sky.delete(k);
    const S = CONFIG.SCENES[i], HZ = CONFIG.HORIZON, W = this.W, H = this.H, q = Math.min(1.5, this.unit * this.dpr);
    const cv = document.createElement('canvas'); cv.width = Math.ceil(W * q); cv.height = Math.ceil(H * q);
    const c = cv.getContext('2d'); c.scale(q, q);
    const grad = (y0, y1, cols, at) => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, j) => g.addColorStop(at[j], k)); return g; };
    c.fillStyle = grad(0, HZ, S.sky, [0, 0.42, 0.8, 1]); c.fillRect(0, 0, W, HZ + 1);
    const [sx, sy, sr, sc, sg] = S.sun;
    const halo = (r, a) => { const g = c.createRadialGradient(sx, sy, sr * 0.6, sx, sy, r); g.addColorStop(0, sg + a); g.addColorStop(1, sg + '00'); c.fillStyle = g; c.fillRect(0, 0, W, HZ); };
    halo(185, '99'); halo(80, 'cc');
    c.fillStyle = sc; c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fill();
    if (S.night === 1) { c.fillStyle = 'rgba(190,196,190,.5)'; for (const [x, y, r] of [[-8, -6, 5], [7, 4, 7], [-4, 11, 3.5]]) { c.beginPath(); c.arc(sx + x, sy + y, r, 0, 7); c.fill(); } }
    c.fillStyle = grad(HZ, H, S.water, [0, 0.14, 0.5, 1]); c.fillRect(0, HZ, W, H - HZ);
    // vệt nắng/trăng trên nước: các dải ngang rộng dần
    c.fillStyle = sc;
    for (let k = 0; k < 15; k++) {
      const y = HZ + 5 + k * k * 1.35 + k * 4, w = 13 + k * 5.5; c.globalAlpha = 0.72 - k * 0.043;
      c.beginPath(); c.ellipse(sx + Math.sin(k * 2.1) * (3 + k), y, w * (k % 2 ? 0.8 : 1), 1.3 + k * 0.24, 0, 0, 7); c.fill();
    }
    // vòm sóng dẹt kiểu hoạt hình
    for (let y = HZ + 26, k = 0; y < H; y += 17 + k * 2.6, k++) {
      const p = (y - HZ) / (H - HZ), w = 26 + p * 62;
      c.globalAlpha = 0.1; c.strokeStyle = '#ffffff'; c.lineWidth = 1.4 + p * 2.2; c.lineCap = 'round';
      for (let x = -w + ((k * 53) % w); x < W + w; x += w * 1.75) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w * 0.42, y - 5 - p * 6, x + w * 0.84, y); c.stroke(); }
    }
    this.sky.set(key, cv);
    return cv;
  }
  // dải bờ nhuộm màu theo cảnh
  tint(name, i, spec) {
    const b = this.assets.get(name); if (!b) return null;
    const key = name + ':' + i, hit = this.tinted.get(key);
    if (hit && hit.src === b) return hit.canvas;
    if (!spec[1]) { this.tinted.set(key, { src: b, canvas: b.canvas }); return b.canvas; }
    const cv = document.createElement('canvas'); cv.width = b.canvas.width; cv.height = b.canvas.height;
    const c = cv.getContext('2d'); c.drawImage(b.canvas, 0, 0);
    c.globalCompositeOperation = 'source-atop'; c.globalAlpha = spec[1]; c.fillStyle = spec[0]; c.fillRect(0, 0, cv.width, cv.height);
    this.tinted.set(key, { src: b, canvas: cv });
    // chỉ giữ cảnh đang dùng + cảnh trước cho nhẹ bộ nhớ (iPhone)
    for (const [k] of this.tinted) { const s = +k.split(':')[1]; if (s !== this.scene && s !== this.prevScene) this.tinted.delete(k); }
    return cv;
  }
  drawBackdrop(i, t) {
    const c = this.ctx, S = CONFIG.SCENES[i], HZ = CONFIG.HORIZON, W = this.W;
    c.drawImage(this.skyCanvas(i), 0, 0, W, this.H);
    const ga = c.globalAlpha;
    if (S.night > 0.5) {
      c.fillStyle = '#fff';
      for (const s of this.stars) { c.globalAlpha = ga * (S.night - 0.4) * (0.75 + 0.6 * Math.sin(t * 1.7 + s.ph)); c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); }
      c.globalAlpha = ga;
    }
    // mây cụm tròn
    c.fillStyle = S.night > 0.5 ? '#9a94c8' : '#ffffff';
    for (const k of this.clouds) {
      c.globalAlpha = ga * (S.night > 0.5 ? 0.22 : 0.86);
      const x = k.x, y = k.y, s = k.s;
      c.beginPath(); c.ellipse(x, y, 34 * s, 7 * s, 0, 0, 7); c.arc(x - 14 * s, y - 5 * s, 10 * s, 0, 7); c.arc(x + 2 * s, y - 11 * s, 14 * s, 0, 7); c.arc(x + 17 * s, y - 4 * s, 9 * s, 0, 7); c.fill();
    }
    c.globalAlpha = ga;
    for (const [name, off, spec] of [['bank_far', this.bankX.far, S.far], ['bank_near', this.bankX.near, S.tint]]) {
      const m = this.assets.meta(name), cv = this.tint(name, i, spec); if (!cv) continue;
      const y = HZ + (name === 'bank_far' ? -1 : 7) - m.oy;
      for (let x = -(off % m.w); x < W; x += m.w) {
        c.drawImage(cv, x, y, m.w + 0.5, m.h);
        if (name === 'bank_near') {                       // bóng bờ lật trên mặt nước
          c.save(); c.globalAlpha = ga * 0.2; c.translate(x, HZ + 7); c.scale(1, -0.36); c.drawImage(cv, 0, -m.oy, m.w + 0.5, m.h); c.restore();
        }
      }
      if (name === 'bank_near' && S.night > 0.3) this.lamps(off, m, ga * S.night);
    }
  }
  // đèn nhà sàn lúc tối
  lamps(off, m, a) {
    const c = this.ctx, HZ = CONFIG.HORIZON;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [lx, w] of [[184, 0], [345, 0], [539, 0], [686, 0], [860, 0]]) for (const base of [0, m.w]) {
      const x = lx + base - (off % m.w); if (x < -60 || x > this.W + 60) continue;
      const g = c.createRadialGradient(x, HZ - 34, 2, x, HZ - 34, 46); g.addColorStop(0, 'rgba(255,205,110,.85)'); g.addColorStop(1, 'rgba(255,160,60,0)');
      c.globalAlpha = a * 0.8; c.fillStyle = g; c.fillRect(x - 46, HZ - 80, 92, 92);
      c.globalAlpha = a * 0.35; c.fillStyle = '#ffc765'; for (let k = 0; k < 5; k++) c.fillRect(x - 9 + k + Math.sin(this.game.time * 2 + k) * 2, HZ + 12 + k * 7, 18 - k * 2, 2.4);
    }
    c.restore();
  }

  // ---------------------------------------------------------------- hiệu ứng: bọt nước, điểm bay, lên đời
  splash(x, y, n = 16, k = 1) {
    for (let i = 0; i < n; i++) { const a = Math.PI * (1.08 + 0.84 * Math.random()), v = (90 + Math.random() * 170) * k; this.fx.push({ kind: 'drop', x: x + (Math.random() - 0.5) * 46, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 3.6, t: 0, life: 0.55 + Math.random() * 0.35 }); }
    for (let i = 0; i < 2; i++) this.fx.push({ kind: 'ring', x, y: y + 6, r: 24 + i * 14, t: -i * 0.09, life: 0.7 });
  }
  onMatched(gained, dialect) {
    const h = this.game.heroPos;
    this.splash(h.x, h.y, 10, 0.8);
    if (dialect) { this.praise = { t: 0, gained }; return; }
    this.floats.push({ text: '+' + gained, x: h.x + 14, y: h.y - 178, t: 0, col: dialect ? '#ffd23f' : '#ffffff' });
  }
  onLand() { const h = this.game.heroPos; this.splash(h.x, h.y, 20, 1.05); this.squash = 0.32; }
  onTier(tier, name) {
    this.praise = null; this.banner = { t: 0, name };
    this.prevScene = this.scene; this.scene = Math.min(tier, CONFIG.SCENES.length - 1); this.sceneT = 0;
    const cols = ['#ffd23f', '#e8402a', '#3fd0c9', '#ff7ac6', '#7be36b', '#fff7e3'];
    for (let i = 0; i < 46; i++) this.fx.push({ kind: 'conf', x: this.W / 2 + (Math.random() - 0.5) * 120, y: 226, vx: (Math.random() - 0.5) * 420, vy: -130 - Math.random() * 260, r: 3 + Math.random() * 3.5, c: cols[i % 6], rot: Math.random() * 6, t: 0, life: 1.7 + Math.random() * 0.5 });
  }
  onCrash() { this.praise = null; this.banner = null; this.floats = []; }
  drawFx(dt) {
    const c = this.ctx;
    for (const p of this.fx) {
      p.t += dt; if (p.t < 0) continue;
      const k = p.t / p.life; if (k >= 1) continue;
      if (p.kind === 'ring') {
        c.globalAlpha = (1 - k) * 0.85; c.strokeStyle = '#fff'; c.lineWidth = 3.4 * (1 - k) + 0.6;
        c.beginPath(); c.ellipse(p.x, p.y, p.r + k * 46, (p.r + k * 46) * 0.2, 0, 0, 7); c.stroke();
      } else if (p.kind === 'drop') {
        p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        c.globalAlpha = 1; c.fillStyle = '#fff'; c.strokeStyle = OUT; c.lineWidth = 1.5;
        c.beginPath(); c.arc(p.x, p.y, p.r * (1 - k * 0.7), 0, 7); c.fill(); c.stroke();
      } else {
        p.vx *= 1 - 1.3 * dt; p.vy = p.vy * (1 - 1.1 * dt) + 330 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += 7 * dt;
        c.save(); c.globalAlpha = Math.min(1, (1 - k) * 3); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, Math.cos(p.rot * 1.7)); c.fillStyle = p.c; c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2); c.restore();
      }
    }
    c.globalAlpha = 1;
    if (this.fx.length) this.fx = this.fx.filter((p) => p.t < p.life);
    for (const f of this.floats) {
      f.t += dt; const k = f.t / 1.05; if (k >= 1) continue;
      c.save(); c.translate(f.x, f.y - 46 * (1 - (1 - k) ** 2)); const s = f.t < 0.2 ? easeOutBack(f.t / 0.2) : 1; c.scale(s, s);
      c.globalAlpha = Math.min(1, (1 - k) * 3); c.font = "800 34px 'Baloo 2', sans-serif"; c.textAlign = 'center'; c.lineJoin = 'round';
      c.lineWidth = 7; c.strokeStyle = OUT; c.strokeText(f.text, 0, 0); c.fillStyle = f.col; c.fillText(f.text, 0, 0); c.restore();
    }
    if (this.floats.length) this.floats = this.floats.filter((f) => f.t < 1.05);
  }
  // bầy vịt, sen, cá quẫy ở khoảng nước trước mặt
  get titleY() { return Math.min(this.H * 0.6, (this.titleFloor || this.H - 232) - 30); }
  drawLife(dt, drift, t) {
    const g = this.game, W = this.W, title = g.state === 'title', y0 = title ? this.titleY : g.laneY, low = title ? this.H : this.uiBottom - 26;
    for (const l of this.lotus) {
      l.x -= 42 * drift; if (l.x < -70) l.x += 660;
      const y = title ? y0 - 120 + l.dy * 0.9 : y0 + l.dy; if (y < low && !(title && Math.abs(l.x - W / 2) < 95)) this.spr('fg_lotus', l.x, y + Math.sin(t * 1.6 + l.dy) * 1.6, 0.92);
    }
    const d = this.ducks; d.x -= 25 * drift; if (d.x < -150) d.x = W + 60;
    const dy = y0 + d.dy;
    if (!title && dy < low) for (let i = 0; i < 4; i++) {
      const x = d.x + (i ? 24 + i * 25 : 0), b = Math.sin(t * 3.2 + i * 1.1);
      const c = this.ctx; c.globalAlpha = 0.55; c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + 12, dy + 5); c.lineTo(x + 30, dy + 8 + b); c.stroke(); c.globalAlpha = 1;
      this.spr(i ? 'duckling' : 'duck', x, dy + b * 1.1, 1, { flip: true, rot: b * 2.5 });
    }
    const f = this.leap; f.t += dt;
    if (f.t > 6.5) { f.t = 0; f.x = 150 + Math.random() * 200; }
    if (f.t >= 0 && f.t < 0.95 && !title && y0 + 92 < low) {
      const k = f.t / 0.95, x = f.x - k * 62, y = y0 + 88 - Math.sin(k * Math.PI) * 54;
      if (!f.s) { f.s = 1; this.fx.push({ kind: 'ring', x: f.x, y: y0 + 90, r: 8, t: 0, life: 0.6 }); }
      this.spr('fish', x, y, 0.62, { flip: true, rot: -48 + k * 96 });
    } else if (f.s) { f.s = 0; if (!title) this.splash(f.x - 62, y0 + 86, 6, 0.45); }
  }
  drawRays() {
    const b = this.banner; if (!b) return;
    const c = this.ctx, a = b.t > 1.75 ? Math.max(0, 1 - (b.t - 1.75) / 0.35) : 1, s = b.t < 0.28 ? easeOutBack(b.t / 0.28) : 1, cx = this.W / 2, cy = 226;
    c.save(); c.globalAlpha = a * 0.5; c.translate(cx, cy); c.rotate(b.t * 0.5); c.fillStyle = '#ffe58a';
    for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(-17, -150 * s); c.lineTo(17, -150 * s); c.fill(); }
    c.restore();
  }
  // chữ to giữa màn khi được thưởng giọng miền Tây
  drawPraise(dt) {
    const b = this.praise; if (!b) return;
    b.t += dt; const L = CONFIG.PRAISE_TIME; if (b.t >= L) { this.praise = null; return; }
    const c = this.ctx, inn = b.t < 0.3 ? easeOutBack(b.t / 0.3) : 1, a = b.t > L - 0.25 ? (L - b.t) / 0.25 : 1;
    const cx = this.W / 2, cy = 152;
    c.save(); c.globalAlpha = a; c.translate(cx, cy); c.scale(inn, inn); c.rotate((-5 + Math.sin(b.t * 16) * 1.6 * Math.max(0, 1 - b.t * 1.4)) * DEG);
    c.fillStyle = '#ffe58a'; c.save(); c.globalAlpha = a * 0.55; c.rotate(b.t * 0.7);
    for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.beginPath(); c.moveTo(0, 0); c.lineTo(-13, -172); c.lineTo(13, -172); c.fill(); }
    c.restore();
    c.textAlign = 'center'; c.lineJoin = 'round';
    const line = (t, y, px, col) => {
      c.font = `800 ${px}px 'Baloo 2', sans-serif`; c.lineWidth = 15; c.strokeStyle = OUT; c.strokeText(t, 0, y + 4); c.strokeText(t, 0, y);
      c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeText(t, 0, y); c.fillStyle = col; c.fillText(t, 0, y);
    };
    line('Miền Tây', -4, 66, '#e8402a'); line('rặt nha!', 54, 62, '#f2a51c');
    c.translate(146, 44); c.rotate(10 * DEG); c.fillStyle = '#0b7a4b'; c.strokeStyle = OUT; c.lineWidth = 3.4;
    c.beginPath(); c.arc(0, 0, 29, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = "800 20px 'Baloo 2', sans-serif"; c.fillText('+' + b.gained, 0, 7);
    c.restore();
  }
  drawBanner(dt) {
    const b = this.banner; if (!b) return;
    b.t += dt; if (b.t > 2.1) { this.banner = null; return; }
    const c = this.ctx, a = b.t > 1.75 ? 1 - (b.t - 1.75) / 0.35 : 1, s = b.t < 0.28 ? easeOutBack(b.t / 0.28) : 1;
    const cx = this.W / 2, cy = 226;
    c.save(); c.globalAlpha = a; c.translate(cx, cy); c.scale(s, s); c.rotate(-0.035); c.textAlign = 'center'; c.lineJoin = 'round';
    c.font = "800 30px 'Baloo 2', sans-serif"; const w = Math.max(190, Math.min(330, c.measureText(b.name).width + 56));
    c.fillStyle = '#a3271a'; c.strokeStyle = OUT; c.lineWidth = 3.4;              // hai đuôi băng rôn
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * (w / 2 - 14), -12); c.lineTo(d * (w / 2 + 20), -12); c.lineTo(d * (w / 2 + 9), 9); c.lineTo(d * (w / 2 + 20), 30); c.lineTo(d * (w / 2 - 14), 30); c.closePath(); c.fill(); c.stroke(); }
    c.fillStyle = '#e8402a'; c.beginPath(); c.roundRect(-w / 2, -25, w, 48, 9); c.fill(); c.stroke();
    c.lineWidth = 6; c.strokeText(b.name, 0, 9); c.fillStyle = '#fff'; c.fillText(b.name, 0, 9);
    c.font = "800 21px 'Baloo 2', sans-serif"; c.strokeText('LÊN ĐỜI!', 0, -34); c.fillStyle = '#ffd23f'; c.fillText('LÊN ĐỜI!', 0, -34);
    c.restore();
  }
  // bóng phản chiếu + bọt sóng quanh thân ghe
  wake(x, y, w, t, dir) {
    const c = this.ctx;
    c.save(); c.fillStyle = 'rgba(8,48,62,.26)'; c.beginPath(); c.ellipse(x, y + 5, w * 0.5, 6.5, 0, 0, 7); c.fill();
    c.strokeStyle = '#ffffff'; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.9 + i / 4) % 1, xx = x + dir * (w * 0.42 - k * w * 1.05), ln = 7 + k * 15;
      c.globalAlpha = 0.85 * Math.sin(Math.PI * k); c.lineWidth = 2.8 - k * 1.3;
      c.beginPath(); c.moveTo(xx - ln, y + 7 + i % 2 * 5); c.quadraticCurveTo(xx, y + 3 + i % 2 * 5, xx + ln, y + 7 + i % 2 * 5); c.stroke();
    }
    c.globalAlpha = 0.95; c.fillStyle = '#fff'; const nx = x + dir * w * 0.45;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(nx + dir * i * 4.5, y + 4 - Math.abs(Math.sin(t * 6 + i)) * 2.4, 3.6 - i * 0.8, 0, 7); c.fill(); }
    c.restore();
  }

  // ---------------------------------------------------------------- vẽ sprite
  // đặt GỐC toạ độ hàm vẽ (ox,oy trong manifest) tại (x,y)
  spr(name, x, y, s = 1, { flip = false, rot = 0, alpha = 1 } = {}) {
    const b = this.assets.get(name);
    if (!b) return false;
    const m = b.m, c = this.ctx;
    c.save();
    c.translate(x, y);
    if (rot) c.rotate(rot * DEG);
    c.scale(flip ? -s : s, s);
    if (alpha !== 1) c.globalAlpha *= alpha;
    c.drawImage(b.canvas, -m.ox, -m.oy, m.w, m.h);
    c.restore();
    return true;
  }

  // ---------------------------------------------------------------- khung hình
  frame(dt) {
    if (dt > 0) { this._fpsAcc += dt; this._fpsN++; if (this._fpsAcc > 0.5) { this.fps = this._fpsN / this._fpsAcc; this._fpsAcc = 0; this._fpsN = 0; } }
    const g = this.game, c = this.ctx, H = this.H, W = this.W, HZ = CONFIG.HORIZON;
    const live = !g.paused && !g.frozen;
    const t = g.time;
    c.setTransform(this.unit * this.dpr, 0, 0, this.unit * this.dpr, 0, 0);

    // rung màn khi đụng
    if (g.state === 'crash' && g.crash && g.crash.t < CONFIG.SHAKE_TIME) {
      const a = (1 - g.crash.t / CONFIG.SHAKE_TIME) * 8;
      c.translate(Math.sin(t * 90) * a, Math.cos(t * 77) * a * 0.6);
    }

    // nền theo giờ: trời, bờ sông trôi, nước; lên đời thì hoà sang cảnh kế
    const drift = live ? dt * g.driftFactor : 0;
    if (g.state === 'title' && this.scene) { this.prevScene = this.scene = 0; this.sceneT = 9; this.banner = null; }
    if (g.state === 'playing' && !g.passed && this.scene) { this.scene = 0; this.sceneT = 9; }
    this.bankX.far += CONFIG.DRIFT_BANK_FAR * drift; this.bankX.near += CONFIG.DRIFT_BANK_NEAR * drift;
    for (const k of this.clouds) { k.x -= CONFIG.DRIFT_CLOUD * k.s * drift; if (k.x < -45) k.x += W + 110; }
    c.fillStyle = CONFIG.SCENES[this.scene].water[3]; c.fillRect(-20, -20, W + 40, H + 40);
    this.sceneT += dt;
    if (this.sceneT < CONFIG.SCENE_FADE) {
      this.drawBackdrop(this.prevScene, t);
      c.globalAlpha = this.sceneT / CONFIG.SCENE_FADE; this.drawBackdrop(this.scene, t); c.globalAlpha = 1;
    } else this.drawBackdrop(this.scene, t);
    // cò bay
    if (CONFIG.SCENES[this.scene].night < 0.5) for (const b of this.birds) {
      b.x -= 17 * (live ? dt : 0); if (b.x < -40) b.x += W + 330;
      this.spr(Math.sin(t * 5 + b.ph) > 0 ? 'egret_up' : 'egret_dn', b.x, b.y + Math.sin(t * 5 + b.ph) * 2, 0.62, { flip: true });
    }

    // nước trôi
    c.lineCap = 'round';
    for (const s of this.streaks) {
      const y = HZ + 10 + s.t * (H - HZ - 20), rw = 8 + s.t * 40;
      s.x -= (14 + s.t * 120) * drift;
      if (s.x < -rw) { s.x = W + rw + Math.random() * 60; s.t = Math.random() ** 1.3; }
      c.globalAlpha = 0.22 + s.t * 0.22; c.strokeStyle = '#ffffff'; c.lineWidth = 1.2 + s.t * 2;
      c.beginPath(); c.moveTo(s.x - rw, y); c.quadraticCurveTo(s.x, y - 2 - s.t * 3, s.x + rw, y); c.stroke();
    }
    c.globalAlpha = 1;

    this.drawRays();
    // ghe xa, ghe trung (đã mờ sẵn)
    for (const b of this.far) {
      b.x -= CONFIG.DRIFT_FAR * drift; if (b.x < -40) b.x += W + 80;
      this.spr(b.name, b.x, HZ + 22 + b.dy + Math.sin(t * 1.3 + b.x) * 0.6, 1, { flip: b.flip });
    }
    for (const b of this.mid) {
      b.x -= CONFIG.DRIFT_MID * drift; if (b.x < -60) b.x += W + 120;
      this.spr(b.name, b.x, HZ + 62 + Math.sin(t * 1.5 + b.x) * 0.9, 0.95, { flip: b.flip }); // nhỏ hơn ghe trên làn cho rõ xa gần
    }

    // lấp lánh
    for (const s of this.twinkles) {
      const y = HZ + 20 + s.t * (H - HZ - 60);
      const a = Math.max(0, Math.sin(t * 2.4 + s.ph));
      if (a < 0.05) continue;
      const r = (2 + s.t * 4) * a;
      c.globalAlpha = 0.85 * a; c.fillStyle = '#ffffff';
      c.beginPath(); c.moveTo(s.x, y - r * 2); c.lineTo(s.x + r * 0.5, y - r * 0.5); c.lineTo(s.x + r * 2, y); c.lineTo(s.x + r * 0.5, y + r * 0.5);
      c.lineTo(s.x, y + r * 2); c.lineTo(s.x - r * 0.5, y + r * 0.5); c.lineTo(s.x - r * 2, y); c.lineTo(s.x - r * 0.5, y - r * 0.5); c.closePath(); c.fill();
    }
    c.globalAlpha = 1;

    // ghe hàng (sau phương tiện mình)
    if (g.stall && g.state !== 'title') this.drawStall(g.stall, t);

    // phương tiện mình
    this.drawHero(t);
    if (g.state === 'crash' || (g.state === 'over' && g.crash)) this.drawCrashFx();

    this.drawLife(live ? dt : 0, drift, t);
    this.drawFx(live ? dt : 0);

    // tiền cảnh
    for (const f of this.fg) {
      f.x -= CONFIG.DRIFT_FG * drift; if (f.x < -120) f.x += 660;
      this.spr(f.name, f.x, H - (g.state === 'title' ? -90 : f.fb - 40) + Math.sin(t * 1.7 + f.x * 0.01) * 2, 1);
    }
    this.spr('fg_branch', 336, 40 + Math.sin(t * 0.9) * 2, 0.82, { rot: Math.sin(t * 0.8) * 2 });

    // trên cùng: chữ RẦM! và bong bóng chửi (không bị tiền cảnh che)
    if (g.crash && (g.state === 'crash' || g.state === 'over')) this.drawBoom(g.crash);
    for (const b of g.taunts) this.drawTaunt(b);
    this.drawPraise(live ? dt : 0);
    this.drawBanner(live ? dt : 0);
  }

  drawStall(st, t) {
    const c = this.ctx, a = this.assets;
    const m = a.meta(st.key); if (!m) return;
    const water = (m.anchors && m.anchors.water) || [0, 12];
    const seat = (m.anchors && m.anchors.seat) || [-36, 14];
    const bob = Math.sin(t * 2.1 + st.phase) * 2.2;
    let rot = Math.sin(t * 1.6 + st.phase) * 1.2;
    if (this.game.state === 'crash' || this.game.state === 'over') rot = 12;
    const ox = st.x, oy = st.y - water[1] * st.s + bob;
    this.wake(ox, st.y, CONFIG.STALL_W, t + st.phase, -1);
    if (this.game.state !== 'crash' && this.game.state !== 'over') {    // bóng ghe lật dưới nước
      c.save(); c.globalAlpha = 0.2; c.translate(ox + Math.sin(t * 3) * 1.2, st.y + 5); c.scale(-st.s, -st.s * 0.5); c.translate(0, -water[1]);
      for (const n of [m.back, `${st.vendor}_${st.face}`, st.key]) { const b = n && a.get(n), v = n !== m.back && n !== st.key; if (b) c.drawImage(b.canvas, (v ? seat[0] : 0) - b.m.ox, (v ? seat[1] : 0) - b.m.oy, b.m.w, b.m.h); }
      c.restore();
    }
    c.save();
    c.translate(ox, oy); c.rotate(rot * DEG); c.scale(-st.s, st.s); // lật: mũi ghe quay về bên trái
    const draw = (name, x, y) => { const b = a.get(name); if (b) c.drawImage(b.canvas, x - b.m.ox, y - b.m.oy, b.m.w, b.m.h); };
    if (m.back) draw(m.back, 0, 0);
    draw(`${st.vendor}_${st.face}`, seat[0], seat[1]);
    draw(st.key, 0, 0);
    c.restore();
  }

  heroSprite() {
    const g = this.game, v = this.assets.manifest.vehicles[g.tier] || this.assets.manifest.vehicles[0];
    if (g.state === 'crash') return v.empty;
    if (g.state === 'jumping' && g.jump && !g.jump.landed) return v.jump || v.cocky;
    if (g.cocky > 0) return v.playCocky || v.cocky;
    return v.play || v.sprite;
  }

  drawHero(t) {
    const g = this.game, h = g.heroPos, c0 = this.ctx;
    const name = this.heroSprite();
    const m = this.assets.meta(name);
    const water = (m && m.anchors && m.anchors.water) || [0, 12];
    if (g.state === 'title') { h.x = this.W * 0.5; h.y = this.titleY; h.s *= 1.7; }   // màn bắt đầu: ghe mình to, nằm dưới thẻ chữ
    let x = h.x, y = h.y, rot = Math.sin(t * 2.0) * 1.5 - 1, bob = Math.sin(t * 2.6) * 1.6;
    if (g.state === 'jumping' && g.jump) {
      const p = g.jumpPose();
      if (!g.jump.landed) { x += p.dx; y += p.dy; rot = p.rot; bob = 0; }
    }
    const air = g.state === 'jumping' && g.jump && !g.jump.landed;
    if (!air) this.wake(x, h.y, CONFIG.HERO_WS[g.tier] * (g.state === 'title' ? 1.7 : 1), t, 1);
    const crashed = g.crash && (g.state === 'crash' || g.state === 'over');
    if (crashed) { rot = -14; x -= 6; }
    if (!air && !crashed) {
      c0.save(); c0.globalAlpha = 0.2; c0.translate(x + Math.sin(t * 3 + 1) * 1.2, h.y + 5); c0.scale(1, -0.5); this.spr(name, 0, -water[1] * h.s, h.s); c0.restore();
    }
    // nhún khi đáp nước
    let sq = 0; if (this.squash > 0) { this.squash -= 1 / 60; sq = Math.sin((1 - this.squash / 0.32) * Math.PI) * 0.13; }
    c0.save(); c0.translate(x, y - water[1] * h.s + bob); c0.scale(1 + sq, 1 - sq); this.spr(name, 0, sq * 40, h.s, { rot }); c0.restore();
    if (crashed && g.state === 'crash') { // bảng kết quả hiện thì thôi vẽ người/đồ đang rơi
      const cr = g.crash;
      this.spr('hero_scream', cr.hx, cr.hy, h.s * 1.05, { rot: cr.rot });
      if (g.tier <= 1) this.spr('nonla', cr.hatX, cr.hatY, h.s * 1.0, { rot: cr.hatRot });
      for (const f of cr.foods) this.spr(f.name, f.x, f.y, 0.62, { rot: f.rot });
    }
  }

  // bọt nước tròn trắng viền đậm tại điểm va
  drawCrashFx() {
    const c = this.ctx, cr = this.game.crash, t = cr.t, at = cr.at;
    if (t > 0.9) return;
    c.save();
    c.lineWidth = 2.4; c.strokeStyle = OUT; c.fillStyle = '#ffffff';
    const k = Math.min(1, t / 0.35), fade = Math.max(0, 1 - Math.max(0, t - 0.45) / 0.45);
    // vòng bọt dưới chân hai ghe
    const ring = [[-26, 4, 9], [-12, -6, 12], [4, -10, 14], [20, -5, 11], [33, 4, 8], [-38, 8, 6], [44, 9, 6]];
    for (const [dx, dy, r] of ring) {
      const rr = r * (0.4 + 0.8 * k) * fade; if (rr < 0.6) continue;
      c.beginPath(); c.arc(at.x + dx * (0.6 + 0.6 * k), at.y + 10 + dy * (0.5 + k), rr, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    // giọt bắn tung
    for (const d of cr.drops) {
      const x = at.x + Math.cos(d.a) * d.v * t, y = at.y + Math.sin(d.a) * d.v * t + 520 * t * t;
      const rr = d.r * (1 - t / 0.9); if (rr < 0.5) continue;
      c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    c.restore();
  }

  // chữ RẦM! trên sao vàng viền đậm, bật ra tại điểm va
  drawBoom(cr) {
    const c = this.ctx, t = cr.t;
    const s = t < 0.18 ? easeOutBack(t / 0.18) : 1 + Math.sin((t - 0.18) * 9) * 0.03 * Math.max(0, 1 - t);
    if (s <= 0.01) return;
    const x = cr.at.x - 4, y = cr.at.y - 58;
    this.boomRight = x + 62;
    c.save();
    c.translate(x, y); c.rotate(-8 * DEG); c.scale(s, s);
    const n = 11, R1 = 50, R2 = 33;
    c.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? R2 : R1 * (i % 4 === 0 ? 1 : 0.88);
      c.lineTo(Math.cos(a) * r * 1.18, Math.sin(a) * r * 0.86);
    }
    c.closePath();
    c.fillStyle = '#ffd23f'; c.fill();
    c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = OUT; c.stroke();
    c.font = `800 27px 'Baloo 2', 'Arial Rounded MT Bold', sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 5; c.strokeStyle = OUT; c.strokeText('RẦM!', 0, 3);
    c.fillStyle = '#e8402a'; c.fillText('RẦM!', 0, 3);
    c.restore();
  }

  // đỉnh đầu người bán trên màn (u)
  vendorHead(st) {
    const m = this.assets.meta(st.key), vm = this.assets.meta(`${st.vendor}_yell`);
    const seat = (m && m.anchors && m.anchors.seat) || [-36, 14];
    const water = (m && m.anchors && m.anchors.water) || [0, 12];
    const oy = st.y - water[1] * st.s;
    return { x: st.x - seat[0] * st.s, y: oy + seat[1] * st.s - ((vm && vm.oy) || 200) * st.s * 0.92 };
  }

  wrap(text, maxW) {
    const c = this.ctx, words = text.split(/\s+/), lines = [];
    let cur = '';
    for (const w of words) {
      const tryL = cur ? cur + ' ' + w : w;
      if (c.measureText(tryL).width <= maxW || !cur) cur = tryL; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // bong bóng chửi: trắng viền đậm, đuôi chỉ vào người bán, nảy vào, giữ rồi mờ; bám theo ghe hàng
  drawTaunt(b) {
    const c = this.ctx, W = this.W, F = CONFIG.TAUNT_FONT;
    const life = CONFIG.TAUNT_HOLD + 0.2;
    const alpha = b.t < life ? 1 : Math.max(0, 1 - (b.t - life) / CONFIG.TAUNT_FADE);
    if (alpha <= 0) return;
    const pop = b.t < 0.2 ? easeOutBack(b.t / 0.2) : 1;
    c.save();
    c.font = `800 ${F}px 'Baloo 2', 'Arial Rounded MT Bold', sans-serif`;
    const padX = 12, padY = 7, lh = F * 1.12;
    const lines = this.wrap(b.text, CONFIG.TAUNT_MAX_W - padX * 2);
    const tw = Math.max(...lines.map((l) => c.measureText(l).width));
    const bw = Math.ceil(tw + padX * 2), bh = Math.ceil(lines.length * lh + padY * 2);
    const head = this.vendorHead(b.stall);
    const M = 8, tail = 16;
    const tipX = Math.max(M + 6, Math.min(W - M - 6, head.x));
    let bottom = head.y - 4 - tail;
    bottom = Math.max(this.uiTop + 6 + bh, Math.min(this.uiBottom - 6, bottom));
    let want = head.x + bw * 0.12;
    if (b.kind === 'crash') { want = Math.max(head.x + bw * 0.3, (this.boomRight || 0) + bw / 2 + 4); bottom = Math.min(bottom, head.y - 30); }
    const cx = Math.max(M + bw / 2, Math.min(W - M - bw / 2, want));
    const tipY = Math.max(bottom + 8, Math.min(head.y - 4, bottom + tail));
    const L = cx - bw / 2, R = cx + bw / 2, T = bottom - bh, B = bottom, rad = 13;
    const tb = Math.max(L + rad + 4, Math.min(R - rad - 22, tipX - 8)); // chân đuôi
    this.lastTaunt = { L, R, T, B, tipX, tipY, lines: lines.length, kind: b.kind, text: b.text };
    c.globalAlpha = alpha;
    c.translate(tipX, tipY); c.scale(pop, pop); c.translate(-tipX, -tipY);
    c.beginPath();
    c.moveTo(L + rad, T); c.lineTo(R - rad, T); c.quadraticCurveTo(R, T, R, T + rad);
    c.lineTo(R, B - rad); c.quadraticCurveTo(R, B, R - rad, B);
    c.lineTo(tb + 18, B); c.lineTo(tipX, tipY); c.lineTo(tb, B);
    c.lineTo(L + rad, B); c.quadraticCurveTo(L, B, L, B - rad);
    c.lineTo(L, T + rad); c.quadraticCurveTo(L, T, L + rad, T); c.closePath();
    c.fillStyle = '#ffffff'; c.fill();
    c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = OUT; c.stroke();
    c.fillStyle = b.kind === 'crash' ? '#c2331c' : OUT;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, cx, T + padY + lh * (i + 0.5) + 1));
    c.restore();
  }
}

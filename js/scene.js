// One picture for everything: the physics, the graphics card, the game. Lives as long as the page.
import { physics } from "./physics.js"; import { Stage, View, V, M } from "./render.js"; import { Game, PORTRAIT, CHEST } from "./game.js"; import { Hud } from "./hud.js"; import { steady } from "./steady.js";
const WIDE = 640, HIGH = WIDE / PORTRAIT;

export class Scene {
  constructor(canvas, over) { this.canvas = canvas; this.over = over; this.scale = null; this.gaps = []; this.crawl = 0; this.queue = []; this.gone = 0; }
  async open() { this.ph = await physics(); this.st = new Stage(this.canvas); this.view = new View(this.st); this.small = new View(this.st); this.hud = new Hud(this.over); this.grab = document.createElement("canvas"); this.grab.width = WIDE; this.grab.height = HIGH; this.pen = this.grab.getContext("2d"); return this; }
  /** a new game on an empty sea. on: what Game reports */
  play(on = {}) { this.ph.start(); this.st.cloud = []; this.st.lamps = []; this.st.hits = []; this.hud.words = []; this.queue = []; this.game = new Game(this.ph, this.st, { ...on, word: (t, c, h) => { if (!this.silent) this.hud.say(t, c, h); on.word?.(t, c); } }); this.mood(); return this.game; }
  mood(i = [0, 1, 2, 0, 3][Math.floor(Math.random() * 5)]) { this.st.setMood(i); }
  start() { if (this.halt) return; this.at = performance.now(); this.halt = steady((t, spare) => this.frame(t, spare), () => !!this.needed?.()); }
  stop() { this.halt?.(); this.halt = null; }
  frame(now, spare) {
    const gap = now - this.at; this.at = now; if (!this.game) return; const dt = Math.min(0.05, Math.max(0.001, gap / 1000)); if (document.hidden || spare) this.gaps = []; else this.pace(gap); this.draw(dt); this.each?.(now, dt);
  }
  draw(dt) {
    const c = this.canvas, d = Math.min(devicePixelRatio || 1, 2), w = Math.max(320, Math.round(innerWidth * d)), h = Math.max(240, Math.round(innerHeight * d)), g = this.game, st = this.st; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } this.scale ??= Math.min(1, Math.sqrt(1.6e6 / (w * h))); this.hud.size(w, h); g.aspect = w / h; this.view.size(w * this.scale, h * this.scale);
    g.step(dt); st.sync(this.ph, g.now); st.step(g.now); const cam = g.camera(); st.shadows(cam.look, Math.min(230, g.view.all ? V.len(V.sub(cam.eye, cam.look)) * 0.62 : 64)); if (this.queue.length) this.photo(); this.view.draw(cam); this.hud.draw(g, p => this.view.where(p), dt, this.extra || {}); if (this.silent) this.hud.c.clearRect(0, 0, 9999, 9999);
  }
  /** as sharp as the machine can do without getting slow */
  pace(gap) {
    const full = innerWidth * innerHeight * Math.min(devicePixelRatio || 1, 2) ** 2, most = Math.min(1, Math.sqrt(4.2e6 / full)), least = Math.min(1, Math.sqrt(2.6e5 / full));
    if (gap > 250) { this.gaps = []; if (gap < 700 && ++this.crawl > 3) { this.crawl = this.good = this.top = 0; this.scale = Math.max(least, this.scale * 0.6); } return; } this.crawl = 0;      // four pictures in a row that took ages
    this.gaps.push(gap); if (this.gaps.length < 45) return; const l = [...this.gaps].sort((a, b) => a - b), mid = l[22]; this.gaps = []; this.best = Math.min(this.best || 99, Math.max(6.5, l[4]));
    const slow = mid > Math.max(18.5, this.best * 1.25); if (slow) { this.good = 0; this.top = this.scale; this.scale = Math.max(least, this.scale * (mid > 30 ? 0.72 : 0.87)); } else if (++this.good > ((this.top || 9) > this.scale * 1.09 ? 3 : 25) && this.scale < most) { this.good = 0; this.scale = Math.min(most, this.scale * 1.08); }
  }
  // ---- still pictures of the castles, for aiming on the phones
  photos(list, done) { this.queue = list.map(p => ({ p, n: 0 })); this.done = done; }
  photo() {
    const q = this.queue[0], g = this.game, k = Math.min(1, this.canvas.width / WIDE, this.canvas.height / HIGH), w = Math.round(WIDE * k), h = Math.round(HIGH * k); this.small.size(w, h); this.small.draw(g.portrait(q.p), { tw: w, th: h, first: q.n === 0, smoke: false, keep: 1 - 1 / Math.min(12, q.n + 1.01), force: true }); if (++q.n < 9) return; this.queue.shift(); this.pen.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, WIDE, HIGH); const done = this.done, i = q.p.i; this.grab.toBlob(b => done(i, b), "image/jpeg", 0.8);
  }
  /** chest of a king on every spot, as seen on the portrait: [x, y, 1 it stands, 0 it is gone, -1 it is under water] */
  spots(p) { const c = this.game.portrait(p), m = M.mul(M.lens(c.fov, PORTRAIT, 5, 2600), M.look(c.eye, c.look)); return p.spots.map(s => { const q = M.apply(m, V.add(s.p, [0, CHEST, 0.5])); return [+(q[0] / 2 + 0.5).toFixed(4), +(0.5 - q[1] / 2).toFixed(4), s.ok ? 1 : s.wet ? -1 : 0]; }); }
}

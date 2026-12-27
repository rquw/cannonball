// The match: castles, kings, rounds, and what the camera looks at. Knows nothing about phones or buttons.
import { V, M } from "./render.js"; import { BALL, EVENT } from "./physics.js";

export const HEARTS = 3, MOST = 8, LETTERS = "ABCDEFGH", FORMS = 6;
export const TWISTS = { BOMBS: "Every ball explodes", TRIPLE: "Three balls each", GIANT: "Giant balls", FIRE: "Balls of fire", METEORS: "Rocks fall from the sky", FLOOD: "Spots 4 and 5 drown", QUAKE: "Every castle shakes", MOON: "Almost no gravity" };
const TAU = Math.PI * 2, rnd = (a = 1, b = 0) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t), back = t => { t = Math.min(1, t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; }, turn = (a, b, k) => a + (((b - a) % TAU + TAU * 1.5) % TAU - TAU / 2) * k;
export const CHEST = 7.5, FAR = -400, DEEP = -78;

/** where the castles stand: one row up to four, two rows above that */
export function places(n) {
  if (n <= 4) { const s = n < 3 ? 68 : 60; return Array.from({ length: n }, (_, i) => [(i - (n - 1) / 2) * s, n < 3 ? 0 : i % 2 ? -14 : 14]); }
  const b = n >> 1, f = n - b, s = 66, shift = f === b ? s / 4 : 0; return Array.from({ length: n }, (_, i) => i < b ? [(i - (b - 1) / 2) * s + shift, -52] : [(i - b - (f - 1) / 2) * s - shift, 36]);
}

export class Game {
  /** on: { sound(name, loud, x), change(), plan(), visit(p, shots), word(text, color), end(p), twist() } */
  constructor(ph, st, on = {}) {
    const quiet = () => {}; this.on = { sound: quiet, change: quiet, plan: quiet, word: quiet, end: quiet, ...on };
    Object.assign(this, { ph, st, p: [], phase: "lobby", time: 0, jobs: [], sea: 0, seaTo: 0, round: 0, shotsEach: 1, slow: 0, shake: 0, marks: [], pops: [], balls: new Map(), form: Math.floor(Math.random() * FORMS), twist: null, last: [], balloon: null, aspect: 16 / 9, view: { all: true }, blend: 1, left: 0, limit: 1, gravity: 42 });
    ph.zufall(Math.random() * 2 ** 32 >>> 0); ph.stellen(0.5, 3, 1.2); ph.wasserstand(0); ph.schwere(42); this.cam = this.goal(); this.from = this.cam;
  }

  // ---- little scripts: "yield 0.5" waits half a second, "yield () => done" waits for something
  run(gen) { const j = { gen, wait: 0, over: false }; this.jobs.push(j); return j; }
  *tween(sec, f) { for (let t = 0; t < sec; t += this.dt) { f(t / sec); yield 0; } f(1); }

  // ---- players
  /** who sits where. list: { c, name, human, bot, crowd, wins }, c is the colour and stays with a player */
  seat(list) {
    const keep = new Map(this.p.map(p => [p.c, p])); this.p = list.map((s, i) => { const o = keep.get(s.c); keep.delete(s.c); if (o) { const came = !o.human && s.human; Object.assign(o, s, { i }); if (came && this.phase === "lobby") this.cheer(o); return o; } return this.fresh(s, i); });
    if (this.phase === "lobby") { places(this.p.length).forEach(([x, z], i) => { const p = this.p[i]; p.tx = x; p.tz = z; if (p.x === undefined) { p.x = x; p.z = z; this.run(this.rise(p, i * 0.09)); } }); if (this.view.all) this.look({ all: true }, 0.7); }
    for (const p of keep.values()) { this.ghosts ||= []; this.ghosts.push(p); this.run(this.sink(p, true)); } this.on.change();
  }
  fresh(s, i) { return { hearts: HEARTS, rebuilds: 2, alive: true, spare: true, castle: -1, boat: -1, gun: -1, king: -1, y: DEEP, hop: 0, hopV: 0, dir: [0.4, 0.8, 0.3], to: [0.4, 0.8, 0.3], kick: 0, where: "boat", spot: 2, hide: null, plan: null, ready: false, think: 0, wins: 0, sway: rnd(0, 9), ...s, i }; }
  by(c) { return this.p.find(p => p.c === c); }
  cheer(p) { p.hopV = 26; this.ph.konfetti(p.x - 5, this.sea + 16, p.z + 38, p.c, 60); this.on.sound("join", 0.8, this.side(p.x)); }
  build(p, form = this.form) { const ph = this.ph; p.form = form; p.y = DEEP; p.castle = ph.burg(form, p.c, 1 + Math.random() * 1e6 >>> 0, p.x, 0, p.z, 0); ph.heben(p.castle, DEEP); if (p.boat < 0) { p.boat = ph.boot(p.c, 0, FAR, 0); p.gun = ph.rohr(p.c, 0, FAR, 0); p.king = ph.koenig(p.c, 0, FAR, 0, 0); } }
  *rise(p, wait = 0) {
    yield wait; this.build(p); this.on.sound("rise", 0.6, this.side(p.x)); let y = DEEP; p.up = 0; yield* this.tween(1.7, t => { const n = DEEP * (1 - ease(t)); this.ph.heben(p.castle, n - y); y = p.y = n; p.up = ease(t); if (t < 0.93 && Math.random() < 0.5) { const a = rnd(0, TAU); this.ph.spritz(p.x + Math.cos(a) * 25, this.sea, p.z + Math.sin(a) * 25, 5, 16, 5); } }); p.y = 0;
  }
  *sink(p, gone) { let y = 0; this.on.sound("rise", 0.5, this.side(p.x)); yield* this.tween(1.1, t => { const n = DEEP * t * t; if (p.castle >= 0) this.ph.heben(p.castle, n - y); y = p.y = n; p.up = 1 - t; if (Math.random() < 0.5) this.ph.spritz(p.x + rnd(-24, 24), this.sea, p.z + rnd(-24, 24), 5, 14, 4); }); this.ph.weg(p.castle); p.castle = -1; if (gone) { for (const k of ["boat", "gun", "king"]) { this.ph.weg(p[k]); p[k] = -1; } this.ghosts = this.ghosts.filter(g => g !== p); } }

  // ---- camera
  area(two) { return this.free01 || [-0.95, two ? 0.62 : 0.70, 0.95, -0.93]; }
  /** the closest place that shows every castle on this screen */
  overview() {
    const key = this.p.map(p => [p.tx ?? p.x, p.tz ?? p.z]).join() + this.aspect.toFixed(3) + this.area(this.p.length > 4).map(v => v.toFixed(4)); if (this.wide?.key === key) return this.wide.cam; const l = this.p.length ? this.p.map(p => [p.tx ?? p.x, p.tz ?? p.z]) : places(4), two = l.length > 4, pitch = two ? 0.70 : 0.50, fov = 0.5, xs = l.map(q => q[0]), zs = l.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, pts = [];
    for (const [x, z] of l) for (const dx of [-26, 26]) { pts.push([x + dx, 0, z + 48], [x + dx * 0.8, 56, z - 10], [x + dx, 0, z - 24]); } const [L, T, R, B] = this.area(two), t = Math.tan(fov / 2), f = [0, -Math.sin(pitch), -Math.cos(pitch)], u = [0, Math.cos(pitch), -Math.sin(pitch)]; let cam;
    // slide and back off until everything fits into the free part of the screen
    let d = 150, sx = 0, sy = 0; for (let k = 0; k < 60; k++) { const look = [cx + sx, 20 + u[1] * sy, cz + u[2] * sy], eye = V.sub(look, V.mul(f, d)); cam = { eye, look, fov }; let l0 = 9, r0 = -9, b0 = 9, t0 = -9; for (const q of pts) { const v = V.sub(q, eye), w = V.dot(v, f), x = v[0] / (w * t * this.aspect), y = V.dot(v, u) / (w * t); l0 = Math.min(l0, x); r0 = Math.max(r0, x); b0 = Math.min(b0, y); t0 = Math.max(t0, y); } const need = Math.max((r0 - l0) / (R - L), (t0 - b0) / (T - B)); sx += ((l0 + r0) / 2 - (L + R) / 2) * d * t * this.aspect * 0.9; sy += ((b0 + t0) / 2 - (B + T) / 2) * d * t * 0.9; d *= 1 + (need - 1) * 0.8; }
    d = Math.max(d, 120); this.wide = { key, cam }; return cam;
  }
  /** what the phones see of a castle, and where the camera stands for the hits */
  portrait(p) { const y = this.sea * 0.25; return { eye: [p.x, 88 + y, p.z + 119], look: [p.x, 26 + y, p.z + 1], fov: 0.56 }; }
  goal() {
    const v = this.view, t = this.time; if (v.all) { const c = this.overview(), a = Math.sin(t * 0.13) * 0.012, d = V.sub(c.eye, c.look); return { eye: V.add(c.look, [d[0] * Math.cos(a) + d[2] * Math.sin(a), d[1] + Math.sin(t * 0.21) * 0.8, d[2] * Math.cos(a) - d[0] * Math.sin(a)]), look: c.look, fov: c.fov }; }
    const p = v.p, s = Math.max(0, t - v.t0); if (v.party) { const a = 0.35 * Math.sin(s * 0.35), r = 96; return { eye: [p.x + Math.sin(a) * r, this.top(p) + 22 + this.sea * 0.5, p.z + Math.cos(a) * r], look: [p.x, this.top(p) + 5, p.z], fov: 0.46 }; }
    const a = (v.side || 0) * (0.10 + 0.035 * Math.min(4, s)), k = 0.95 - 0.02 * Math.min(4, s), y = this.sea * 0.4; return { eye: [p.x + Math.sin(a) * 119 * k, 80 * k + 8 + y, p.z + Math.cos(a) * 119 * k], look: [p.x, 29 + y, p.z + 1], fov: 0.58 / Math.min(1, Math.max(0.62, this.aspect / 1.1)) };
  }
  top(p) { const s = this.ph.spot(p.castle, 2); return s.ok ? s.p[1] + 8 : 34; }
  look(v, sec = 0.8) { this.view = { ...v, t0: this.time }; this.from = this.cam; this.blend = 0; this.pace = Math.max(0.01, sec); }
  side(x) { const c = this.cam; return Math.max(0, Math.min(1, 0.5 + (x - c.look[0]) / (V.len(V.sub(c.eye, c.look)) * 0.9))); }

  // ---- a whole match
  begin() { this.jobs = this.jobs.filter(j => !j.over); this.big = this.p.length > 5; for (const p of this.p) Object.assign(p, { hearts: HEARTS, rebuilds: this.big ? 1 : 2, alive: true, spare: true, saved: false, out: 0, hits: 0, hide: null, seen: -1, spot: 2, plan: null, ready: false, where: "boat" }); this.round = 0; this.last = []; this.shotsEach = 1; this.seaTo = 0; this.champion = null; this.sudden = 0; this.phase = "intro"; this.main = this.run(this.match()); this.on.change(); }
  stop() { this.jobs = []; this.marks = []; this.pops = []; this.slow = 0; this.phase = "lobby"; this.twist = null; this.seaTo = 0; this.gravity = 42; this.ph.schwere(42); this.dropBalloon(); }
  *match() {
    this.phase = "intro"; if (this.used) { this.look({ all: true }, 0.9); this.form = (this.form + 1 + Math.floor(Math.random() * (FORMS - 1))) % FORMS; this.ph.raeumen(0, 0, 0, 5000); const w = this.p.map((p, i) => this.run((function* (g) { yield i * 0.12; if (p.castle >= 0) yield* g.sink(p); yield* g.rise(p); })(this))); yield () => w.every(j => j.over); } else { this.look({ all: true }, 0.8); yield () => this.p.every(p => p.y === 0); }
    this.used = true; this.on.word("READY", null); this.on.sound("bell", 0.8, 0.5); yield 1.2;
    while (true) { yield* this.planning(); yield* this.firing(); yield* this.visits(); if (yield* this.settle()) break; }
    yield* this.party();
  }
  living() { return this.p.filter(p => p.alive); }
  actors() { return this.p.filter(p => p.alive || p.spare || !p.human); }
  *planning() {
    this.round++; this.phase = "plan"; this.marks = []; const two = this.shotsEach; this.shotsEach = this.round - this.sudden >= (this.big ? 3 : 4) || this.sudden ? 2 : 1; this.ph.schwere(this.gravity = 42);
    // what is different this time?
    if (this.round >= 2 && !this.twist && Math.random() < 0.7) this.twist = this.draw(); if (this.twist) this.last = [this.twist, ...this.last].slice(0, 4);
    this.tide = Math.max(0, this.round - this.sudden - (this.big ? 6 : 8)) * 3; this.seaTo = this.twist === "FLOOD" ? Math.max(19, this.tide) : this.tide; if (this.twist === "FLOOD") this.on.sound("flood", 0.8, 0.5);
    for (const p of this.p) { p.plan = null; p.ready = false; p.hide = null; p.where = "boat"; p.hop = 0; p.think = rnd(2.5, 8.5); p.hurt = false; }
    this.look({ all: true }, 0.9); if (this.twist) { this.on.word(this.twist, "twist"); this.on.sound("twist", 0.8, 0.5); } if (this.shotsEach > two) { if (this.twist) yield 1.5; this.on.word("TWO BALLS", null, 1.3); this.on.sound("drums", 0.8, 0.5); } yield 0.5; yield () => Math.abs(this.sea - this.seaTo) < 0.3; for (const p of this.p) p.spots = this.spots(p); if (this.round >= 2 && Math.random() < 0.35) this.fly();
    this.limit = this.left = (this.round <= 2 ? 34 : 24) + (this.p.some(p => p.crowd) ? 6 : 0); this.on.plan(); this.on.change(); let calm = 0, tick = 6;
    while (this.left > 0) {
      yield 0; this.left -= this.dt; for (const p of this.p) if (!p.human && !p.crowd && !p.ready && this.limit - this.left > p.think) this.decide(p); const past = this.limit - this.left, wait = this.p.filter(p => (p.human || p.crowd) && (p.alive || p.spare)); if (!wait.length && past > 4) break;
      // a stream runs some seconds late, so the crowd gets its time, more of it when it said something last round
      if (wait.length && wait.every(p => p.crowd ? past > (p.lively ? 18 : 12) : p.ready)) { calm += this.dt; if (calm > 1.1) break; } else calm = 0; if (this.left < tick - 1 && tick > 1 && calm === 0) { tick--; this.on.sound("tick", 0.5 + (6 - tick) * 0.08, 0.5); }
    }
    this.left = 0; for (const p of this.p) { if (p.crowd) this.together(p); else if (!p.ready && !p.human) this.decide(p); if (p.alive && p.hide === null) { const ok = this.free(p); p.hide = pick(ok); } }
  }
  /** five hiding places. When all of them are gone there is a sixth: out in the open, where everybody can see him */
  spots(p) { const l = [0, 1, 2, 3, 4].map(i => { const s = this.ph.spot(p.castle, i); return { ok: s.ok, p: s.p, wet: s.p[1] < this.seaTo + 1.5 }; }); if (!l.some(s => s.ok)) l.push({ ok: true, p: this.ph.ruin(p.castle), open: true }); return l; }
  free(p) { return (p.spots || this.spots(p)).map((s, i) => s.ok ? i : -1).filter(i => i >= 0); }
  draw() { const all = Object.keys(TWISTS).filter(t => !this.last.includes(t) && !(t === "FLOOD" && this.round > 7)); return pick(all); }

  // ---- what players decide
  hide(p, n) { const s = p.spots?.[n]; if (this.phase !== "plan" || !p.alive || !s || !(s.ok || p.plan?.build && !s.wet)) return false; p.hide = n; return true; }
  /** where: { at: index of a castle, spot } or { at, x, y } on its portrait, or { build: true }, or { balloon: true }, or { clear: true }. k: which of the balls */
  aim(p, where, k = 0) {
    if (this.phase !== "plan" || k < 0 || k >= this.shotsEach) return false; if (where.clear) { p.plan = null; this.unhide(p); return true; } if (where.build) { if (!p.alive || p.rebuilds < 1) return false; p.plan = { build: true }; return true; } if (where.balloon) { if (!this.balloon || this.balloon.by && this.balloon.by !== p) return false; p.plan = { balloon: true }; this.unhide(p); return true; }
    const q = this.p[where.at], s = where.spot >= 0 ? q?.spots?.[where.spot] : null; if (!q || q === p || !q.alive || where.spot >= 0 && !s) return false; if (!p.plan?.shots) { p.plan = { shots: [] }; this.unhide(p); }
    if (s) p.plan.shots[k] = { at: q, spot: where.spot, to: V.add(s.p, [0, CHEST, 0.5]) }; else { const to = this.under(q, where.x, where.y); p.plan.shots[k] = { at: q, to: to.p, spot: to.spot }; } return true;
  }
  /** a place that would only exist after rebuilding is no hiding place without it */
  unhide(p) { if (p.hide !== null && !p.spots?.[p.hide]?.ok) p.hide = null; }
  /** the point of the world under a point of the portrait. A king could stand on every free spot, so the air there counts as well */
  under(q, x, y) {
    const c = this.portrait(q), v = M.look(c.eye, c.look), t = Math.tan(c.fov / 2), a = (x * 2 - 1) * t * PORTRAIT, b = (1 - y * 2) * t, d = V.norm([v[0] * a + v[1] * b - v[2], v[4] * a + v[5] * b - v[6], v[8] * a + v[9] * b - v[10]]), hit = this.ph.ray(c.eye, d, 600); let best = hit.far, p = hit.p, spot = -1;
    q.spots.forEach((s, i) => { if (!s.ok) return; let t0 = 0, t1 = best; const lo = [s.p[0] - 4, s.p[1], s.p[2] - 4], hi = [s.p[0] + 4, s.p[1] + 14, s.p[2] + 4]; for (let k = 0; k < 3; k++) { const m = (lo[k] - c.eye[k]) / d[k], n = (hi[k] - c.eye[k]) / d[k]; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); } if (t0 < t1) { best = t0; p = V.add(c.eye, V.mul(d, (t0 + t1) / 2)); spot = i; } }); return { p, spot };
  }
  lock(p, on) { if (this.phase !== "plan" || !(p.alive || p.spare || !p.human)) return false; if (!on) { p.ready = false; if (this.balloon?.by === p) this.balloon.by = null; this.on.change(); return true; } if (!p.plan) return false; if (p.plan.balloon) { if (!this.balloon || this.balloon.by && this.balloon.by !== p) return false; this.balloon.by = p; } if (!p.ready) { p.ready = true; p.hopV = 20; p.to = this.any(); this.on.sound("ready", 0.6, this.side(p.x)); this.on.change(); } return true; }
  any() { const a = rnd(0, TAU), e = rnd(0.7, 1.25); return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; }
  honk(p) { if (this.time - (p.honked || -9) < 1.2) return; p.honked = this.time; p.hopV = 24; this.on.sound("horn", 0.7, this.side(p.x)); this.on.honk?.(p); }
  /** the crowd shoots where most of it wants to, and like a bot when nobody said anything */
  together(p) { const h = p.hide, l = p.plan?.shots?.filter(Boolean); p.lively = !!l?.length || h !== null; if (!l?.length) { this.decide(p); if (h !== null) p.hide = h; return; } p.plan.shots = l; for (let k = l.length; k < this.shotsEach; k++) { const q = l[0].at, f = this.free(q), s = pick(f.filter(i => !l.some(x => x.at === q && x.spot === i))) ?? f[0]; this.aim(p, { at: q.i, spot: s }, k); } }
  /** bots guess, exactly like people */
  decide(p) {
    const enemies = this.living().filter(q => q !== p), ok = p.alive ? this.free(p) : []; if (p.alive) p.hide = pick(ok); if (!enemies.length) return;
    if (p.alive && ok.length <= 2 && p.rebuilds > 0 && Math.random() < 0.6) p.plan = { build: true }; else if (this.balloon && !this.balloon.by && p.alive && Math.random() < 0.35) p.plan = { balloon: true };
    else { const w = enemies.map(q => 1 + (5 - this.free(q).length) * 0.35), used = new Set(); for (let n = 0; n < this.shotsEach; n++) { let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0; while (k < w.length - 1 && (r -= w[k]) > 0) k++; const q = enemies[k], l = this.free(q), rest = l.filter(i => !used.has(q.i + "." + i)), s = pick(rest.length ? rest : l); used.add(q.i + "." + s); this.aim(p, { at: q.i, spot: s }, n); } }
    this.lock(p, true) || (p.ready = true);
  }

  // ---- the balloon: whoever fires at it first gets a heart
  fly() { const l = this.p.map(p => p.x), x = rnd(Math.min(...l), Math.max(...l)) * 0.6, z = Math.min(...this.p.map(p => p.z)) - 6; this.balloon = { by: null, x, z, id: this.ph.ballon(3, x, 78 + this.sea, z) }; this.on.sound("balloon", 0.5, this.side(x)); }
  dropBalloon() { if (!this.balloon) return; if (!this.balloon.popped) this.ph.weg(this.balloon.id); this.balloon = null; }

  // ---- all cannons at once
  muzzle(p) { return V.add([p.x + 3, this.sea + 6.5, p.z + 40], V.mul(p.dir, 12)); }
  kind() { return { BOMBS: BALL.bomb, GIANT: BALL.giant, FIRE: BALL.fire }[this.twist] ?? BALL.iron; }
  *firing() {
    this.phase = "fire"; this.on.change(); this.shots = []; if (this.twist === "MOON") this.ph.schwere(this.gravity = 13); if (this.twist === "QUAKE") { this.on.sound("quake", 1, 0.5); this.run(this.quake()); }
    const up = p => [this.balloon.x, 86 + this.sea, this.balloon.z], list = p => p.plan.balloon ? [{ to: up(p), pop: true }] : (p.plan.shots || []).filter(Boolean), crew = mix(this.p.filter(p => p.plan && !p.plan.build && list(p).length && (p.alive || p.spare || !p.human))); for (const p of this.p) if (p.alive && p.plan?.build) { p.rebuilds--; this.run(this.repair(p, 1.5)); }
    const turn = (p, to) => { const s = this.ph.shoot(this.kind(), p.c, this.muzzle(p), to, [0, -0.55, -0.83], 0); this.ph.weg(s.id); if (s.dir[1] > -1) p.to = s.dir; }; for (const p of crew) turn(p, list(p)[0].to); this.on.sound("drums", 0.8, 0.5); yield 1.15; const pop = crew.some(p => p.plan.balloon);
    for (let k = 0; k < this.shotsEach; k++) { const c = crew.filter(p => list(p)[k]); if (!c.length) break; if (k) { for (const p of c) turn(p, list(p)[k].to); yield 0.42; }
      for (const p of c) { const q = list(p)[k]; p.dir = p.to; const m = this.muzzle(p), s = this.ph.shoot(this.kind(), p.c, m, q.to, [0, -0.55, -0.83], q.pop ? 1.0 : 0); this.balls.set(s.id, p.c); this.bang(p, m); if (q.pop) this.run(this.prize(p)); else this.shots.push({ by: p, at: q.at, to: q.to, spot: q.spot }); yield rnd(0.08, 0.18); } }
    for (const p of this.p) if (p.alive && p.where === "boat") this.vanish(p); if (this.twist === "METEORS") for (const q of mix(this.living()).slice(0, 3)) { const l = this.free(q); const i = pick(l); this.shots.push({ by: null, at: q, spot: i, to: V.add(q.spots[i].p, [0, CHEST, 0]) }); }
    yield pop ? 1.5 : 0.95; this.dropBalloon();
  }
  bang(p, m) { p.kick = 1; this.on.sound("cannon", 1, this.side(p.x)); this.st?.flash(m, 8); this.shake = Math.max(this.shake, 0.35); for (let i = 0; i < 9; i++) { const v = V.add(V.mul(p.dir, rnd(8, 46)), [rnd(-6, 6), rnd(-3, 6), rnd(-6, 6)]); this.st?.puff(m, v, rnd(2, 4.2), 0.55, 0.1, i < 3 ? 0.7 : 0); } if (p.alive) this.vanish(p); }
  vanish(p) { p.where = "gone"; for (let i = 0; i < 5; i++) this.st?.puff([p.x - 6, this.sea + 9, p.z + 40], [rnd(-9, 9), rnd(2, 12), rnd(-9, 9)], rnd(2.4, 4), 0.5, 0, 0); }
  *prize(p) { yield 1.0; const b = this.balloon; if (!b) return; b.popped = true; this.ph.weg(b.id); this.ph.konfetti(b.x, 88 + this.sea, b.z, 3, 90); this.on.sound("pop", 1, this.side(b.x)); p.hearts = Math.min(5, p.hearts + 1); this.pops.push({ kind: "gift", p: [b.x, 86 + this.sea, b.z], c: p.c, t: 0 }); this.on.change(); }
  *quake() { for (let k = 0; k < 5; k++) { this.shake = 0.8; for (const p of this.living()) this.ph.beben(p.castle, 9000); yield 0.3; } }
  /** layer by layer back to new */
  *repair(p, sec = 1.5) { this.on.sound("build", 0.9, this.side(p.x)); this.ph.raeumen(p.x, 20, p.z, 34); let y = 0; yield* this.tween(sec, t => { const n = Math.min(95, Math.ceil(t * 74)); if (n > y) { this.ph.aufbauen(p.castle, y, n); y = n; } }); this.ph.aufbauen(p.castle, y, 96); p.spots = this.spots(p); if (p.hide === 5 || p.hide !== null && !p.spots[p.hide]?.ok) p.hide = pick(this.free(p)); }

  // ---- from castle to castle
  *visits() {
    this.phase = "visit"; const l = this.living().map(p => ({ p, s: this.shots.filter(s => s.at === p) })).filter(v => v.s.length).sort((a, b) => a.s.length - b.s.length || a.p.x - b.p.x); let side = Math.random() < 0.5 ? 1 : -1; this.fast = l.length > 4; for (const v of l) { yield* this.visit(v.p, v.s, side); side = -side; }
  }
  *visit(p, shots, side) {
    const ph = this.ph; this.at = p; this.on.change(); this.look({ p, side }, 0.75); p.hurt = false; this.direct = null; yield 0.55;
    // the king pops up where he has been hiding
    let s = p.hide >= 0 && p.hide < 5 ? ph.spot(p.castle, p.hide) : { ok: false }; p.spot = p.hide; if (!s.ok) { const ok = [0, 1, 2, 3, 4].filter(i => ph.spot(p.castle, i).ok); if (ok.length) { p.spot = ok[0]; s = ph.spot(p.castle, ok[0]); } else { p.spot = -1; s = { ok: true, p: ph.ruin(p.castle) }; } }
    p.feet = s.p; p.where = "spot"; p.rise = -13; p.seen = p.spot; this.on.sound("pop", 0.7, this.side(s.p[0])); this.run(this.tween(0.42, t => { p.rise = -13 * (1 - back(t)); })); for (let i = 0; i < 4; i++) this.st?.puff(s.p, [rnd(-9, 9), rnd(3, 9), rnd(-9, 9)], rnd(1.6, 2.6), 0.5, 0, 0);
    yield 0.3; const right = [1, 0, 0]; shots = mix(shots); const l = []; for (const q of shots) { this.marks.push({ to: q.to, c: q.by?.c ?? -1, name: q.by?.name ?? "", t: 0, by: q.by }); l.push({ ...q, mark: this.marks.at(-1), kind: q.by ? this.kind() : BALL.meteor }); if (this.twist === "TRIPLE" && q.by) for (const d of [-8, 8]) l.push({ ...q, to: V.add(q.to, V.mul(right, d)), kind: BALL.iron, extra: true }); this.on.sound("mark", 0.45, this.side(q.to[0])); yield 0.12; } yield this.fast ? 0.25 : 0.5;
    // one ball after the other, exactly onto the marks
    const gap = this.fast ? 0.42 : 0.6, warn = 0.95; let k = 0; for (const q of l) { const from = q.by ? this.muzzle(q.by) : [p.x + rnd(-70, 70), 230, p.z - 90], b = ph.shoot(q.kind, q.by?.c ?? -1, from, q.to, [0, -0.55, -0.83], warn); this.balls.set(b.id, q.by?.c ?? -1); if (!q.extra) this.on.sound("whistle", 0.55, this.side(q.to[0])); this.run((function* (g) { yield warn - 0.06; if (p.where === "spot") { p.where = "loose"; ph.lass(p.king, 0, 0, 0); } yield 0.06; if (q.mark) q.mark.hit = true; p.blame = q.by; yield 0.1;
      // whoever guessed the right place always hits, even if a bit of wall was in the way
      if (q.spot === p.spot && !q.extra && !p.hurt && p.where === "loose") { const a = ph.state(p.king); if (a && V.len(V.sub(a.p, V.add(p.feet, [0, CHEST, 0]))) < 9) { ph.stoss(p.king, rnd(-9, 9), 17, rnd(-12, -4)); g.on.sound("smack", 1, g.side(a.p[0])); g.wound(p, q.by, "ball"); } } })(this)); k++; if (k < l.length) yield l[k].extra ? 0.1 : gap; }
    yield warn + 0.35; let t = 0; while (t < (this.fast ? 2.0 : 2.7) && (t < 0.9 || ph.unruhe(p.x, p.z, 42) > 0 || !p.hurt && this.falling(p))) { yield 0; t += this.dt; } this.marks = [];
    if (p.hurt) { if (p.hearts <= 0) yield* this.fall(p); else yield 0.75; } else { p.where = "safe"; this.on.word("MISSED", null, 0.9); this.on.sound("laugh." + p.c, 0.9, this.side(p.x)); p.taunt = this.time; for (let i = 0; i < 3; i++) { const a = ph.state(p.king); if (a && a.up[1] > 0.7) ph.stoss(p.king, 0, 13, 0); yield 0.32; } }
    this.at = null;
  }
  falling(p) { const a = this.ph.state(p.king); return a && (V.len(a.v) > 6 || a.up[1] < 0.7); }
  /** a king loses at most one heart per visit */
  wound(p, by, why) {
    if (p.hurt || !p.alive) return; p.hurt = true; p.hearts--; const a = this.ph.state(p.king); this.slow = 0.55; this.pops.push({ kind: "heart", p: [a.p[0], a.p[1] + 11, a.p[2]], c: p.c, t: 0 }); { const x = this.side(p.x), cry = (p.hearts > 0 ? "ouch." : "dead.") + p.c; this.run((function* (g) { yield 0.08; g.on.sound("heart", 0.8, x); yield 0.1; g.on.sound(cry, 1, x); })(this)); } this.on.word(p.hearts > 0 ? { ball: "HIT", water: "SPLASH", fall: "DOWN" }[why] : "OUT", p.c, 1.1);
    const who = by && by !== p ? by : null; this.on.hit?.(who, p); if (who) { who.hits = (who.hits || 0) + 1; if (!who.alive && who.spare) who.saved = true; } this.on.change();
  }
  *fall(p) {      // the end of a castle
    yield 0.7; const ph = this.ph; p.alive = false; p.out = this.round; this.on.sound("toll", 0.9, 0.5); for (let i = 0; i < 3; i++) { ph.explosion(p.x + rnd(-12, 12), 9 + i * 10, p.z + rnd(-10, 10), 15, 60, -1); yield 0.22; } this.on.change(); yield 1.5;
  }
  *settle() {
    this.phase = "settle"; this.look({ all: true }, 0.9); this.twist = null; this.ph.schwere(this.gravity = 42); for (const p of this.p) p.where = "boat"; yield 0.6; const back = this.p.filter(p => p.saved); let l = this.living(); if (!l.length) { l = this.p.filter(p => p.out === this.round); if (this.sudden) { const most = Math.max(...l.map(p => p.hits || 0)); this.champion = pick(l.filter(p => (p.hits || 0) === most)); this.champion.alive = true; this.champion.hearts = 1; yield* this.repair(this.champion, 1.2); return true; } this.sudden = this.round; for (const p of l) { p.hearts = 1; p.alive = true; } this.on.word("DRAW", null, 1.4); this.on.sound("bell", 0.8, 0.5); yield* this.all(l.map(p => this.repair(p, 1.4))); this.on.change(); yield 0.4; }
    for (const p of back) { p.saved = false; p.spare = false; p.alive = true; p.hearts = 1; this.on.word("BACK", p.c, 1.3); this.on.back?.(p); this.on.sound("back." + p.c, 1, this.side(p.x)); this.on.sound("fanfare", 0.5, this.side(p.x)); yield* this.repair(p, 1.4); this.ph.konfetti(p.x, 40, p.z, p.c, 80); this.on.change(); yield 0.3; } l = this.living();
    if (l.length === 1) { this.champion = l[0]; return true; } const people = this.p.filter(p => p.human || p.crowd); if (people.length && !people.some(p => p.alive || p.spare)) { this.champion = l.reduce((a, b) => b.hearts > a.hearts ? b : a); return true; } this.on.settled?.(); yield 0.5; return false;
  }
  *all(gens) { const l = gens.map(g => this.run(g)); yield () => l.every(j => j.over); }
  *party() {
    const p = this.champion; this.phase = "end"; p.wins++; this.seaTo = 0; const s = [2, 0, 1, 3, 4].map(i => this.ph.spot(p.castle, i)).find(s => s.ok) || { p: this.ph.ruin(p.castle) }; p.feet = s.p; p.where = "spot"; p.rise = 0; this.look({ p, party: true }, 1.3); this.on.end(p); this.on.change(); yield 0.7; this.on.sound("fanfare", 1, 0.5); this.run((function* (g) { yield 1.9; g.on.sound("cheer." + p.c, 1, 0.5); })(this)); for (let i = 0; ; i++) { p.hopV = 24; this.ph.konfetti(p.x + rnd(-14, 14), s.p[1] + rnd(6, 26), p.z + rnd(-8, 8), i % 3 ? p.c : 3, 40); yield rnd(0.5, 0.9); }
  }

  // ---- every frame
  step(real) {
    { const to = this.room || [-0.95, this.p.length > 4 ? 0.62 : 0.70, 0.95, -0.93], k = this.free01 ? 1 - Math.exp(-7 * real) : 1; this.free01 = to.map((v, i) => { const o = this.free01?.[i] ?? v; return Math.abs(v - o) < 0.0015 ? v : o + (v - o) * k; }); }
    this.dt = real; this.time += real; const ph = this.ph; for (const j of [...this.jobs]) { if (j.over) continue; if (typeof j.wait === "function") { if (!j.wait()) continue; } else if ((j.wait -= real) > 1e-6) continue; const r = j.gen.next(); if (r.done) j.over = true; else j.wait = r.value ?? 0; } this.jobs = this.jobs.filter(j => !j.over);
    if (this.phase === "lobby") for (const p of this.p) if (p.tx !== undefined) { const k = 1 - Math.exp(-5 * real), dx = (p.tx - p.x) * k, dz = (p.tz - p.z) * k; if (Math.abs(dx) + Math.abs(dz) > 1e-4 && p.castle >= 0) { p.x += dx; p.z += dz; ph.schieben(p.castle, dx, 0, dz); } }
    const d = this.seaTo - this.sea; if (d) { this.sea += Math.sign(d) * Math.min(Math.abs(d), real * 9); ph.wasserstand(this.sea); } if (this.st) this.st.sea = this.sea;
    this.slow = Math.max(0, this.slow - real); const dt = real * (this.slow > 0 ? 0.3 : 1), n = Math.max(1, Math.ceil(dt / 0.018)); this.now = dt; this.pose(real); for (let i = 0; i < n; i++) ph.schritt(dt / n); this.listen(); if (this.phase === "visit" && this.at) this.watch(this.at);
    for (const [id, c] of this.balls) { const s = ph.state(id); if (!s || V.len(s.v) < 14 || s.p[1] < this.sea) { this.balls.delete(id); continue; } if (c >= 0) this.st?.trail(s.p, 1.7, TRAIL[c], 0.55); } for (const l of [this.marks, this.pops]) for (const m of l) m.t += real; this.pops = this.pops.filter(p => p.t < 1.6);
    this.blend = Math.min(1, this.blend + real / (this.pace || 1)); const g = this.goal(), k = ease(this.blend); this.cam = k >= 1 ? g : { eye: V.add(V.mix(this.from.eye, g.eye, k), [0, Math.sin(k * Math.PI) * 14, 0]), look: V.mix(this.from.look, g.look, k), fov: this.from.fov + (g.fov - this.from.fov) * k }; this.shake *= Math.exp(-5 * real);
  }
  /** the camera with a bit of shaking */
  camera() { const c = this.cam, s = this.shake, t = this.time * 31, d = V.len(V.sub(c.eye, c.look)) * 0.012 * s; return s < 0.01 ? c : { eye: V.add(c.eye, [Math.sin(t) * d, Math.sin(t * 1.3 + 1) * d, 0]), look: V.add(c.look, [Math.sin(t * 1.1 + 2) * d, Math.sin(t * 0.9 + 3) * d, 0]), fov: c.fov }; }
  /** boats, guns and kings that are not falling right now */
  pose(real) {
    const ph = this.ph; for (const p of [...this.p, ...(this.ghosts || [])]) {
      if (p.boat < 0) continue; const t = this.time + p.sway, up = this.phase === "lobby" || this.phase === "intro" ? p.up ?? 1 : 1, y = this.sea + Math.sin(t * 1.3) * 0.35 - (1 - up) * 24, roll = Math.sin(t * 0.9) * 0.035, x = p.x, z = p.z + 40; p.kick *= Math.exp(-6 * real); p.dir = V.norm(V.mix(p.dir, p.to, 1 - Math.exp(-(this.phase === "fire" ? 9 : 2.2) * real))); if (this.phase === "plan" && !p.ready && Math.random() < real * 0.35) p.to = this.any();
      ph.stelle(p.boat, x, y, z, TAU / 4 + Math.sin(t * 0.4) * 0.03, roll, -p.kick * 0.10, 7.5, 3, 13.5); const yaw = Math.atan2(p.dir[0], p.dir[2]), pitch = -Math.asin(p.dir[1]), r = V.mul(p.dir, -p.kick * 3); ph.stelle(p.gun, x + 3 + r[0], y + 6.5 + r[1], z + r[2], yaw, pitch, 0, 3.5, 3.5, 5);
      p.hopV -= 80 * real; p.hop += p.hopV * real; if (p.hop < 0) { p.hop = 0; p.hopV = 0; } if (p.where === "boat") ph.stelle(p.king, x - 6, y + 1.2 + p.hop, z, Math.sin(t * 0.7) * 0.25, 0, roll, 4.5, 0, 4.5); else if (p.where === "gone") ph.stelle(p.king, x, FAR, z, 0, 0, 0, 4.5, 0, 4.5); else if (p.where === "spot") ph.stelle(p.king, p.feet[0], p.feet[1] + p.rise + p.hop, p.feet[2], 0, 0, 0, 4.5, 0, 4.5);
    }
  }
  listen() {
    const m = {}, s = (n, l, x) => { const o = m[n]; if (!o || o[0] < l) m[n] = [l, x]; }; for (const e of this.ph.events()) { const x = this.side(e.p[0]);
      switch (e.kind) {
        case EVENT.hit: this.shake = Math.max(this.shake, 0.75); s(e.mat >> 3 === 1 ? "thud" : "stone", 1, x); break; case EVENT.crack: if (e.s > 6000) s("crumble", Math.min(0.8, e.s / 40000), x); break; case EVENT.bump: if (e.s > 9000) s(e.mat >> 3 === 5 ? "wood" : "crumble", Math.min(0.9, e.s / 60000), x); break; case EVENT.collapse: if (e.s > 900) s("collapse", Math.min(1, 0.4 + e.s / 6000), x); break;
        case EVENT.splash: if (e.s > 60) s(e.s > 170 ? "splash" : "plop", Math.min(1, e.s / 260), x); break; case EVENT.blast: this.shake = 1; this.st?.flash(e.p, e.s, [30, 15, 6], 0.2, 16000); s("boom", 1, x); if (this.at && this.near(this.at, e.p, 10)) this.wound(this.at, this.at.blame, "ball"); break; case EVENT.fire: s("fire", 1, x); this.st?.flash(e.p, 6); if (this.at && this.near(this.at, e.p, 7)) this.wound(this.at, this.at.blame, "ball"); break;
        case EVENT.king: { const p = this.by(e.who); if (!p || p !== this.at) break; if (e.s >= 9e4) { this.wound(p, this.by(this.ph.treffer(p.king)), "ball"); s("smack", 1, x); } break; }
      } } for (const n in m) this.on.sound(n, m[n][0], m[n][1]);
  }
  near(p, o, r) { const a = this.ph.state(p.king); return a && p.where === "loose" && V.len(V.sub(a.p, o)) < r; }
  watch(p) { if (p.hurt || p.where !== "loose") return; const a = this.ph.state(p.king); if (!a) return; if (a.wet > 0.2) this.wound(p, p.blame, "water"); else if (a.p[1] < p.feet[1] - 3.5) this.wound(p, p.blame, "fall"); }
}
export const PORTRAIT = 0.8;
const TRAIL = [[1.6, 0.35, 0.2], [0.3, 0.55, 1.8], [0.2, 1.2, 0.7], [1.6, 1.2, 0.2], [1.6, 0.7, 1.1], [1.7, 0.7, 0.15], [0.9, 0.5, 1.7], [0.3, 1.3, 1.4]];

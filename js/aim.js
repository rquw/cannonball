// Where do I hide, where do I shoot? The same panel on a phone and next to the host's picture.
import { words, setWord } from "./letters.js"; import { COLORS, NAMES } from "./render.js";
const $ = (s, r) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), L = "ABCDEFGH";
const px = (m, w = m[0].length, h = m.length) => `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${m.flatMap((r, y) => [...r].map((c, x) => c === "1" ? `M${x} ${y}h1v1h-1z` : "")).join("")}"/></svg>`;
export const ICON = { heart: px(["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"]), crown: px(["10000100001", "11001110011", "11111111111", "11111111111", "01111111110"]), check: px(["0000001", "0000011", "1000110", "1101100", "0111000", "0010000"]), hammer: px(["01111100", "11111110", "11111110", "00010000", "00010000", "00010000", "00010000", "00010000"]), balloon: px(["0011100", "0111110", "1111111", "1111111", "0111110", "0010100", "0011100"]), horn: px(["0000001100000", "0000111100010", "1111111100001", "1111111101001", "1111111101001", "1111111100001", "0110111100010", "0110001100000", "0110000000000"]) };
export const hearts = (n, of = 3) => `<span class="hearts" role="img" aria-label="${n} hearts">${Array.from({ length: Math.max(of, n) }, (_, i) => `<i${i < n ? "" : ' class="off"'}>${ICON.heart}</i>`).join("")}</span>`;
export const badge = (c, i) => `<b class="badge" style="background:${COLORS[c]}">${L[i] ?? "?"}</b>`;
const CROSS = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><g fill="none" stroke-linecap="butt"><path class="dark" d="M0-31a31 31 0 100 62a31 31 0 100-62M0-46V-20M0 46V20M-46 0H-20M46 0H20"/><path class="light" d="M0-31a31 31 0 100 62a31 31 0 100-62M0-44V-22M0 44V22M-44 0H-22M44 0H22"/></g><circle r="3.5"/></svg>`;

export class Aim {
  /** send(text) tells the game, now() is the host's clock in milliseconds */
  constructor(root, send, now, sound = () => {}) {
    Object.assign(this, { root, send, now, sound, s: null, pics: [], tab: "hide", at: null, shots: [], cur: 0, locked: false, touch: null, sent: 0 }); root.classList.add("aim");
    root.innerHTML = `<img class="far" alt=""><header><div class="who"></div><div class="event"></div><div class="ring" role="timer"><b></b></div></header>
      <div class="view"><div class="box"><img class="near" alt="" draggable="false"><div class="spots"></div><div class="cross">${CROSS}</div><div class="cross">${CROSS}</div><p class="note"></p></div></div>
      <footer><div class="tabs" role="tablist"><button role="tab" data-t="hide"><span data-word="HIDE"></span></button><button role="tab" data-t="aim"><span data-word="AIM"></span></button></div><div class="targets"></div><p class="help"></p><button class="fire"><span data-word="FIRE"></span></button><div class="done"><button class="change"><span data-word="CHANGE"></span></button><button class="honk" aria-label="Horn">${ICON.horn}</button></div></footer>`;
    this.off = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o }), box = $(".box", root);
    on($(".tabs", root), "click", e => { const b = e.target.closest("[data-t]"); if (b && !this.locked) this.show(b.dataset.t); }); on($(".targets", root), "click", e => { const b = e.target.closest("[data-at]"); if (b) this.pick(b.dataset.at); }); on($(".fire", root), "click", () => this.fire()); on($(".change", root), "click", () => this.change()); on($(".honk", root), "pointerdown", () => this.send("q"));
    on(box, "pointerdown", e => this.down(e), { passive: false }); on(box, "pointermove", e => this.move(e)); on(box, "pointerup", e => this.up(e)); on(box, "pointercancel", () => { this.touch = null; }); on(box, "touchstart", e => e.preventDefault(), { passive: false }); on(window, "resize", () => this.fit());
    this.watch = new ResizeObserver(() => this.fit()); this.watch.observe($(".view", root)); words(root); this.clock = setInterval(() => this.ring(), 100);
  }
  destroy() { clearInterval(this.clock); clearTimeout(this.later); clearTimeout(this.soon); this.watch.disconnect(); this.off.abort(); this.root.innerHTML = ""; this.root.classList.remove("aim"); }
  fit() { const v = $(".view", this.root), b = $(".box", this.root); if (!v || !b) return; const w = Math.min(v.clientWidth, v.clientHeight * 0.8); b.style.width = w + "px"; b.style.height = w / 0.8 + "px"; }

  // ---- what the game says
  /** s: { r round, end, lim, b balls, e event, el its line, me, hide, build, o balloon, lock, l: [{ c, n, h, a, w, s: [[x, y, ok]] }] } */
  set(s) {
    const fresh = !this.s || this.s.r !== s.r, me = s.l[s.me]; if (!me) return; this.s = s; this.hidden = s.hide ?? null;
    if (fresh) { this.locked = !!s.lock; this.touch = null; this.shots = []; this.cur = 0; this.was = 0; clearTimeout(this.later); if (typeof this.at !== "number" || !s.l[this.at]?.a || this.at === s.me) { this.at = null; for (let k = 1; k < s.l.length && this.at === null; k++) { const j = (s.me + k) % s.l.length; if (s.l[j].a) this.at = j; } } this.tab = me.a ? "hide" : "aim"; }
    if (this.at === "balloon" && s.o !== 1 && !this.locked) this.at = s.l.findIndex((q, i) => i !== s.me && q.a); $(".who", this.root).innerHTML = badge(me.c, s.me) + (me.a ? hearts(me.h) : `<small>${s.spare ? "Hit a king and you are back" : "Out"}</small>`); $(".event", this.root).innerHTML = s.e ? `<b data-word="${esc(s.e)}"></b><small>${esc(s.el)}</small>` : s.b > 1 ? `<b data-word="TWO BALLS"></b>` : ""; words(this.root); this.paint(); this.ring();
  }
  /** a new picture of castle i */
  picture(i, url) { const old = this.pics[i]; this.pics[i] = url; if (old && old !== url) setTimeout(() => URL.revokeObjectURL(old), 1500); if (this.s && this.seen() === i) this.image(); }
  forget() { this.pics = []; this.s = null; this.at = null; }
  /** which castle is on the picture: my own or the one I am aiming at */
  seen() { return this.tab === "hide" || typeof this.at !== "number" ? this.s.me : this.at; }
  image() { const u = this.pics[this.seen()] || ""; for (const i of this.root.querySelectorAll("img")) if (i.dataset.u !== u) { i.dataset.u = u; if (u) i.src = u; else i.removeAttribute("src"); } this.root.classList.toggle("blank", !u); }
  get kind() { return this.tab === "hide" ? "hide" : typeof this.at === "number" ? "aim" : this.at; }
  /** places one can tap: those that stand, and with REBUILD those that will stand again */
  open(p, i) { return p[2] > 0 || this.kind === "hide" && this.at === "build" && p[2] === 0 && i < 5; }

  // ---- drawing
  paint() {
    const s = this.s, R = this.root, me = s.l[s.me], kind = this.kind, build = this.at === "build", here = this.shots.map((q, k) => ({ ...q, k })).filter(q => q.at === this.at), hide = kind === "hide";
    R.dataset.tab = this.tab; R.dataset.lock = this.locked ? 1 : 0; R.dataset.kind = kind; for (const b of R.querySelectorAll(".tabs button")) { b.setAttribute("aria-selected", b.dataset.t === this.tab); b.hidden = !me.a && b.dataset.t === "hide"; } this.image();
    const list = s.l.map((q, i) => i !== s.me && q.a ? `<button data-at="${i}" aria-pressed="${this.at === i}" aria-label="${esc(q.n || NAMES[q.c])}, ${q.h} hearts">${badge(q.c, i)}${hearts(q.h, 0)}${"<u></u>".repeat(this.shots.filter(x => x.at === i).length)}</button>` : "").join("") + (s.o === 1 && me.a ? `<button data-at="balloon" class="extra" aria-pressed="${this.at === "balloon"}" aria-label="Balloon, one heart">${ICON.balloon}<small>+1</small></button>` : "") + (me.a && s.build > 0 ? `<button data-at="build" class="extra" aria-pressed="${build}" aria-label="Rebuild, ${s.build} left">${ICON.hammer}<small>${s.build}x</small></button>` : ""), t = $(".targets", R); if (t.dataset.o !== list) { t.dataset.o = list; t.innerHTML = list; }
    const c = s.l[this.seen()], sp = $(".spots", R), spots = (kind === "hide" || kind === "aim" ? c.s || [] : []).map((p, i) => { if (!this.open(p, i)) return ""; const on = hide && this.hidden === i; return `<button data-s="${i}" style="left:${p[0] * 100}%;top:${p[1] * 100}%" class="${on ? "on" : ""}${!hide && here.some(q => q.spot === i) ? " hit" : ""}${!hide && c.w === i ? " was" : ""}" aria-label="Spot ${i + 1}">${on || i === 5 ? ICON.crown : i + 1}</button>`; }).join(""); if (sp.dataset.o !== spots) { sp.dataset.o = spots; sp.innerHTML = spots; }
    R.querySelectorAll(".cross").forEach((x, k) => { const q = kind === "aim" ? here.find(q => q.k === k) : null; x.hidden = !q; if (q) { x.style.left = q.x * 100 + "%"; x.style.top = q.y * 100 + "%"; x.style.color = COLORS[me.c]; } });
    const need = s.b - this.shots.length, ok = hide || kind !== "aim" || need <= 0; $(".note", R).textContent = kind === "build" ? "Your castle grows back, but you do not shoot" : kind === "balloon" ? "The first to fire gets a heart" : kind === "aim" ? c.n || "" : ""; $(".help", R).textContent = this.locked ? "Ready" : hide ? this.hidden === null ? "Tap a number to hide your king" : "Nobody can see him" : kind !== "aim" ? "" : need > 0 ? s.b > 1 ? `Tap where to shoot, ${need} to go` : "Tap where to shoot" : here.length ? "Drag to move it a little" : "";
    const f = $(".fire", R); f.disabled = !ok; setWord($("span", f), hide ? "NEXT" : kind === "build" ? "REBUILD" : "FIRE");
  }
  ring() { const s = this.s, r = $(".ring", this.root); if (!s || !r?.offsetWidth) return; const left = Math.max(0, (s.end - this.now()) / 1000), n = Math.ceil(left), b = $("b", r); r.style.setProperty("--f", Math.min(1, left / s.lim)); r.classList.toggle("low", n <= 5); if (b.textContent !== String(n)) { b.textContent = n; if (n <= 5 && n > 0 && !this.locked && this.was !== n) navigator.vibrate?.(12); this.was = n; } }

  // ---- what the player does
  show(t) { if (t === "hide" && !this.s.l[this.s.me].a) return; clearTimeout(this.later); this.tab = t; this.paint(); }
  pick(at) {
    if (this.locked) return; const back = typeof this.at !== "number"; this.at = at = at === "build" || at === "balloon" ? at : +at; this.sound("click");
    if (typeof at !== "number") { this.shots = []; this.cur = 0; this.send(at === "build" ? "b" : "o"); } else if (back) this.send("n"); if (at !== "build" && this.hidden !== null && !(this.s.l[this.s.me].s[this.hidden]?.[2] > 0)) this.hidden = null; this.paint();
  }
  tapSpot(i) {
    if (this.tab === "hide") { this.hidden = i; this.send("h|" + i); this.sound("click"); this.buzz(); this.paint(); clearTimeout(this.later); if (this.at !== "build") this.later = setTimeout(() => { if (!this.locked && this.tab === "hide") this.show("aim"); }, 480); return; }
    const p = this.s.l[this.at].s[i], old = this.shots.findIndex(q => q.at === this.at && q.spot === i); if (old >= 0) { this.cur = old; return; } this.mark({ at: this.at, x: p[0], y: p[1], spot: i });
  }
  /** a new mark: the next free ball, or the one that has been lying there the longest */
  mark(q) { const k = this.shots.length < this.s.b ? this.shots.length : (this.cur + 1) % this.s.b; this.shots[k] = q; this.cur = k; this.tell(true); this.sound("mark"); this.buzz(); this.paint(); const x = this.root.querySelectorAll(".cross")[k]; x.classList.remove("new"); x.offsetWidth; x.classList.add("new"); }
  slide(x, y) { const q = this.shots[this.cur]; if (!q || q.at !== this.at) return; Object.assign(q, { x: Math.max(0.02, Math.min(0.98, x)), y: Math.max(0.02, Math.min(0.98, y)), spot: -1 }); this.tell(); this.paint(); }
  tell(now) { clearTimeout(this.soon); const k = this.cur, go = () => { this.sent = performance.now(); const q = this.shots[k]; if (q && !this.locked) this.send(`a|${k}|${q.at}|${q.x.toFixed(4)}|${q.y.toFixed(4)}|${q.spot}`); }, wait = 100 - (performance.now() - this.sent); now || wait <= 0 ? go() : this.soon = setTimeout(go, wait); }
  buzz() { navigator.vibrate?.(10); }
  near(x, y, r) { let best = -1, d = r; (this.s.l[this.seen()].s || []).forEach((p, i) => { if (!this.open(p, i)) return; const e = Math.hypot(p[0] - x, (p[1] - y) / 0.8); if (e < d) { d = e; best = i; } }); return best; }
  down(e) { if (!this.s || this.locked || this.touch && !e.isPrimary) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); const r = $(".box", this.root).getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; let from = null, d = 9; if (this.kind === "aim") this.shots.forEach((q, k) => { const a = Math.hypot(q.x - x, (q.y - y) / 0.8); if (q.at === this.at && a < d) { d = a; from = { k, x: q.x, y: q.y }; } }); this.touch = { id: e.pointerId, r, x: e.clientX, y: e.clientY, far: false, from }; }
  move(e) { const t = this.touch; if (!t || t.id !== e.pointerId || this.locked) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; if (!t.far && Math.hypot(dx, dy) < 7) return; if (!t.far) { t.far = true; if (this.kind !== "aim") return; if (!t.from) { this.mark({ at: this.at, x: (t.x - t.r.left) / t.r.width, y: (t.y - t.r.top) / t.r.height, spot: -1 }); const q = this.shots[this.cur]; t.from = { k: this.cur, x: q.x, y: q.y }; } this.cur = t.from.k; } if (this.kind === "aim" && t.from) this.slide(t.from.x + dx / t.r.width * 0.55, t.from.y + dy / t.r.height * 0.55); }
  up(e) { const t = this.touch; if (!t || t.id !== e.pointerId) return; this.touch = null; if (this.locked) return; if (t.far) { if (this.kind === "aim") this.tell(true); return; } const x = (e.clientX - t.r.left) / t.r.width, y = (e.clientY - t.r.top) / t.r.height, i = this.kind === "hide" || this.kind === "aim" ? this.near(x, y, Math.max(0.075, 30 / t.r.width)) : -1; if (i >= 0) this.tapSpot(i); else if (this.kind === "aim") this.mark({ at: this.at, x: Math.max(0.02, Math.min(0.98, x)), y: Math.max(0.02, Math.min(0.98, y)), spot: -1 }); }
  fire() { if (this.locked || !this.s) return; if (this.tab === "hide") { this.show("aim"); return; } if (typeof this.at === "number" && this.shots.length < this.s.b) return; clearTimeout(this.soon); this.shots.forEach((q, k) => { this.cur = k; this.tell(true); }); this.locked = true; this.send("f|1"); this.sound("ready"); navigator.vibrate?.([14, 40, 24]); this.paint(); }
  change() { if (!this.locked) return; this.locked = false; this.send("f|0"); this.paint(); }
  /** the game did not accept it, for example because somebody else was faster at the balloon */
  refuse() { this.locked = false; this.taken(); }
  taken() { if (!this.s) return; if (this.s.o === 1) this.s.o = 2; if (this.at === "balloon" && !this.locked) this.at = null; this.set(this.s); if (this.at === null) { this.at = this.s.l.findIndex((q, i) => i !== this.s.me && q.a); this.paint(); } }
  key(e) {
    if (!this.s) return false; const k = e.key; if (/^[1-6]$/.test(k)) { const i = +k - 1, p = this.s.l[this.seen()].s?.[i]; if (!this.locked && p && (this.kind === "hide" || this.kind === "aim") && this.open(p, i)) this.tapSpot(i); return true; }
    if (k === "Enter" || k === " ") { this.locked ? this.change() : this.fire(); return true; } if (this.locked) return false; const l = [...this.root.querySelectorAll(".targets button")].map(b => b.dataset.at), i = l.indexOf(String(this.at)); if (k === "Tab" || k === "ArrowRight" || k === "ArrowLeft") { if (this.tab === "hide") this.show("aim"); else this.pick(l[(i + (k === "ArrowLeft" || e.shiftKey ? l.length - 1 : 1)) % l.length]); return true; }
    const c = L.indexOf(k.toUpperCase()); if (k.length === 1 && c >= 0 && l.includes(String(c))) { if (this.tab === "hide") this.show("aim"); this.pick(String(c)); return true; } return false;
  }
}

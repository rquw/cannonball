// First: where do I hide? Then: where do I shoot? The same panel on a phone and next to the host's picture.
import { words, setWord } from "./letters.js"; import { COLORS, NAMES } from "./render.js"; import { king, ghost, shadow, hand, mix } from "./king.js";
const $ = (s, r) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), L = "ABCDEFGH", still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cut = m => m.flatMap((r, y) => [...r].map((c, x) => c === "1" ? `M${x} ${y}h1v1h-1z` : "")).join(""), px = (m, w = m[0].length, h = m.length) => `<svg viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${cut(m)}"/></svg>`;
/** the dark line is part of the heart and no shadow, because Safari forgets to wipe shadows away */
const HEART = (d => `<svg viewBox="-.6 -.6 8.2 7.4" shape-rendering="crispEdges" aria-hidden="true"><path class="rim" d="${d}"/><path fill="currentColor" d="${d}"/></svg>`)(cut(["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"]));
export const ICON = { crown: px(["10000100001", "11001110011", "11111111111", "11111111111", "01111111110"]), check: px(["0000001", "0000011", "1000110", "1101100", "0111000", "0010000"]), hammer: px(["01111100", "11111110", "11111110", "00010000", "00010000", "00010000", "00010000", "00010000"]), balloon: px(["0011100", "0111110", "1111111", "1111111", "0111110", "0010100", "0011100"]), horn: px(["0000001100000", "0000111100010", "1111111100001", "1111111101001", "1111111101001", "1111111100001", "0110111100010", "0110001100000", "0110000000000"]), then: px(["1000", "1100", "1110", "1111", "1110", "1100", "1000"]) };
export const hearts = (n, of = 3) => `<span class="hearts" role="img" aria-label="${n} hearts">${Array.from({ length: Math.max(of, n) }, (_, i) => `<i${i < n ? "" : ' class="off"'}>${HEART}</i>`).join("")}</span>`;
export const badge = (c, i) => `<b class="badge" style="background:${COLORS[c]}">${L[i] ?? "?"}</b>`;
const CROSS = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><g fill="none" stroke-linecap="butt"><path class="dark" d="M0-31a31 31 0 100 62a31 31 0 100-62M0-46V-20M0 46V20M-46 0H-20M46 0H20"/><path class="light" d="M0-31a31 31 0 100 62a31 31 0 100-62M0-44V-22M0 44V22M-44 0H-22M44 0H22"/></g><circle r="3.5"/></svg>`;
/** my king jumps from his boat at the bottom of the picture, my balls come from somewhere else */
const BOAT = [0.42, 1.06], FAR = [0.04, 1.04], bow = (a, b, high) => { const m = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - high]; return t => [0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * m[k] + t * t * b[k]); };

export class Aim {
  /** send(text) tells the game, now() is the host's clock in milliseconds */
  constructor(root, send, now, sound = () => {}) {
    Object.assign(this, { root, send, now, sound, s: null, pics: [], tab: "hide", at: null, shots: [], cur: 0, locked: false, touch: null, sent: 0, known: {}, flights: [] }); root.classList.add("aim");
    root.innerHTML = `<header><div class="who"></div><div class="event"></div><div class="ring" role="timer"><b></b></div></header>
      <div class="steps" role="tablist"><button role="tab" data-t="hide"><i class="sign"></i><span data-word="HIDE"></span><i class="tick">${ICON.check}</i></button><i class="then">${ICON.then}</i><button role="tab" data-t="aim"><i class="sign">${CROSS}</i><span data-word="SHOOT"></span><i class="tick">${ICON.check}</i></button></div>
      <b class="ready" data-word="READY"></b><p class="ask"></p><div class="targets"></div>
      <div class="view"><div class="box"><img class="near" alt="" draggable="false"><svg class="ways" viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true"></svg><div class="spots"></div><div class="cross">${CROSS}</div><div class="cross">${CROSS}</div><i class="hand" hidden>${hand()}</i><i class="note"></i></div></div>
      <footer><button class="mend" hidden>${ICON.hammer}<span data-word="REBUILD"></span><small>instead of shooting</small></button><button class="fire"><span data-word="FIRE"></span></button><div class="done"><button class="change"><span data-word="CHANGE"></span></button><button class="honk" aria-label="Horn">${ICON.horn}</button></div></footer>`;
    this.off = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o }), box = $(".box", root);
    on($(".steps", root), "click", e => { const b = e.target.closest("[data-t]"); if (b && !this.locked) this.show(b.dataset.t); }); on($(".targets", root), "click", e => { const b = e.target.closest("[data-at]"); if (b) this.pick(b.dataset.at); }); on($(".fire", root), "click", () => this.fire()); on($(".mend", root), "click", () => this.mend()); on($(".change", root), "click", () => this.change()); on($(".honk", root), "pointerdown", () => this.send("q"));
    on(box, "pointerdown", e => this.down(e), { passive: false }); on(box, "pointermove", e => this.move(e)); on(box, "pointerup", e => this.up(e)); on(box, "pointercancel", () => { this.touch = null; }); on(box, "touchstart", e => e.preventDefault(), { passive: false }); on(window, "resize", () => this.fit());
    this.watch = new ResizeObserver(() => this.fit()); this.watch.observe($(".view", root)); words(root); this.clock = setInterval(() => this.ring(), 100);
  }
  destroy() { clearInterval(this.clock); clearInterval(this.hint); clearTimeout(this.later); clearTimeout(this.soon); this.watch.disconnect(); this.off.abort(); this.root.innerHTML = ""; this.root.classList.remove("aim"); }
  fit() { const v = $(".view", this.root), b = $(".box", this.root); if (!v || !b) return; const w = Math.max(0, Math.min(v.clientWidth - 20, (v.clientHeight - 18) * 0.8)); b.style.width = w + "px"; b.style.height = w / 0.8 + "px"; }

  // ---- what the game says
  /** s: { id of this turn, r round, end, lim, b balls, e event, el its line, me, hide, build, o balloon, lock, l: [{ c, n, h, a, w, s: [[x, y, ok]] }] } */
  set(s) {
    const fresh = !this.s || this.s.id !== s.id || this.s.me !== s.me, me = s.l[s.me]; if (!me) return; this.s = s; this.hidden = s.hide ?? null;
    if (fresh) { this.locked = !!s.lock; this.touch = null; this.shots = []; this.cur = 0; this.was = 0; clearTimeout(this.later); clearInterval(this.hint); this.hint = 0; this.land(); for (const o of this.root.querySelectorAll(".old")) o.remove(); if (typeof this.at !== "number" || !s.l[this.at]?.a || this.at === s.me) { this.at = null; for (let k = 1; k < s.l.length && this.at === null; k++) { const j = (s.me + k) % s.l.length; if (s.l[j].a) this.at = j; } } this.tab = me.a && this.hidden === null ? "hide" : "aim"; }
    if (this.at === "balloon" && s.o !== 1 && !this.locked) this.at = s.l.findIndex((q, i) => i !== s.me && q.a); $(".who", this.root).innerHTML = badge(me.c, s.me) + (me.a ? hearts(me.h) : `<small>${s.spare ? "Hit a king and you are back" : "Out"}</small>`); $(".event", this.root).innerHTML = s.e ? `<b data-word="${esc(s.e)}"></b><small>${esc(s.el)}</small>` : s.b > 1 ? `<b data-word="TWO BALLS"></b>` : ""; words(this.root); this.paint(); this.ring();
  }
  /** a new picture of castle i */
  picture(i, url) { const old = this.pics[i]; this.pics[i] = url; if (old && old !== url) setTimeout(() => URL.revokeObjectURL(old), 1500); if (this.s && this.seen() === i) this.image(); }
  forget() { this.pics = []; this.s = null; this.at = null; this.touch = null; clearTimeout(this.later); clearTimeout(this.soon); clearInterval(this.hint); this.hint = 0; this.land(); }
  /** which castle is on the picture: my own or the one I am aiming at */
  seen() { return this.tab === "hide" || typeof this.at !== "number" ? this.s.me : this.at; }
  image() { const u = this.pics[this.seen()] || "", i = $(".box:not(.old) .near", this.root); if (i.dataset.u !== u) { i.dataset.u = u; if (u) i.src = u; else i.removeAttribute("src"); } this.root.classList.toggle("blank", !u); }
  get kind() { return this.tab === "hide" ? "hide" : typeof this.at === "number" ? "aim" : this.at; }
  /** places one can tap: those that stand, and with REBUILD those that will stand again */
  open(p, i) { return p[2] > 0 || this.kind === "hide" && this.at === "build" && p[2] === 0 && i < 5; }

  // ---- drawing
  paint() {
    const s = this.s, R = this.root, me = s.l[s.me], kind = this.kind, build = this.at === "build", here = this.shots.map((q, k) => ({ ...q, k })).filter(q => q.at === this.at), hide = kind === "hide", c = s.l[this.seen()], need = s.b - this.shots.length, ok = kind !== "aim" || need <= 0;
    R.dataset.tab = this.tab; R.dataset.lock = this.locked ? 1 : 0; R.dataset.kind = kind; R.classList.toggle("single", !me.a); R.style.setProperty("--c", COLORS[c.c]); this.deep = mix(COLORS[c.c], "#0E2A35", 0.42); R.style.setProperty("--deep", this.deep); this.tint?.(); this.image();
    // the two steps
    const sign = $(".sign", R); if (sign.dataset.c !== "" + me.c) { sign.dataset.c = me.c; sign.innerHTML = king(me.c); } for (const b of R.querySelectorAll(".steps button")) { const first = b.dataset.t === "hide"; b.setAttribute("aria-selected", !this.locked && b.dataset.t === this.tab); b.disabled = first ? !me.a : me.a && this.hidden === null; b.classList.toggle("ok", first ? this.hidden !== null || !me.a : this.locked); }
    $(".ask", R).textContent = this.locked ? "Waiting for the others" : hide ? "Where do you hide?" : kind === "build" ? "Rebuild instead of shooting" : kind === "balloon" ? "The fastest gets a heart" : s.b > 1 && need === 1 ? "One more ball" : `Where does ${c.n || L[this.at]} hide?`;
    const list = s.l.map((q, i) => i !== s.me && q.a ? `<button data-at="${i}" aria-pressed="${this.at === i}" aria-label="${esc(q.n || NAMES[q.c])}, ${q.h} hearts">${badge(q.c, i)}${hearts(q.h, 0)}${"<u></u>".repeat(this.shots.filter(x => x.at === i).length)}</button>` : "").join("") + (s.o === 1 && me.a ? `<button data-at="balloon" class="extra" aria-pressed="${this.at === "balloon"}" aria-label="Balloon, one heart">${ICON.balloon}<small>+1</small></button>` : "") + (build ? `<button data-at="build" class="extra" aria-pressed="true" aria-label="Rebuild">${ICON.hammer}<small>${s.build}x</small></button>` : ""), t = $(".targets", R); if (t.dataset.o !== list) { t.dataset.o = list; t.innerHTML = list; }
    // my king and the places for him, or the places where somebody else's king could be
    const sp = $(".spots", R), spots = (hide || kind === "aim" ? c.s || [] : []).map((p, i) => { if (!this.open(p, i)) return ""; const on = hide && this.hidden === i, hit = !hide && here.some(q => q.spot === i); return `<button data-s="${i}" style="left:${p[0] * 100}%;top:${p[1] * 100}%" class="${on ? "on" : hit ? "hit" : "free"}" aria-label="Spot ${i + 1}">${on || !hide && i === 5 ? king(c.c) : hide ? ghost(c.c) : shadow(c.c)}${on ? `<em>${ICON.check}</em>` : ""}${!hide && c.w === i && i < 5 ? `<i>${ICON.crown}</i>` : ""}</button>`; }).join(""); if (sp.dataset.o !== spots) { sp.dataset.o = spots; sp.innerHTML = spots; }
    R.querySelectorAll(".box:not(.old) .cross").forEach((x, k) => { const q = kind === "aim" ? here.find(q => q.k === k) : null; x.hidden = !q; if (q) { x.style.left = q.x * 100 + "%"; x.style.top = q.y * 100 + "%"; x.style.color = COLORS[me.c]; } });
    const ways = kind === "aim" ? here.map(q => { const d = `M${FAR[0] * 100} ${FAR[1] * 125}Q${(FAR[0] + q.x) * 50} ${(q.y - 0.3) * 125} ${q.x * 100} ${q.y * 125}`; return `<path class="under" d="${d}"/><path d="${d}"/>`; }).join("") : "", w = $(".box:not(.old) .ways", R); if (w.dataset.o !== ways) { w.dataset.o = ways; w.innerHTML = ways; }
    $(".note", R).innerHTML = kind === "build" ? ICON.hammer : kind === "balloon" ? ICON.balloon : ""; const m = $(".mend", R); m.hidden = !hide || !me.a || !s.build || !build && !(me.s || []).some((p, i) => i < 5 && !p[2]); m.setAttribute("aria-pressed", build); const f = $(".fire", R); f.disabled = !ok; setWord($("span", f), kind === "build" ? "REBUILD" : "FIRE"); this.guide();
  }
  ring() { const s = this.s, r = $(".ring", this.root); if (!s || !r?.offsetWidth) return; const left = Math.max(0, (s.end - this.now()) / 1000), n = Math.ceil(left), b = $("b", r); r.style.setProperty("--f", Math.min(1, left / s.lim)); r.classList.toggle("low", n <= 5); if (b.textContent !== String(n)) { b.textContent = n; if (n <= 5 && n > 0 && !this.locked && this.was !== n) navigator.vibrate?.(12); this.was = n; } }
  /** whoever plays for the first time sees a hand that taps from place to place */
  guide() {
    const h = $(".box:not(.old) .hand", this.root), t = this.kind, on = !this.locked && !this.known[t] && (t === "hide" ? this.hidden === null : t === "aim" && !this.shots.length); if (on && this.hint && this.hints === t) return; clearInterval(this.hint); this.hint = 0; this.hints = t; h.hidden = !on; if (!on) return;
    let n = 0; const go = () => { const l = (this.s?.l[this.seen()].s || []).map((p, i) => [p, i]).filter(([p, i]) => this.open(p, i)); if (!l.length) return; const [p, i] = l[[2, 0, 4, 1, 3][n++ % 5] % l.length]; h.style.left = p[0] * 100 + "%"; h.style.top = p[1] * 100 + "%"; for (const b of this.root.querySelectorAll(".box:not(.old) .spots button")) b.classList.toggle("tap", +b.dataset.s === i); }; go(); this.hint = setInterval(go, 1300);
  }
  /** something flies to a point of the picture */
  fly(k, cls, inside, from, to, ms, high, done) {
    this.flights[k]?.(); const box = $(".box:not(.old)", this.root); if (still || !box.animate || !box.offsetWidth) { done(); return; } const e = document.createElement("i"), f = bow(from, to, high); e.className = "flying " + cls; e.innerHTML = inside; box.append(e); let over = false; const end = () => { if (over) return; over = true; e.remove(); this.flights[k] = null; done(); };
    e.animate(Array.from({ length: 13 }, (_, i) => { const [x, y] = f(i / 12); return { left: x * 100 + "%", top: y * 100 + "%" }; }), { duration: ms, easing: "cubic-bezier(.3,.1,.7,.9)" }).onfinish = end; this.flights[k] = end;
  }
  land() { for (const f of this.flights) f?.(); }
  /** the old picture leaves on one side, the new one comes in from the other, both change their size on the way */
  turn(change, way) {
    const box = $(".box:not(.old)", this.root); this.land(); for (const o of this.root.querySelectorAll(".old")) o.remove(); if (still || !box.animate || !box.offsetWidth) { change(); return; } const a = box.getBoundingClientRect(), old = box.cloneNode(true); old.classList.add("old"); $(".hand", old).hidden = true; change(); this.fit(); const b = box.getBoundingClientRect(); old.style.width = box.style.width; old.style.height = box.style.height; box.after(old);
    const k = a.width / b.width, y = (a.top + a.height / 2 - b.top - b.height / 2) * box.offsetWidth / b.width, at = (x, y, k) => ({ transform: `translate(${x}%, ${y}px) scale(${k})` }), how = { duration: 400, easing: "cubic-bezier(.45,0,.15,1)", fill: "both" }; old.animate([at(0, y, k), at(-118 * way, 0, 1)], how).onfinish = () => old.remove(); box.animate([at(118 * way * k, y, k), at(0, 0, 1)], { ...how, fill: "none" });
  }

  // ---- what the player does
  show(t) { const me = this.s.l[this.s.me]; if (t === "hide" ? !me.a : me.a && this.hidden === null) return; clearTimeout(this.later); if (t === this.tab) return; this.turn(() => { this.tab = t; this.paint(); }, t === "aim" ? 1 : -1); }
  pick(at) {
    if (this.locked) return; const from = this.at, back = typeof from !== "number"; at = at === "build" || at === "balloon" ? at : +at; if (at === from) return; this.sound("click");
    this.turn(() => { this.at = at; if (typeof at !== "number") { this.shots = []; this.cur = 0; this.send(at === "build" ? "b" : "o"); } else if (back) this.send("n"); this.paint(); }, typeof at === "number" && !back && at < from ? -1 : 1);
    if (at !== "build" && this.hidden !== null && !(this.s.l[this.s.me].s[this.hidden]?.[2] > 0)) { this.hidden = null; this.show("hide"); }      // that place is gone without rebuilding
  }
  /** my castle grows back, the cannon has a break */
  mend() {
    if (this.locked || !this.s) return; const s = this.s, on = this.at !== "build"; clearTimeout(this.later); this.sound("click"); this.shots = []; this.cur = 0; this.at = on ? "build" : s.l.findIndex((q, i) => i !== s.me && q.a); this.send(on ? "b" : "n"); if (!on && this.hidden !== null && !(s.l[s.me].s[this.hidden]?.[2] > 0)) this.hidden = null; this.paint(); if (this.hidden !== null) this.show("aim");
  }
  tapSpot(i) {
    this.known[this.kind] = true; if (this.tab === "hide") { const p = this.s.l[this.s.me].s[i]; this.hidden = i; this.send("h|" + i); this.sound("click"); this.buzz(); this.paint(); const b = $(".box:not(.old) .spots .on", this.root); b?.classList.add("wait"); this.fly(0, "jump", king(this.s.l[this.s.me].c), BOAT, p, 420, 0.22, () => { b?.classList.remove("wait"); b?.classList.add("down"); }); clearTimeout(this.later); this.later = setTimeout(() => { if (!this.locked && this.tab === "hide") this.show("aim"); }, 1050); return; }
    const p = this.s.l[this.at].s[i], old = this.shots.findIndex(q => q.at === this.at && q.spot === i); if (old >= 0) { this.cur = old; return; } this.mark({ at: this.at, x: p[0], y: p[1], spot: i });
  }
  /** a new mark: the next free ball, or the one that has been lying there the longest */
  mark(q, fly = true) {
    const k = this.shots.length < this.s.b ? this.shots.length : (this.cur + 1) % this.s.b; this.known.aim = true; this.shots[k] = q; this.cur = k; this.tell(true); this.buzz(); this.paint(); const x = this.root.querySelectorAll(".box:not(.old) .cross")[k], hit = () => { x.classList.remove("wait", "new"); x.offsetWidth; x.classList.add("new"); this.sound("mark"); }; if (!fly) { hit(); return; } this.sound("click"); x.classList.add("wait"); this.fly(k + 1, "ball", "", FAR, [q.x, q.y], 380, 0.3, hit);
  }
  slide(x, y) { const q = this.shots[this.cur]; if (!q || q.at !== this.at) return; Object.assign(q, { x: Math.max(0.02, Math.min(0.98, x)), y: Math.max(0.02, Math.min(0.98, y)), spot: -1 }); this.tell(); this.paint(); }
  tell(now) { clearTimeout(this.soon); const k = this.cur, go = () => { this.sent = performance.now(); const q = this.shots[k]; if (q && !this.locked) this.send(`a|${k}|${q.at}|${q.x.toFixed(4)}|${q.y.toFixed(4)}|${q.spot}`); }, wait = 100 - (performance.now() - this.sent); now || wait <= 0 ? go() : this.soon = setTimeout(go, wait); }
  buzz() { navigator.vibrate?.(10); }
  near(x, y, r) { let best = -1, d = r; (this.s.l[this.seen()].s || []).forEach((p, i) => { if (!this.open(p, i)) return; const e = Math.hypot(p[0] - x, (p[1] - y) / 0.8); if (e < d) { d = e; best = i; } }); return best; }
  down(e) { if (!this.s || this.locked || this.touch && !e.isPrimary) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); const r = $(".box:not(.old)", this.root).getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; let from = null, d = 9; if (this.kind === "aim") this.shots.forEach((q, k) => { const a = Math.hypot(q.x - x, (q.y - y) / 0.8); if (q.at === this.at && a < d) { d = a; from = { k, x: q.x, y: q.y }; } }); this.touch = { id: e.pointerId, r, x: e.clientX, y: e.clientY, far: false, from }; }
  move(e) { const t = this.touch; if (!t || t.id !== e.pointerId || this.locked) return; const dx = e.clientX - t.x, dy = e.clientY - t.y; if (!t.far && Math.hypot(dx, dy) < 9) return; if (!t.far) { t.far = true; if (this.kind !== "aim") return; if (!t.from) { this.mark({ at: this.at, x: (t.x - t.r.left) / t.r.width, y: (t.y - t.r.top) / t.r.height, spot: -1 }, false); const q = this.shots[this.cur]; t.from = { k: this.cur, x: q.x, y: q.y }; } this.cur = t.from.k; this.land(); } if (this.kind === "aim" && t.from) this.slide(t.from.x + dx / t.r.width * 0.55, t.from.y + dy / t.r.height * 0.55); }
  up(e) { const t = this.touch; if (!t || t.id !== e.pointerId) return; this.touch = null; if (this.locked) return; if (t.far) { if (this.kind === "aim") this.tell(true); return; } const x = (e.clientX - t.r.left) / t.r.width, y = (e.clientY - t.r.top) / t.r.height, i = this.kind === "hide" || this.kind === "aim" ? this.near(x, y, Math.max(0.11, 34 / t.r.width)) : -1; if (i >= 0) this.tapSpot(i); else if (this.kind === "aim") this.mark({ at: this.at, x: Math.max(0.02, Math.min(0.98, x)), y: Math.max(0.02, Math.min(0.98, y)), spot: -1 }); }
  fire() { if (this.locked || !this.s) return; const me = this.s.l[this.s.me]; if (me.a && this.hidden === null) { this.show("hide"); return; } if (this.tab === "hide") { this.show("aim"); return; } if (typeof this.at === "number" && this.shots.length < this.s.b) return; clearTimeout(this.soon); this.shots.forEach((q, k) => { this.cur = k; this.tell(true); }); this.locked = true; this.send("f|1"); this.sound("ready"); navigator.vibrate?.([14, 40, 24]); this.paint(); }
  change() { if (!this.locked) return; this.locked = false; this.send("f|0"); this.paint(); }
  /** the line was down for a moment and the game may have missed something: say it all again */
  again(hidden) {
    if (typeof this.at !== "number") this.send(this.at === "build" ? "b" : "o"); if (hidden !== null && hidden !== this.hidden) { this.hidden = hidden; this.send("h|" + hidden); } const cur = this.cur, lock = this.locked; this.locked = false; this.shots.forEach((q, k) => { this.cur = k; this.tell(true); }); this.cur = cur; this.locked = lock; if (lock !== !!this.s.lock) this.send("f|" + (lock ? 1 : 0)); this.paint();
  }
  /** the game did not accept it, for example because somebody else was faster at the balloon */
  refuse() { this.locked = false; this.taken(); }
  taken() { if (!this.s) return; if (this.s.o === 1) this.s.o = 2; if (this.at === "balloon" && !this.locked) this.at = null; const h = this.hidden; this.set(this.s); this.hidden = h; if (this.at === null) this.at = this.s.l.findIndex((q, i) => i !== this.s.me && q.a); this.paint(); }
  key(e) {
    if (!this.s) return false; const k = e.key; if (/^[1-6]$/.test(k)) { const i = +k - 1, p = this.s.l[this.seen()].s?.[i]; if (!this.locked && p && (this.kind === "hide" || this.kind === "aim") && this.open(p, i)) this.tapSpot(i); return true; }
    if (k === "Enter" || k === " ") { this.locked ? this.change() : this.fire(); return true; } if (this.locked) return false; const l = [...this.root.querySelectorAll(".targets button")].map(b => b.dataset.at), i = l.indexOf(String(this.at)); if (k === "Tab" || k === "ArrowRight" || k === "ArrowLeft") { if (this.tab === "hide") this.show("aim"); else this.pick(l[(i + (k === "ArrowLeft" || e.shiftKey ? l.length - 1 : 1)) % l.length]); return true; }
    const c = L.indexOf(k.toUpperCase()); if (k.length === 1 && c >= 0 && l.includes(String(c))) { if (this.tab === "hide") this.show("aim"); if (this.tab === "aim") this.pick(String(c)); return true; } return false;
  }
}

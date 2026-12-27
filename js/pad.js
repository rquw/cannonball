// Somebody who joined with a phone, a tablet or another computer.
import { Player } from "./rooms.js"; import { words, setWord } from "./letters.js"; import { Aim, ICON, hearts, badge } from "./aim.js"; import { Screen } from "./live.js"; import { COLORS } from "./render.js";
const $ = (s, r = document) => r.querySelector(s), WHY = { none: "There is no game with this code.", full: "This room is full.", kicked: "The host took you out.", left: "The host has left." }, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), L = "ABCDEFGH";
export class Pad {
  constructor(root, sound, { code, name, base, leave }) {
    Object.assign(this, { root, sound, leave, name, me: null });
    root.innerHTML = `<canvas class="live"></canvas><div class="card"><div class="info"><div class="big"></div><p class="line" role="status">Connecting</p></div><div class="acts"><div class="crowd"></div><div class="vote"></div><button class="honk" aria-label="Horn">${ICON.horn}</button><button class="go" hidden><i></i><b></b></button></div></div><div class="panel"></div><button class="exit" aria-label="Leave"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button><button class="mute" aria-label="Sound" hidden></button>`;
    this.live = new Screen($(".live", root)); this.off = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o });
    this.aim = new Aim($(".panel", root), m => this.room.send(m), () => this.room.now(), n => this.me?.on && sound.play(n, 0.5));
    on(root, "pointerdown", () => { if (!this.woke) { this.woke = true; this.awake(); } if (this.me?.on) sound.start(); }); on(window, "contextmenu", e => e.preventDefault()); on(document, "visibilitychange", () => { if (!document.hidden) { this.room.wake(); this.awake(); } }); on($(".exit", root), "click", leave); on($(".mute", root), "click", () => { sound.mute(!sound.off); this.mute(); }); on($(".honk", root), "pointerdown", () => { this.room.send("q"); navigator.vibrate?.(20); });
    const go = $(".go", root); on(go, "pointerdown", e => { e.preventDefault(); go.classList.add("on"); this.hold = setTimeout(() => { go.classList.remove("on"); this.room.send("go"); navigator.vibrate?.(30); }, 550); }); for (const x of ["pointerup", "pointercancel", "pointerleave"]) on(go, x, () => { go.classList.remove("on"); clearTimeout(this.hold); });
    on(window, "keydown", e => { if (e.metaKey || e.ctrlKey || e.repeat || !this.planning) return; if (this.aim.key(e)) e.preventDefault(); }); on(go, "keydown", e => { if (e.code === "Enter") this.room.send("go"); });
    on($(".vote", root), "click", e => { const b = e.target.closest("button"); if (b) { this.mark(b); this.room.send("v|" + b.dataset.k); } }); on($(".crowd", root), "click", e => this.choose(e.target.closest("button")));
    this.room = new Player("cannonball", code, { base, on: { open: () => this.hello(), back: () => this.hello(), away: () => { this.say("Waiting for the host"); $(".go", root).hidden = true; }, message: d => this.message(d), closed: (why, extra) => this.closed(why, extra) } }); this.mute();
  }
  destroy() { this.over = true; this.sound.sea(0); this.aim.destroy(); this.live.close(); this.off.abort(); this.room.close(); this.lock?.release?.(); this.film?.remove(); this.root.innerHTML = ""; this.root.className = ""; }
  hello() { this.room.send("hi|" + this.name); }
  say(t) { const l = $(".line", this.root); if (l.innerHTML !== t) l.innerHTML = t; }
  mark(b) { for (const o of b.parentNode.children) o.setAttribute("aria-pressed", o === b); navigator.vibrate?.(10); }
  mute() { $(".mute", this.root).innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>${this.sound.off ? '<path d="M16 9l6 6m0-6l-6 6"/>' : '<path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'}</svg>`; }
  /** keeps the phone from falling asleep while the balls fly */
  async awake() { try { if (navigator.wakeLock) { this.lock = await navigator.wakeLock.request("screen"); return; } } catch {} if (this.film) { this.film.play().catch(() => {}); return; } const v = this.film = document.createElement("video"); v.src = "awake.mp4"; v.loop = v.muted = v.playsInline = true; v.setAttribute("playsinline", ""); v.className = "film"; document.body.append(v); v.play().catch(() => {}); }
  closed(why, extra) { if (why === "game" && extra) { location.replace(location.href.replace("/cannonball/", `/${extra}/`)); return; } this.root.className = "dead"; this.planning = false; this.say(WHY[why] || "The line is gone."); }

  message(d) {
    if (typeof d !== "string") { const u = new Uint8Array(d); if (u[0] === 1) this.aim.picture(u[1], URL.createObjectURL(new Blob([u.subarray(2)], { type: "image/jpeg" }))); else if (u[0] > 1) { this.live.feed(u); if (!this.shown) { this.shown = true; this.root.classList.add("seen"); } } return; }
    const i = d.indexOf("|"), what = i < 0 ? d : d.slice(0, i), rest = d.slice(i + 1);
    if (what === "who") this.hello(); else if (what === "bye") { this.room.close(); this.closed("left"); } else if (what === "move") { this.room.close(); /^\d{5}$/.test(rest) ? location.hash = rest : /^https?:\/\/[\w.:/#-]+$/.test(rest) && (location.href = rest); }
    else if (what === "me") { const old = this.me; this.me = JSON.parse(rest); this.status(old); } else if (what === "P") { const p = JSON.parse(rest); this.plan = p; if (this.me && !this.me.q) { this.aim.set(p); this.planning = true; this.status(this.me); } else this.booth(); } else if (what === "taken") this.aim.taken(); else if (what === "no") this.aim.refuse(); else if (what === "new") this.aim.forget();
    else if (what === "V") this.live.config(rest); else if (what === "S") { for (const s of rest.split(";")) { const [n, l, x] = s.split(","); this.sound.play(n, +l, +x); } }
    else if (what === "x") { if (rest === "hit") navigator.vibrate?.([30, 30, 60]); else if (rest === "ouch") navigator.vibrate?.([90, 40, 160]); else if (rest === "back") navigator.vibrate?.([40, 40, 40, 40, 200]); this.root.dataset.x = rest; clearTimeout(this.xt); this.xt = setTimeout(() => delete this.root.dataset.x, 1400); }
  }
  status(old) {
    const m = this.me, R = this.root; this.planning = m.p === "plan" && !m.q && !!this.plan && (m.a || m.sp) && this.plan.r === m.r; R.className = "on" + (m.on ? " online" : "") + (this.planning ? " planning" : "") + (m.q ? " watching" : "") + (m.v || m.q && m.p === "plan" ? " asks" : "") + (this.shown ? " seen" : ""); $(".mute", R).hidden = !m.on; if (m.on && this.woke) this.sound.start(); this.sound.sea(m.on ? 0.4 : 0);
    const big = $(".big", R), look = m.q ? "" : `<div class="me">${badge(m.c, m.i)}${m.n ? `<span>${esc(m.n)}</span>` : ""}${m.w ? `<em>${ICON.crown}${m.w}</em>` : ""}</div>` + (m.p === "lobby" || m.p === "end" ? "" : m.a ? hearts(m.h) : ""); if (big.dataset.o !== look) { big.dataset.o = look; big.innerHTML = look; } R.style.setProperty("--mine", COLORS[m.c] || "#888");
    this.say(m.p === "lobby" ? (m.q ? "Every castle is taken. You vote with the crowd." : m.on ? "" : "Your castle is on the big screen") : m.p === "end" ? (m.won ? "The sea is yours" : m.wn ? `${esc(m.wn)} wins` : "") : m.q ? "" : m.p === "plan" ? (m.a || m.sp ? "" : "Out") : !m.a ? (m.sp ? "Hit a king and you are back" : "Out") : m.on ? "" : "Look up"); const go = $(".go", R); go.hidden = !(m.s && (m.p === "lobby" || m.p === "end" && m.g)); $("b", go).textContent = m.p === "end" ? "Hold for a new match" : "Hold to start"; $(".honk", R).hidden = !!m.q;
    const v = $(".vote", R), key = m.v ? m.v.join() : ""; if (v.dataset.o !== key) { v.dataset.o = key; v.innerHTML = m.v ? `<p>What comes next?</p>` + m.v.map((g, k) => `<button data-k="${k}" aria-pressed="false"><span data-word="${esc(g)}"></span></button>`).join("") : ""; words(v); } this.booth(); if (old && m.w > old.w) navigator.vibrate?.([40, 40, 40, 40, 240]); this.aim.fit();
  }
  /** no castle of your own: one vote for the shot and one for the hiding place of the crowd's king */
  booth() {
    const c = $(".crowd", this.root), m = this.me, p = this.plan; if (!m?.q || m.p !== "plan" || !p) { c.innerHTML = ""; c.dataset.o = ""; return; } const key = p.r + ""; if (c.dataset.o === key) return; c.dataset.o = key; this.pick = {}; const five = [1, 2, 3, 4, 5].map(n => `<button data-n="${n - 1}">${n}</button>`).join("");
    c.innerHTML = `<p>Shoot at</p><div data-g="at">${p.l.map((q, i) => q.a && i !== p.crowd ? `<button data-n="${i}" style="background:${COLORS[q.c]};color:#fff">${L[i]}</button>` : "").join("")}</div><div data-g="spot">${five}</div>${p.crowd >= 0 ? `<p>Hide our king on</p><div data-g="hide">${five}</div>` : ""}`;
  }
  choose(b) { if (!b) return; this.mark(b); const g = b.parentNode.dataset.g; this.pick[g] = +b.dataset.n; if (g === "hide") this.room.send("d|" + this.pick.hide); else if (this.pick.at >= 0 && this.pick.spot >= 0) this.room.send(`c|${this.pick.at}|${this.pick.spot}`); }
}

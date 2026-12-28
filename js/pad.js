// Somebody who joined with a phone, a tablet or another computer.
import { Player } from "./rooms.js"; import { words, setWord } from "./letters.js"; import { Aim, ICON, hearts, badge } from "./aim.js"; import { Screen } from "./live.js"; import { COLORS } from "./render.js"; import { king } from "./king.js"; import { bars } from "./bars.js";
const $ = (s, r = document) => r.querySelector(s), WHY = { none: "There is no game with this code.", full: "This room is full.", kicked: "The host took you out.", left: "The host has left." }, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export class Pad {
  constructor(root, sound, { code, name, base, leave, retry }) {
    Object.assign(this, { root, sound, leave, name, me: null, since: 0, shade: "" });
    root.innerHTML = `<canvas class="live"></canvas><div class="card"><div class="info"><div class="big"></div><p class="line" role="status">Connecting</p></div><div class="acts"><button class="honk" aria-label="Horn">${ICON.horn}</button><button class="go" hidden><span data-word="START"></span></button></div><button class="again" hidden>Try again</button></div><div class="panel"></div><button class="exit" aria-label="Leave"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button><button class="mute" aria-label="Sound" hidden></button>`;
    this.live = new Screen($(".live", root)); this.off = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o });
    this.aim = new Aim($(".panel", root), m => this.room.send(m), () => this.room.now(), n => this.me?.on && sound.play(n, 0.5)); this.aim.tint = () => this.ground();
    on(root, "pointerdown", () => { if (!this.woke) { this.woke = true; this.awake(); } if (this.me?.on) sound.start(); }); on(window, "contextmenu", e => e.preventDefault()); on(document, "visibilitychange", () => { if (!document.hidden) { this.room.wake(); this.awake(); } }); on($(".exit", root), "click", leave); on($(".again", root), "click", () => retry(this.why)); on($(".mute", root), "click", () => { sound.mute(!sound.off); this.mute(); }); on($(".honk", root), "pointerdown", () => { this.room.send("q"); navigator.vibrate?.(20); });
    on($(".go", root), "click", () => { if (performance.now() - this.since > 700) { this.room.send("go"); navigator.vibrate?.(30); } });
    on(window, "keydown", e => { if (e.metaKey || e.ctrlKey || e.repeat || !this.planning) return; if (this.aim.key(e)) e.preventDefault(); });
    this.room = new Player("cannonball", code, { base, on: { open: () => this.hello(), back: () => this.hello(), away: () => { this.say("Waiting for the host"); $(".go", root).hidden = true; }, message: d => this.message(d), closed: (why, extra) => this.closed(why, extra) } }); this.mute();
  }
  destroy() { this.over = true; this.planning = false; this.ground(); this.sound.sea(0); this.aim.destroy(); this.live.close(); this.off.abort(); this.room.close(); this.lock?.release?.(); this.film?.remove(); this.root.innerHTML = ""; this.root.className = ""; }
  hello() { this.room.send("hi|" + this.name); }
  /** the whole phone takes the colour of the castle, up to the bars of the browser */
  ground() { const c = this.planning && this.aim.deep || ""; if (c === this.shade) return; this.shade = c; this.root.style.background = c; bars(c, "#0E2A35"); }
  say(t) { const l = $(".line", this.root); if (l.innerHTML !== t) l.innerHTML = t; }
  mute() { $(".mute", this.root).innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>${this.sound.off ? '<path d="M16 9l6 6m0-6l-6 6"/>' : '<path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'}</svg>`; }
  /** keeps the phone from falling asleep while the balls fly */
  async awake() { try { if (navigator.wakeLock) { this.lock = await navigator.wakeLock.request("screen"); return; } } catch {} if (this.film) { this.film.play().catch(() => {}); return; } const v = this.film = document.createElement("video"); v.src = "awake.mp4"; v.loop = v.muted = v.playsInline = true; v.setAttribute("playsinline", ""); v.className = "film"; document.body.append(v); v.play().catch(() => {}); }
  closed(why, extra) { const other = why === "game" && /^[a-z]{1,20}$/.test(extra) && extra; if (other) location.replace(`https://rquw.github.io/${other}/#${this.room.code}`); this.root.className = "dead"; this.planning = false; this.ground(); this.say(other ? `This code is for ${other.toUpperCase()}.` : WHY[why] || "The line is gone."); this.why = why; $(".again", this.root).hidden = !!other || why === "kicked"; }

  message(d) {
    if (typeof d !== "string") { const u = new Uint8Array(d); if (u[0] === 1) this.aim.picture(u[1], URL.createObjectURL(new Blob([u.subarray(2)], { type: "image/jpeg" }))); else if (u[0] > 1) { this.live.feed(u); if (!this.shown) { this.shown = true; this.root.classList.add("seen"); } } return; }
    const i = d.indexOf("|"), what = i < 0 ? d : d.slice(0, i), rest = d.slice(i + 1);
    if (what === "who") this.hello(); else if (what === "bye") { this.room.close(); this.closed("left"); } else if (what === "move") { this.room.close(); /^\d{5}$/.test(rest) ? location.hash = rest : /^https?:\/\/[\w.:/#-]+$/.test(rest) && (location.href = rest); }
    else if (what === "me") { const old = this.me; this.me = JSON.parse(rest); this.status(old); } else if (what === "P") { this.plan = JSON.parse(rest); if (this.plan.me >= 0) this.aim.set(this.plan); if (this.me) this.status(this.me); } else if (what === "e") { if (this.plan) this.plan.end = +rest; if (this.aim.s) this.aim.s.end = +rest; } else if (what === "taken") this.aim.taken(); else if (what === "no") this.aim.refuse(); else if (what === "new") this.aim.forget();
    else if (what === "V") this.live.config(rest); else if (what === "S") { for (const s of rest.split(";")) { const [n, l, x] = s.split(","); this.sound.play(n, +l, +x); } }
    else if (what === "x") { if (rest === "hit") navigator.vibrate?.([30, 30, 60]); else if (rest === "ouch") navigator.vibrate?.([90, 40, 160]); else if (rest === "back") navigator.vibrate?.([40, 40, 40, 40, 200]); this.root.dataset.x = rest; clearTimeout(this.xt); this.xt = setTimeout(() => delete this.root.dataset.x, 1400); }
  }
  status(old) {
    const m = this.me, R = this.root, mine = !m.q || m.cr, plan = this.plan; this.planning = m.p === "plan" && !!plan && plan.me >= 0 && plan.r === m.r; R.className = "on" + (m.on ? " online" : "") + (this.planning ? " planning" : "") + (this.shown ? " seen" : ""); this.ground(); $(".mute", R).hidden = !m.on; if (m.on && this.woke) this.sound.start(); this.sound.sea(m.on ? 0.4 : 0);
    const big = $(".big", R), look = !mine ? "" : `<div class="me"><i class="king">${king(m.c)}</i><span>${badge(m.c, m.i)}${esc(m.n)}</span>${m.w ? `<em>${ICON.crown}${m.w}</em>` : ""}</div>` + (m.p === "lobby" || m.p === "end" ? "" : m.a ? hearts(m.h) : ""); if (big.dataset.o !== look) { big.dataset.o = look; big.innerHTML = look; } R.style.setProperty("--mine", mine ? COLORS[m.c] : "#567");
    this.say(!mine ? "You play in the next match" : m.p === "lobby" ? (m.cr ? "You share this castle with the others" : m.on ? "" : "Your castle is on the big screen") : m.p === "end" ? (m.won ? "The sea is yours" : m.wn ? `${esc(m.wn)} wins` : "") : m.p !== "plan" && m.a ? m.on ? "" : "Watch the big screen" : m.a ? "" : m.sp ? "Hit a king and you are back" : "Out");
    const go = $(".go", R), was = go.hidden; go.hidden = !(m.p === "lobby" || m.p === "end" && m.g); if (was && !go.hidden) this.since = performance.now(); setWord($("span", go), m.p === "end" ? "AGAIN" : "START"); $(".honk", R).hidden = !mine; words(R); if (old && m.w > old.w) navigator.vibrate?.([40, 40, 40, 40, 240]); this.aim.fit();
  }
}

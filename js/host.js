// The screen everybody looks at: lobby, matches, who sits where.
import { MOST, TWISTS } from "./game.js"; import { COLORS, NAMES } from "./render.js"; import { Host, SERVER, clock } from "./rooms.js"; import { qr, path, copy } from "./qr.js"; import { words, setWord } from "./letters.js"; import { Aim } from "./aim.js"; import { Camera } from "./live.js"; import { awake } from "./steady.js"; import { king } from "./king.js";
export const PAGE = "rquw.github.io/cannonball", $ = (s, r = document) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pick = l => l[Math.floor(Math.random() * l.length)], SEATED = 65535;
const store = { get(k) { try { return JSON.parse(localStorage.getItem("party." + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem("party." + k, JSON.stringify(v)); } catch {} } }, session = { get(k) { try { return JSON.parse(sessionStorage.getItem("party." + k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem("party." + k, JSON.stringify(v)); } catch {} } };

export class HostGame {
  constructor(root, scene, sound, app, leave) {
    // people: { id, n, name, wins, here, left }. table: { c, who, crowd }, one entry for every castle, "who" is empty when a bot sits there
    Object.assign(this, { root, scene, sound, app, leave, people: [], table: [], banned: new Set(), size: 4, shots: [], aims: new Map(), hides: new Map(), fired: new Set(), online: store.get("online") ?? false, noise: [], noiseAt: 0, idle: 0, sheets: 0 });
    root.innerHTML = `<div class="sheet"><div class="mode only-lobby" role="radiogroup" aria-label="Where"><button data-m="0" role="radio">LOCAL</button><button data-m="1" role="radio">ONLINE</button></div><p class="where only-lobby"></p>
      <div class="card only-lobby"></div><button class="here only-lobby"><i></i><span data-word="JOIN HERE"></span><small></small></button><div class="row only-idle"><div class="bots only-lobby"><button data-b="-1" aria-label="Fewer bots">&minus;</button><span></span><button data-b="1" aria-label="More bots">+</button></div><button class="start"><span data-word="START"></span><i></i></button></div>
      <div class="tools"><button class="mute" aria-label="Sound"></button><button class="full" aria-label="Full screen"></button><button class="exit" aria-label="Leave"></button></div>
      <button class="minus" aria-label="Remove" hidden>&times;</button><div class="desk" hidden></div></div>`;
    this.sheet = $(".sheet", root); this.off = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o });
    on(window, "keydown", e => { if (!e.metaKey) sound.start(); this.key(e); }); on(root, "pointerdown", () => sound.start()); on(window, "resize", () => this.fit()); on(window, "pagehide", () => this.room?.close()); on($(".mode", root), "click", e => { const b = e.target.closest("[data-m]"); if (b) this.where(b.dataset.m === "1"); }); on($(".bots", root), "click", e => { const b = e.target.closest("[data-b]"); if (b) this.bots(+b.dataset.b); });
    on($(".card", root), "click", e => { const b = e.target.closest("button"); if (!b) return; b.blur(); copy(`https://${PAGE}/#${this.code}`); b.textContent = "Copied"; setTimeout(() => b.textContent = "Copy link", 1600); }); on($(".here", root), "click", () => this.sitHere()); on($(".start", root), "click", () => this.start()); on($(".exit", root), "click", () => this.back()); on($(".mute", root), "click", () => { sound.mute(!sound.off); this.tools(); }); on($(".full", root), "click", () => this.app ? fetch("/full", { method: "POST" }) : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()); on(document, "fullscreenchange", () => this.tools());
    for (const t of ["pointermove", "pointerdown"]) on(root, t, e => { this.mouse = e; }); on($(".minus", root), "click", () => { const p = this.over; $(".minus", root).hidden = true; if (p) this.remove(p, !p.here); });
    sound.sea(0.5); words(root); if (!this.app && !document.documentElement.requestFullscreen) $(".full", root).hidden = true; scene.silent = false; scene.extra = {}; this.eye = new Camera(d => this.room?.send(SEATED, d), t => { this.lens = t; this.room?.send(SEATED, t); }); scene.each = now => this.each(now); scene.needed = () => this.online && this.people.some(p => p.n); awake(this.off.signal); this.where(this.online, true); this.lobby(); this.fit();
  }
  destroy() { this.over = null; this.sound.sea(0); this.scene.each = this.scene.needed = null; this.scene.extra = {}; clearTimeout(this.timer); clearTimeout(this.saw); this.off.abort(); this.desk?.destroy(); this.eye.close(); const r = this.room; if (r) { r.on = {}; r.all("bye"); setTimeout(() => r.close(), 400); } this.root.innerHTML = ""; }
  fit() { const s = Math.min(innerWidth / 1600, innerHeight / 900); this.s = s; this.ox = (innerWidth - 1600 * s) / 2; this.oy = (innerHeight - 900 * s) / 2; this.sheet.style.transform = `translate(${this.ox}px, ${this.oy}px) scale(${s})`; this.desk?.fit(); }
  back() { if (this.phase === "lobby") this.leave(); else { this.table = this.table.filter(t => t.who || t.crowd); this.lobby(); } }
  get phase() { return this.game?.phase ?? "lobby"; }
  get waiting() { return this.people.filter(p => p.n && !this.table.some(t => t.who === p)); }

  // ---- the room
  where(online, first) {
    if (!first && online === this.online) return; const before = this.room, wasOwn = !!this.app && !this.online; this.online = online; store.set("online", online); if (before) before.on = {}; this.people = this.people.filter(p => p.here); for (const t of this.table) if (t.who && !t.who.here) t.who = null; const own = !!this.app && !online, base = own ? this.app.base : SERVER, kept = first && session.get("room" + own);
    this.code = null; this.room = new Host("cannonball", { base, p2p: !online && !own, code: kept?.code, key: kept?.key, on: { open: c => { if (before && !before.over) { before.all("move|" + (own ? `http://${this.app.ip}:${this.app.port}/` : wasOwn ? `https://${PAGE}/#${c}` : c)); setTimeout(() => before.close(), 1200); } this.code = c; session.set("room" + own, { code: c, key: this.room.key }); this.card(); }, back: () => { this.card(); this.room.all("who"); }, lost: () => this.card(), join: n => { this.room.quiet(n, true); this.room.send(n, "who"); }, leave: n => this.gone(n), message: (n, d) => this.message(n, d) } });
    for (const b of this.root.querySelectorAll(".mode button")) b.setAttribute("aria-checked", (b.dataset.m === "1") === online); if (!first) this.seats(); this.card();
  }
  card() {
    const c = $(".card", this.root), own = !!this.app && !this.online, link = !this.code ? "" : own ? `http://${this.app.ip}:${this.app.port}/` : `https://${PAGE}/#${this.code}`, ok = this.code && (!own || this.app.ip), code = !link ? "" : (() => { const m = qr(link), n = m.length; return `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code"><path d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z" fill="#fff"/><path d="${path(m)}" fill="#14120F"/></svg>`; })();
    const at = own ? `${this.app.ip}:${this.app.port}` : PAGE; c.classList.toggle("own", own); c.classList.toggle("far", this.online && !!ok); c.innerHTML = `<span class="head" data-word="SCAN TO JOIN"></span>` + (!ok ? `<div class="qr wait"></div><p>${this.app && own ? "No wifi" : "Connecting"}</p>` : `${code}<p>${own ? "or in the same wifi open" : "or go to"}<b>${at}</b></p>${own ? "" : `<div class="code" data-word="${this.code}"></div>`}${this.online ? "<button>Copy link</button>" : ""}`); words(c);
    $(".where", this.root).textContent = this.online ? "Everybody sees it on their own screen" : "Everybody looks at this screen"; this.scene.extra.tag = ok ? `Join: ${at}${own ? "" : `   ${this.code}`}` : "";
  }
  message(n, d) {
    if (typeof d !== "string") return; const i = d.indexOf("|"), what = i < 0 ? d : d.slice(0, i), rest = i < 0 ? "" : d.slice(i + 1); if (what === "hi") { this.admit(n, rest); return; } const who = this.people.find(p => p.n === n); if (!who) return;
    if (what === "go") { if (this.phase === "lobby" || this.phase === "end" && this.again) this.start(); } else this.order(who, what, rest);
  }
  /** what somebody with a castle wants */
  order(who, what, rest) {
    const p = this.seatOf(who), g = this.game; if (!p) { this.wish(who, what, rest); return; } const say = t => who.here ? this.desk?.[t === "no" ? "refuse" : "taken"]() : this.room.send(who.n, t);
    if (what === "h") g.hide(p, +rest); else if (what === "a") { const [k, at, x, y, spot] = rest.split("|").map(Number); if ([k, at, x, y, spot].every(Number.isFinite)) g.aim(p, spot >= 0 ? { at, spot } : { at, x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) }, k); } else if (what === "b") g.aim(p, { build: true }) || say("no"); else if (what === "o") g.aim(p, { balloon: true }) || say("no"); else if (what === "n") g.aim(p, { clear: true });
    else if (what === "f") { const free = !!(g.balloon && !g.balloon.by); if (!g.lock(p, rest === "1") && rest === "1") say("no"); else if (free !== !!(g.balloon && !g.balloon.by)) for (const q of this.people) if (q !== who && q.n) this.room.send(q.n, "taken"); else if (q !== who && q.here) this.desk?.taken(); } else if (what === "q") g.honk(p);
  }
  seatOf(who) { const i = this.table.findIndex(t => t.who === who); return i < 0 ? null : this.game.p.find(p => p.c === this.table[i].c); }
  admit(n, name) {
    const id = this.room.players.get(n)?.id || "n" + n; if (this.banned.has(id)) { this.room.kick(n); return; } name = [...name.replace(/[\u0000-\u001f<>|]/g, "").trim()].slice(0, 10).join(""); let p = this.people.find(p => p.id === id); if (p?.n > n) { this.room.kick(n, true); return; } if (p) { const was = p.n; Object.assign(p, { n, name, left: 0, told: null, quiet: true }); if (was && was !== n) this.room.kick(was, true); } else { p = { id, n, name, wins: 0, quiet: true }; this.people.push(p); } this.sit(p); this.seats(); this.welcome(p);
  }
  /** a castle for somebody new: one of the bots goes, otherwise a new island rises */
  sit(p) {
    if (this.table.some(t => t.who === p)) return true; const alive = t => { const q = this.game?.p.find(q => q.c === t.c); return this.phase === "lobby" || q && (q.alive || q.spare); }, mine = this.table.find(t => !t.who && !t.crowd && t.was === p.id && alive(t)), free = mine || this.table.filter(t => !t.who && !t.crowd && alive(t)).sort((a, b) => this.heartsOf(b) - this.heartsOf(a))[0];
    if (free) { free.who = p; free.was = p.id; return true; } if (this.phase === "lobby" && this.table.length < MOST) { this.table.push({ c: this.color(), who: p, was: p.id }); return true; } return false;
  }
  heartsOf(t) { return this.game?.p.find(q => q.c === t.c)?.hearts ?? 3; }
  color() { return COLORS.findIndex((_, c) => !this.table.some(t => t.c === c)); }
  /** whoever sits at this computer plays as well */
  sitHere() { this.sound.start(); if (this.people.some(p => p.here)) return; const me = { id: "here", here: true, name: "", wins: 0 }; this.people.unshift(me); if (!this.sit(me)) { const last = [...this.table].reverse().find(t => t.who); last.who = me; } this.seats(); }
  gone(n) { const p = this.people.find(p => p.n === n); if (p) { p.n = 0; p.left = performance.now(); } }
  /** ban: the host clicked on somebody */
  remove(p, ban) { if (p.n && ban) { this.banned.add(p.id); this.room.kick(p.n); } this.people = this.people.filter(q => q !== p); for (const t of this.table) if (t.who === p) { t.who = null; if (ban || p.here) t.was = null; } this.seats(); }
  bots(d) { const n = this.table.filter(t => t.who || t.crowd).length; this.size = Math.max(2, n, Math.min(MOST, Math.max(this.size, n) + d)); this.sound.play("click", 0.5); this.seats(); }
  /** fills up with bots, makes room for the crowd, tells the game who sits where */
  seats() {
    const lobby = this.phase === "lobby"; if (lobby) { for (const p of this.people) if (p.n || p.here) this.sit(p); const need = this.waiting.length > 0; let crowd = this.table.find(t => t.crowd); if (need && !crowd) { crowd = this.table.find(t => !t.who); if (!crowd && this.table.length < MOST) { crowd = { c: this.color() }; this.table.push(crowd); } crowd ||= [...this.table].reverse().find(t => !t.who?.here); crowd.who = null; crowd.crowd = true; } else if (!need && crowd) crowd.crowd = false; if (!need) for (const p of this.people) if (p.n || p.here) this.sit(p);
      const want = Math.max(2, this.size, this.table.filter(t => t.who || t.crowd).length); while (this.table.length > want) { const i = this.table.findLastIndex(t => !t.who && !t.crowd); if (i < 0) break; this.table.splice(i, 1); } while (this.table.length < want) this.table.push({ c: this.color(), who: null }); }
    if (this.game) this.game.seat(this.names()); this.hush(); this.paint(); this.tell();
  }
  /** whoever plays at the host is YOU, but only as long as nobody else is there to read it */
  names() { const me = this.people.some(p => !p.here) ? "HOST" : "YOU"; return this.table.map(t => ({ c: t.c, name: t.crowd ? "CROWD" : t.who?.name || (t.who?.here ? me : ""), human: !!t.who, bot: !t.who && !t.crowd, crowd: !!t.crowd, wins: t.who?.wins || t.wins || 0 })); }
  /** a dozen people without a castle can still watch on their phones, a whole audience looks at the stream */
  hush() { if (!this.room) return; const l = this.waiting; this.many = l.length > (this.many ? 8 : 12); let back = false; for (const p of this.people) { if (!p.n) continue; const q = this.many && l.includes(p); if (p.quiet === q) continue; if (p.quiet) back = true; p.quiet = q; this.room.quiet(p.n, q); if (!q && this.plans && (this.seatOf(p) || this.shares(p))) for (const s of this.shots) if (s) this.room.send(p.n, s.data); } if (back && this.online && this.lens) this.eye.again(); }
  /** what each phone needs to know, only when it changed */
  tell() {
    const g = this.game; if (!g || !this.room) return; for (const p of this.people) { if (!p.n) continue; const own = this.seatOf(p), s = own || this.shares(p), m = JSON.stringify({ s: 1, q: own ? 0 : 1, cr: s && !own ? 1 : 0, c: s?.c ?? 0, i: s?.i ?? 0, n: p.name, p: g.phase === "intro" ? "fire" : g.phase, r: g.round, on: this.online && !p.quiet ? 1 : 0, h: s?.hearts ?? 0, a: s?.alive ? 1 : 0, sp: s?.spare ? 1 : 0, w: p.wins, won: g.phase === "end" && g.champion === s && s ? 1 : 0, wn: g.phase === "end" ? g.champion?.name || NAMES[g.champion?.c] : "", g: this.again ? 1 : 0 }); if (m !== p.told) { p.told = m; this.room.send(p.n, "me|" + m); } }
  }
  /** somebody came (back) in the middle of it */
  welcome(p) { p.told = null; this.tell(); if (this.online && this.lens) this.eye.again(); if (this.phase === "plan" && this.plans) this.room.send(p.n, "P|" + JSON.stringify(this.sheetFor(p))); }

  // ---- matches
  lobby() {
    clearTimeout(this.timer); $(".start i", this.root).style.animation = "none"; this.again = false; this.plans = null; this.shots = []; this.game = this.scene.play({ sound: (n, l, x) => this.hear(n, l, x), change: () => this.changed(), plan: () => this.planned(), end: p => this.ended(p), hit: (by, p) => this.struck(by, p), back: p => { const w = this.table.find(t => t.c === p.c)?.who; if (w?.n) this.room.send(w.n, "x|back"); } }); this.closeDesk(); this.desk?.forget(); this.seats(); this.room?.send(SEATED, "new");
  }
  start() {
    if (this.phase !== "lobby" && !(this.phase === "end" && this.again)) return; this.sound.start(); clearTimeout(this.timer); if (!this.people.length) { if (this.phase === "end") this.lobby(); this.sitHere(); } if (this.phase === "end") { if (this.waiting.length && this.table.length < MOST) this.lobby(); else this.rotate(); } this.again = false; this.game.begin(); this.game.room = null; this.paint(); this.tell();
  }
  /** whoever waits gets a castle: first those of the bots, then those of the players who went out first */
  rotate() {
    const g = this.game, line = this.waiting; let change = this.table.length !== g.p.length; for (const p of line) { const bot = this.table.find(t => !t.who && !t.crowd); if (bot) { bot.who = p; change = true; continue; } const l = this.table.filter(t => t.who?.n && !t.fresh).map(t => ({ t, p: g.p.find(q => q.c === t.c) })).filter(x => x.p && x.p !== g.champion).sort((a, b) => (a.p.out || 99) - (b.p.out || 99)); if (!l.length) break; l[0].t.who = p; l[0].t.fresh = true; change = true; } for (const t of this.table) delete t.fresh; g.phase = "end"; if (change) g.seat(this.names());
  }
  changed() { this.tell(); this.paint(); }
  planned() {
    const g = this.game; this.aims.clear(); this.hides.clear(); this.fired.clear(); this.plans = { id: ++this.sheets, r: g.round, end: clock() + g.left * 1000, lim: g.limit, b: g.shotsEach, e: g.twist || "", el: g.twist ? TWISTS[g.twist] : "", o: g.balloon ? 1 : 0, l: g.p.map(p => ({ c: p.c, n: p.name, h: p.hearts, a: p.alive ? 1 : 0, w: p.seen, s: p.alive ? this.scene.spots(p) : [] })) };
    this.openDesk(); for (const p of this.people) if (p.n) this.room.send(p.n, "P|" + JSON.stringify(this.sheetFor(p))); this.tell(); const l = g.p.filter(p => p.alive && this.look(p) !== this.shots[p.i]?.look); if (!l.length) return;
    this.scene.photos(l, async (i, blob) => { const look = this.look(g.p[i]), a = new Uint8Array(await blob.arrayBuffer()), d = new Uint8Array(a.length + 2); d[0] = 1; d[1] = i; d.set(a, 2); this.shots[i] = { data: d, look }; if (this.people.some(p => p.n && !p.quiet)) this.room.send(SEATED, d); this.desk?.picture(i, URL.createObjectURL(blob)); });
  }
  /** does a castle look different than on the last picture? */
  look(p) { const g = this.game; return [p.castle, p.form, g.ph.ganz(p.castle).toFixed(4), g.seaTo, p.x.toFixed(1), g.ph.unruhe ? p.rubble || 0 : 0].join(); }
  sheetFor(who) { const s = this.seatOf(who), p = s || this.shares(who), t = this.plans, b = this.game.balloon; return { ...t, l: t.l.map((q, i) => ({ ...q, n: this.game.p[i]?.name ?? q.n })), end: Math.round(clock() + Math.max(0, this.game.left) * 1000), b: s ? t.b : 1, o: s && b ? (b.by && b.by !== s ? 2 : 1) : 0, me: p ? p.i : -1, hide: (s ? s.hide : this.hides.get(who.id)) ?? null, build: s?.rebuilds ?? 0, spare: p?.spare ? 1 : 0, lock: (s ? s.ready : this.fired.has(who.id)) ? 1 : 0 }; }
  ended(p) { const t = this.table.find(t => t.c === p.c); if (t?.who) t.who.wins++; else if (t) t.wins = (t.wins || 0) + 1; clearTimeout(this.timer); this.timer = setTimeout(() => { this.again = true; this.paint(); this.tell(); if (this.online && this.people.some(p => p.n)) { const i = $(".start i", this.root); i.style.animation = "none"; i.offsetWidth; i.style.animation = "fill 16s linear forwards"; this.timer = setTimeout(() => this.start(), 16000); } }, 4200); this.tell(); }
  struck(by, p) { const at = t => this.table.find(x => x.c === t.c)?.who; if (p && at(p)?.n) this.room.send(at(p).n, "x|ouch"); if (by && at(by)?.n) this.room.send(at(by).n, "x|hit"); }

  // ---- playing at this computer
  openDesk() { const me = this.people.find(p => p.here), s = me && this.seatOf(me); if (!s || !s.alive && !s.spare) { this.closeDesk(); return; } const d = $(".desk", this.root); d.hidden = false; if (!this.desk) { this.desk = new Aim(d, m => { const i = m.indexOf("|"); this.order(me, i < 0 ? m : m.slice(0, i), i < 0 ? "" : m.slice(i + 1)); }, clock, n => this.sound.play(n, 0.5)); for (const [i, q] of this.shots.entries()) if (q) this.desk.picture(i, URL.createObjectURL(new Blob([q.data.subarray(2)], { type: "image/jpeg" }))); } this.desk.set(this.sheetFor(me)); this.desk.fit(); }
  closeDesk() { const d = $(".desk", this.root); if (d) d.hidden = true; }

  // ---- more people than castles: the rest shares one
  shares(who) { return who.n && !who.quiet && !this.seatOf(who) ? this.game.p.find(p => p.crowd) : null; }
  /** the cannon goes where most of them aim, the king picks one of the places at random */
  wish(who, what, rest) {
    const p = this.shares(who), g = this.game; if (!p) return; if (what === "q") { g.honk(p); return; } if (this.phase !== "plan") return;
    if (what === "h") { if (!p.alive || !p.spots?.[+rest]?.ok) return; this.hides.set(who.id, +rest); g.hide(p, pick([...this.hides.values()])); }
    else if (what === "a") {
      let [, at, x, y, spot] = rest.split("|").map(Number); const q = g.p[at]; if (!q?.alive || q === p) return; if (!(spot >= 0)) spot = (this.plans.l[at].s || []).map((s, i) => [Math.hypot(s[0] - x, (s[1] - y) / 0.8), i, s[2]]).filter(s => s[2]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (!q.spots?.[spot]?.ok) return; this.aims.set(who.id, at * 10 + spot);
      const c = new Map(); for (const v of this.aims.values()) c.set(v, (c.get(v) || 0) + 1); [...c].sort((a, b) => b[1] - a[1]).slice(0, g.shotsEach).forEach(([v], k) => g.aim(p, { at: Math.floor(v / 10), spot: v % 10 }, k));
    } else if (what === "f") { if (rest === "1") this.fired.add(who.id); else this.fired.delete(who.id); g.lock(p, this.people.every(q => !this.shares(q) || this.fired.has(q.id))); }
  }

  // ---- sound, also for those who are somewhere else
  hear(name, loud, x) { this.sound.play(name, loud, x); if (this.online && this.people.length) this.noise.push(`${name},${loud.toFixed(2)},${x.toFixed(2)}`); }

  // ---- what is on the screen besides the game
  key(e) {
    if (e.target.closest?.("input") || e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === "Escape") { this.back(); return; } if (e.repeat) return; if (this.phase === "plan" && this.desk && !$(".desk", this.root).hidden) { if (this.desk.key(e)) e.preventDefault(); return; } if (e.code === "Enter" && !e.target.closest?.("button")) { e.preventDefault(); this.start(); }
  }
  paint() {
    const g = this.game; if (!g) return; const phase = g.phase === "lobby" ? "lobby" : g.phase === "end" && this.again ? "again" : "play"; this.root.dataset.phase = phase; const n = this.table.filter(t => !t.who && !t.crowd).length, here = $(".here", this.root), full = this.table.length - n >= MOST; $(".bots span", this.root).textContent = n === 1 ? "1 bot" : n + " bots"; setWord($(".start span", this.root), phase === "again" ? "AGAIN" : "START"); if (phase !== "again") $(".start i", this.root).style.animation = "none";
    here.hidden = full || this.people.some(p => p.here); $("small", here).textContent = !this.online && this.people.some(p => p.n) ? "But everybody sees where you hide" : "You can play here too"; here.classList.toggle("calm", this.people.length > 0); if (phase === "lobby") this.place(); else $(".minus", this.root).hidden = true;
    g.room = phase === "lobby" ? [-0.40, here.hidden ? 0.66 : 0.46, 0.97, -0.70] : g.phase === "plan" && this.desk && !$(".desk", this.root).hidden ? [-0.97, 0.66, 0.36, -0.93] : null; if (g.phase !== "plan") this.closeDesk(); this.tools();
  }
  tools() { const m = $(".mute", this.root); m.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>${this.sound.off ? '<path d="M16 9l6 6m0-6l-6 6"/>' : '<path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'}</svg>`; $(".full", this.root).innerHTML = `<svg viewBox="0 0 24 24"><path d="${document.fullscreenElement ? "M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5" : "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"}"/></svg>`; $(".exit", this.root).innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>'; }
  /** the button for whoever sits at this computer hops above the first castle without a player, the little cross stands next to a name */
  place() {
    const tags = this.scene.hud.tags || [], X = x => (x * innerWidth - this.ox) / this.s, Y = y => (y * innerHeight - this.oy) / this.s, b = $(".here", this.root), x = $(".minus", this.root), m = this.mouse;
    if (!b.hidden) { const free = this.table.find(t => !t.who && !t.crowd), t = free && tags.find(t => t.c === free.c), c = free?.c ?? this.color(); if (b.dataset.c !== String(c)) { b.dataset.c = c; $("i", b).innerHTML = king(c); } b.classList.toggle("off", !!free && !t); if (t || !free) { const at = t ? X(t.x) : 1376, half = b.offsetWidth / 2, left = Math.max(476 + half, Math.min(1566 - half, at)); b.style.left = left + "px"; b.style.setProperty("--to", Math.max(-half + 50, Math.min(half - 50, at - left)) + "px"); b.style.top = (t ? Math.max(244, Y(t.y) - 26) : 740) + "px"; } }
    let best = null, d = 1e9; for (const t of tags) { const p = this.table.find(q => q.c === t.c)?.who; if (!p) continue; const a = m ? Math.abs(m.clientX - t.x * innerWidth) / this.s : 1e6, h = m ? Math.abs(m.clientY - t.y * innerHeight) / this.s : 1e6, near = a < (t.w || 0) + 70 && h < 44 ? a : p.here ? 1e5 : 1e9; if (near < d) { d = near; best = { p, t }; } } x.hidden = !best; this.over = best?.p; if (best) { x.style.left = X(best.t.x) + (best.t.w || 20) + 32 + "px"; x.style.top = Y(best.t.y) + "px"; }
  }
  /** a slow or covered computer takes longer than planned, the phones have to know */
  late(now) { if (!this.plans || now - (this.lateAt || 0) < 400) return; this.lateAt = now; const end = clock() + this.game.left * 1000; if (Math.abs(end - this.plans.end) < 350) return; this.plans.end = end; this.room?.send(SEATED, "e|" + Math.round(end)); if (this.desk?.s) this.desk.s.end = end; }
  each(now) {
    const still = this.phase === "plan"; if (still) this.late(now); else if (this.phase === "lobby") this.place(); if (this.online && this.people.some(p => p.n && !p.quiet && (!still || !this.seatOf(p) && !this.shares(p)))) { if (this.wasStill && !still) this.eye.keyAt = -1e9; this.eye.frame(now, still, this.scene.canvas, this.scene.over); } this.wasStill = still; if (this.noise.length && now - this.noiseAt > 90) { this.noiseAt = now; this.room.send(SEATED, "S|" + this.noise.splice(0, 12).join(";")); this.noise = []; }
    for (const p of this.people) if (p.left && now - p.left > (this.phase === "lobby" ? 6000 : 9000) && !p.away) { if (this.phase === "lobby") { this.remove(p); break; } p.away = true; for (const t of this.table) if (t.who === p) { t.who = null; t.was = p.id; } this.people = this.people.filter(q => q !== p); const came = this.waiting.filter(w => this.sit(w)); this.seats(); for (const w of came) this.welcome(w); break; }
  }
}

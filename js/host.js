// The screen everybody looks at: lobby, matches, who sits where, chat.
import { MOST, LETTERS, TWISTS } from "./game.js"; import { COLORS, NAMES } from "./render.js"; import { Host, SERVER, clock } from "./rooms.js"; import { Chat } from "./chat.js"; import { qr, path } from "./qr.js"; import { words, setWord } from "./letters.js"; import { Aim } from "./aim.js"; import { Camera } from "./live.js"; import { awake } from "./steady.js";
export const PAGE = "rquw.github.io/cannonball", $ = (s, r = document) => r.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const pick = l => l[Math.floor(Math.random() * l.length)], mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, SEATED = 65535;
const store = { get(k) { try { return JSON.parse(localStorage.getItem("party." + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem("party." + k, JSON.stringify(v)); } catch {} } }, session = { get(k) { try { return JSON.parse(sessionStorage.getItem("party." + k)); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem("party." + k, JSON.stringify(v)); } catch {} } };

export class HostGame {
  constructor(root, scene, sound, app, leave) {
    // people: { id, n, name, wins, here, left }. table: { c, who, crowd }, one entry for every castle, "who" is empty when a bot sits there
    Object.assign(this, { root, scene, sound, app, leave, people: [], table: [], banned: new Set(), size: 4, shots: [], votes: new Map(), aims: new Map(), hides: new Map(), options: null, chat: null, online: store.get("online") ?? false, noise: [], noiseAt: 0, idle: 0 });
    root.innerHTML = `<div class="sheet"><div class="mode only-lobby" role="radiogroup" aria-label="Where"><button data-m="0" role="radio">LOCAL</button><button data-m="1" role="radio">ONLINE</button></div>
      <div class="card only-lobby"></div><div class="row only-idle"><div class="bots only-lobby"><button data-b="-1" aria-label="Fewer bots">&minus;</button><span></span><button data-b="1" aria-label="More bots">+</button></div><button class="here only-lobby"><span data-word="PLAY HERE"></span></button><button class="start"><span data-word="START"></span><i></i></button></div>
      <div class="tools"><button class="chat only-idle" aria-label="Twitch chat"></button><button class="mute" aria-label="Sound"></button><button class="full" aria-label="Full screen"></button><button class="exit" aria-label="Leave"></button></div>
      <form class="twitch" hidden><label>Twitch channel<input name="channel" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40"></label><button>OK</button></form><button class="minus" aria-label="Remove" hidden>&times;</button><div class="desk" hidden></div></div>`;
    this.sheet = $(".sheet", root); this.off = new AbortController(); const on = (t, e, f, o) => t.addEventListener(e, f, { signal: this.off.signal, ...o });
    on(window, "keydown", e => { if (!e.metaKey) sound.start(); this.key(e); }); on(root, "pointerdown", () => sound.start()); on(window, "resize", () => this.fit()); on(window, "pagehide", () => this.room?.close()); on($(".mode", root), "click", e => { const b = e.target.closest("[data-m]"); if (b) this.where(b.dataset.m === "1"); }); on($(".bots", root), "click", e => { const b = e.target.closest("[data-b]"); if (b) this.bots(+b.dataset.b); });
    on($(".here", root), "click", () => this.sitHere()); on($(".start", root), "click", () => this.start()); on($(".exit", root), "click", () => this.back()); on($(".mute", root), "click", () => { sound.mute(!sound.off); this.tools(); }); on($(".full", root), "click", () => this.app ? fetch("/full", { method: "POST" }) : document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()); on(document, "fullscreenchange", () => this.tools());
    on($(".chat", root), "click", () => { if (this.chat) { this.chat.close(); this.chat = null; this.seats(); this.tools(); return; } const f = $(".twitch", root); f.hidden = !f.hidden; f.channel.value = store.get("channel") || ""; if (!f.hidden) f.channel.focus(); }); on($(".twitch", root), "submit", e => { e.preventDefault(); const f = e.target, c = f.channel.value; f.hidden = true; if (!c.trim()) return; store.set("channel", c); this.chat = new Chat(c, (who, text) => this.heard(who, text), s => { this.live = s; this.tools(); }); this.seats(); this.tools(); });
    on(root, "pointermove", e => this.hover(e)); on($(".minus", root), "click", () => { const p = this.over; if (p) this.remove(p, true); $(".minus", root).hidden = true; });
    sound.sea(0.5); words(root); if (!this.app && !document.documentElement.requestFullscreen) $(".full", root).hidden = true; scene.silent = false; scene.extra = {}; this.eye = new Camera(d => this.room?.send(SEATED, d), t => { this.lens = t; this.room?.send(SEATED, t); }); scene.each = now => this.each(now); scene.needed = () => this.online && this.people.some(p => p.n); awake(this.off.signal); this.where(this.online, true); this.lobby(); this.fit();
  }
  destroy() { this.over = null; this.sound.sea(0); this.scene.each = this.scene.needed = null; this.scene.extra = {}; clearTimeout(this.timer); clearTimeout(this.saw); this.off.abort(); this.desk?.destroy(); this.eye.close(); const r = this.room; if (r) { r.on = {}; r.all("bye"); setTimeout(() => r.close(), 400); } this.chat?.close(); this.root.innerHTML = ""; }
  fit() { const s = Math.min(innerWidth / 1600, innerHeight / 900); this.s = s; this.ox = (innerWidth - 1600 * s) / 2; this.oy = (innerHeight - 900 * s) / 2; this.sheet.style.transform = `translate(${this.ox}px, ${this.oy}px) scale(${s})`; this.desk?.fit(); }
  back() { if (this.phase === "lobby") this.leave(); else { this.table = this.table.filter(t => t.who || t.crowd); this.lobby(); } }
  get phase() { return this.game?.phase ?? "lobby"; }
  get waiting() { return this.people.filter(p => p.n && !this.table.some(t => t.who === p)); }

  // ---- the room
  where(online, first) {
    if (!first && online === this.online) return; const before = this.room, wasOwn = !!this.app && !this.online; this.online = online; store.set("online", online); if (before) before.on = {}; this.people = this.people.filter(p => p.here); for (const t of this.table) if (t.who && !t.who.here) t.who = null; const own = !!this.app && !online, base = own ? this.app.base : SERVER, kept = first && session.get("room" + own);
    this.code = null; this.room = new Host("cannonball", { base, p2p: !online && !own, code: kept?.code, key: kept?.key, on: { open: c => { if (before && !before.over) { before.all("move|" + (own ? `http://${this.app.ip}:${this.app.port}/` : wasOwn ? `https://${PAGE}/#${c}` : c)); setTimeout(() => before.close(), 1200); } this.code = c; session.set("room" + own, { code: c, key: this.room.key }); this.card(); }, back: () => this.card(), lost: () => this.card(), join: n => { this.room.quiet(n, true); this.room.send(n, "who"); }, leave: n => this.gone(n), message: (n, d) => this.message(n, d) } });
    for (const b of this.root.querySelectorAll(".mode button")) b.setAttribute("aria-checked", (b.dataset.m === "1") === online); if (!first) this.seats(); this.card();
  }
  card() {
    const c = $(".card", this.root), own = !!this.app && !this.online, link = !this.code ? "" : own ? `http://${this.app.ip}:${this.app.port}/` : `https://${PAGE}/#${this.code}`, ok = this.code && (!own || this.app.ip), code = !link ? "" : (() => { const m = qr(link), n = m.length; return `<svg class="qr" viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="QR code"><path d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z" fill="#fff"/><path d="${path(m)}" fill="#14120F"/></svg>`; })();
    c.innerHTML = !ok ? `<div class="qr wait"></div><p>${this.app && own ? "No wifi" : "Connecting"}</p>` : this.online ? `${code}<p>Go to <b>${PAGE}</b> to join!</p><div class="code" data-word="${this.code}"></div>` : `${code}<p>${own ? `Same wifi. Scan or open <b>${this.app.ip}:${this.app.port}</b>` : "Scan to play"}</p>`; words(c); this.scene.extra.tag = ok && this.online ? `${PAGE}   ${this.code}` : "";
  }
  message(n, d) {
    if (typeof d !== "string") return; const i = d.indexOf("|"), what = i < 0 ? d : d.slice(0, i), rest = i < 0 ? "" : d.slice(i + 1); if (what === "hi") { this.admit(n, rest); return; } const who = this.people.find(p => p.n === n); if (!who) return;
    if (what === "go") { if (this.phase === "lobby" || this.phase === "end" && this.again) this.start(); } else if (what === "v") this.vote("p" + who.id, +rest); else if (what === "c") { const [at, spot] = rest.split("|").map(Number); this.crowdAim("p" + who.id, at, spot); } else if (what === "d") this.crowdHide("p" + who.id, +rest); else this.order(who, what, rest);
  }
  /** what somebody with a castle wants */
  order(who, what, rest) {
    const p = this.seatOf(who), g = this.game; if (!p) return; const say = t => who.here ? this.desk?.[t === "no" ? "refuse" : "taken"]() : this.room.send(who.n, t);
    if (what === "h") g.hide(p, +rest); else if (what === "a") { const [k, at, x, y, spot] = rest.split("|").map(Number); if ([k, at, x, y, spot].every(Number.isFinite)) g.aim(p, spot >= 0 ? { at, spot } : { at, x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) }, k); } else if (what === "b") g.aim(p, { build: true }) || say("no"); else if (what === "o") g.aim(p, { balloon: true }) || say("no"); else if (what === "n") g.aim(p, { clear: true });
    else if (what === "f") { const free = !!(g.balloon && !g.balloon.by); if (!g.lock(p, rest === "1") && rest === "1") say("no"); else if (free !== !!(g.balloon && !g.balloon.by)) for (const q of this.people) if (q !== who && q.n) this.room.send(q.n, "taken"); else if (q !== who && q.here) this.desk?.taken(); } else if (what === "q") g.honk(p);
  }
  seatOf(who) { const i = this.table.findIndex(t => t.who === who); return i < 0 ? null : this.game.p.find(p => p.c === this.table[i].c); }
  admit(n, name) {
    const id = this.room.players.get(n)?.id || "n" + n; if (this.banned.has(id)) { this.room.kick(n); return; } name = [...name.replace(/[\u0000-\u001f<>|]/g, "").trim()].slice(0, 10).join(""); let p = this.people.find(p => p.id === id); if (p) { if (p.n !== n && p.n) this.room.kick(p.n); Object.assign(p, { n, name, left: 0, told: null, quiet: true }); } else { p = { id, n, name, wins: 0, quiet: true }; this.people.push(p); } this.sit(p); this.seats(); this.welcome(p);
  }
  /** a castle for somebody new: one of the bots goes, otherwise a new island rises */
  sit(p) {
    if (this.table.some(t => t.who === p)) return true; const alive = t => { const q = this.game?.p.find(q => q.c === t.c); return this.phase === "lobby" || q && (q.alive || q.spare); }, mine = this.table.find(t => !t.who && !t.crowd && t.was === p.id && alive(t)), free = mine || this.table.filter(t => !t.who && !t.crowd && alive(t)).sort((a, b) => this.heartsOf(b) - this.heartsOf(a))[0];
    if (free) { free.who = p; free.was = p.id; return true; } if (this.phase === "lobby" && this.table.length < MOST) { this.table.push({ c: this.color(), who: p, was: p.id }); return true; } return false;
  }
  heartsOf(t) { return this.game?.p.find(q => q.c === t.c)?.hearts ?? 3; }
  color() { return COLORS.findIndex((_, c) => !this.table.some(t => t.c === c)); }
  sitHere() { this.sound.start(); const p = this.people.find(p => p.here); if (p) { this.remove(p); return; } const me = { id: "here", here: true, name: "", wins: 0 }; this.people.unshift(me); if (!this.sit(me)) { const last = [...this.table].reverse().find(t => t.who); last.who = me; } this.seats(); }
  gone(n) { const p = this.people.find(p => p.n === n); if (p) { p.n = 0; p.left = performance.now(); } }
  /** ban: the host clicked on somebody */
  remove(p, ban) { if (p.n && ban) { this.banned.add(p.id); this.room.kick(p.n); } this.people = this.people.filter(q => q !== p); for (const t of this.table) if (t.who === p) { t.who = null; if (ban || p.here) t.was = null; } this.seats(); }
  bots(d) { const n = this.table.filter(t => t.who || t.crowd).length; this.size = Math.max(2, n, Math.min(MOST, Math.max(this.size, n) + d)); this.sound.play("click", 0.5); this.seats(); }
  /** fills up with bots, makes room for the crowd, tells the game who sits where */
  seats() {
    const lobby = this.phase === "lobby"; if (lobby) { for (const p of this.people) if (p.n || p.here) this.sit(p); const need = !!this.chat || this.waiting.length > 0; let crowd = this.table.find(t => t.crowd); if (need && !crowd) { crowd = this.table.find(t => !t.who); if (!crowd && this.table.length < MOST) { crowd = { c: this.color() }; this.table.push(crowd); } crowd ||= [...this.table].reverse().find(t => !t.who?.here); crowd.who = null; crowd.crowd = true; } else if (!need && crowd) crowd.crowd = false; if (!need) for (const p of this.people) if (p.n || p.here) this.sit(p);
      const want = Math.max(2, this.size, this.table.filter(t => t.who || t.crowd).length); while (this.table.length > want) { const i = this.table.findLastIndex(t => !t.who && !t.crowd); if (i < 0) break; this.table.splice(i, 1); } while (this.table.length < want) this.table.push({ c: this.color(), who: null }); }
    if (this.game) this.game.seat(this.table.map(t => ({ c: t.c, name: t.crowd ? (this.chat ? "CHAT" : "CROWD") : t.who?.name || (t.who?.here ? "YOU" : ""), human: !!t.who, bot: !t.who && !t.crowd, crowd: !!t.crowd, wins: t.who?.wins || t.wins || 0 }))); this.hush(); this.paint(); this.tell();
  }
  /** a dozen people without a castle can still watch on their phones, a whole audience looks at the stream */
  hush() { if (!this.room) return; const l = this.waiting; this.many = l.length > (this.many ? 8 : 12); let back = false; for (const p of this.people) { if (!p.n) continue; const q = this.many && l.includes(p); if (p.quiet === q) continue; if (p.quiet) back = true; p.quiet = q; this.room.quiet(p.n, q); } if (back && this.online && this.lens) this.eye.again(); }
  /** what each phone needs to know, only when it changed */
  tell() {
    const g = this.game; if (!g || !this.room) return; for (const p of this.people) { if (!p.n) continue; const s = this.seatOf(p), m = JSON.stringify({ s: 1, q: s ? 0 : 1, c: s?.c ?? 0, i: s?.i ?? 0, n: p.name, p: g.phase === "intro" ? "fire" : g.phase, r: g.round, on: this.online && !p.quiet ? 1 : 0, h: s?.hearts ?? 0, a: s?.alive ? 1 : 0, sp: s?.spare ? 1 : 0, w: p.wins, v: this.options && (!s || !s.alive) && g.phase !== "plan" ? this.options : null, won: g.phase === "end" && g.champion === s && s ? 1 : 0, wn: g.phase === "end" ? g.champion?.name || NAMES[g.champion?.c] : "", g: this.again ? 1 : 0 }); if (m !== p.told) { p.told = m; this.room.send(p.n, "me|" + m); } }
  }
  /** somebody came (back) in the middle of it */
  welcome(p) { p.told = null; this.tell(); if (this.online && this.lens) this.eye.again(); if (this.phase === "plan" && this.plans) { this.room.send(p.n, "P|" + JSON.stringify(this.sheetFor(p))); if (this.seatOf(p)) for (const s of this.shots) if (s) this.room.send(p.n, s.data); } }

  // ---- matches
  lobby() {
    clearTimeout(this.timer); $(".start i", this.root).style.animation = "none"; this.again = false; this.options = null; this.plans = null; this.shots = []; this.game = this.scene.play({ sound: (n, l, x) => this.hear(n, l, x), change: () => this.changed(), plan: () => this.planned(), end: p => this.ended(p), settled: () => this.settled(), hit: (by, p) => this.struck(by, p), back: p => { const w = this.table.find(t => t.c === p.c)?.who; if (w?.n) this.room.send(w.n, "x|back"); } }); this.game.room = this.table.length ? null : null; this.closeDesk(); this.seats(); this.room?.send(SEATED, "new");
  }
  start() {
    if (this.phase !== "lobby" && !(this.phase === "end" && this.again)) return; this.sound.start(); clearTimeout(this.timer); $(".twitch", this.root).hidden = true; if (this.phase === "end") { if (this.waiting.length && this.table.length < MOST) this.lobby(); else this.rotate(); } this.again = false; this.game.begin(); this.game.room = null; this.paint(); this.tell();
  }
  /** whoever waits gets a castle: first those of the bots, then those of the players who went out first */
  rotate() {
    const g = this.game, line = this.waiting; let change = this.table.length !== g.p.length; for (const p of line) { const bot = this.table.find(t => !t.who && !t.crowd); if (bot) { bot.who = p; change = true; continue; } const l = this.table.filter(t => t.who?.n && !t.fresh).map(t => ({ t, p: g.p.find(q => q.c === t.c) })).filter(x => x.p && x.p !== g.champion).sort((a, b) => (a.p.out || 99) - (b.p.out || 99)); if (!l.length) break; l[0].t.who = p; l[0].t.fresh = true; change = true; } for (const t of this.table) delete t.fresh; g.phase = "end"; const seats = this.table.map(t => ({ c: t.c, name: t.crowd ? (this.chat ? "CHAT" : "CROWD") : t.who?.name || (t.who?.here ? "YOU" : ""), human: !!t.who, bot: !t.who && !t.crowd, crowd: !!t.crowd, wins: t.who?.wins || t.wins || 0 })); if (change) g.seat(seats);
  }
  changed() { this.tell(); this.paint(); }
  planned() {
    const g = this.game; this.votes.clear(); this.options = null; this.aims.clear(); this.hides.clear(); this.plans = { r: g.round, end: clock() + g.left * 1000, lim: g.limit, b: g.shotsEach, e: g.twist || "", el: g.twist ? TWISTS[g.twist] : "", o: g.balloon ? 1 : 0, crowd: g.p.findIndex(p => p.crowd), l: g.p.map(p => ({ c: p.c, n: p.name, h: p.hearts, a: p.alive ? 1 : 0, w: p.seen, s: p.alive ? this.scene.spots(p) : [] })) };
    this.openDesk(); for (const p of this.people) if (p.n) this.room.send(p.n, "P|" + JSON.stringify(this.sheetFor(p))); this.tell(); const l = g.p.filter(p => p.alive && this.look(p) !== this.shots[p.i]?.look); if (!l.length) return;
    this.scene.photos(l, async (i, blob) => { const look = this.look(g.p[i]), a = new Uint8Array(await blob.arrayBuffer()), d = new Uint8Array(a.length + 2); d[0] = 1; d[1] = i; d.set(a, 2); this.shots[i] = { data: d, look }; if (this.people.some(p => p.n && this.seatOf(p))) this.room.send(SEATED, d); this.desk?.picture(i, URL.createObjectURL(blob)); });
  }
  /** does a castle look different than on the last picture? */
  look(p) { const g = this.game; return [p.castle, p.form, g.ph.ganz(p.castle).toFixed(4), g.seaTo, p.x.toFixed(1), g.ph.unruhe ? p.rubble || 0 : 0].join(); }
  sheetFor(who) { const s = this.seatOf(who), t = this.plans, me = s ? s.i : -1; return { ...t, end: Math.round(clock() + Math.max(0, this.game.left) * 1000), o: this.game.balloon ? (this.game.balloon.by && this.game.balloon.by !== s ? 2 : 1) : 0, me, hide: s?.hide ?? null, build: s?.rebuilds ?? 0, spare: s?.spare ? 1 : 0, lock: s?.ready ? 1 : 0, l: t.l.map((q, i) => ({ ...q, s: q.s })) }; }
  settled() { const w = this.count(), m = Math.max(...w); if (this.options && m > 0) this.game.twist = this.options[pick(w.map((x, i) => x === m ? i : -1).filter(i => i >= 0))]; }
  ended(p) { const t = this.table.find(t => t.c === p.c); if (t?.who) t.who.wins++; else if (t) t.wins = (t.wins || 0) + 1; this.options = null; const alone = !this.online && !this.chat; clearTimeout(this.timer); this.timer = setTimeout(() => { this.again = true; this.paint(); this.tell(); if (!alone) { const i = $(".start i", this.root); i.style.animation = "none"; i.offsetWidth; i.style.animation = "fill 16s linear forwards"; this.timer = setTimeout(() => this.start(), 16000); } }, 4200); this.tell(); }
  struck(by, p) { const at = t => this.table.find(x => x.c === t.c)?.who; if (p && at(p)?.n) this.room.send(at(p).n, "x|ouch"); if (by && at(by)?.n) this.room.send(at(by).n, "x|hit"); }

  // ---- playing at this computer
  openDesk() { const me = this.people.find(p => p.here), s = me && this.seatOf(me); if (!s || !s.alive && !s.spare) { this.closeDesk(); return; } const d = $(".desk", this.root); d.hidden = false; if (!this.desk) { this.desk = new Aim(d, m => { const i = m.indexOf("|"); this.order(me, i < 0 ? m : m.slice(0, i), i < 0 ? "" : m.slice(i + 1)); }, clock, n => this.sound.play(n, 0.5)); for (const [i, q] of this.shots.entries()) if (q) this.desk.picture(i, URL.createObjectURL(new Blob([q.data.subarray(2)], { type: "image/jpeg" }))); } this.desk.set(this.sheetFor(me)); this.desk.fit(); }
  closeDesk() { const d = $(".desk", this.root); if (d) d.hidden = true; }

  // ---- the crowd
  heard(who, text) { let m = /^[!]?\s*([a-h])\s*([1-5])\b/i.exec(text); if (m) { this.crowdAim("t" + who, LETTERS.indexOf(m[1].toUpperCase()), +m[2] - 1); return; } m = /^[!]?([1-5])\b/.exec(text); if (!m) return; if (this.phase === "plan") this.crowdHide("t" + who, +m[1] - 1); else this.vote("t" + who, +m[1] - 1); }
  crowdSeat() { return this.phase === "plan" ? this.game.p.find(p => p.crowd) : null; }
  crowdAim(id, at, spot) { const p = this.crowdSeat(), q = this.game.p[at]; if (!p || !q?.alive || q === p || !q.spots?.[spot]?.ok) return; this.aims.set(id, at * 10 + spot); const c = new Map(); for (const v of this.aims.values()) c.set(v, (c.get(v) || 0) + 1); this.top = [...c].sort((a, b) => b[1] - a[1]); this.top.slice(0, this.game.shotsEach).forEach(([v], k) => this.game.aim(p, { at: Math.floor(v / 10), spot: v % 10 }, k)); }
  /** everybody can read the chat, so the king picks one of the wishes at random */
  crowdHide(id, spot) { const p = this.crowdSeat(); if (!p?.alive) return; this.hides.set(id, spot); this.game.hide(p, pick([...this.hides.values()])); }
  vote(who, k) { if (this.options && k >= 0 && k < 3) this.votes.set(who, k); }
  count() { const c = [0, 0, 0]; for (const k of this.votes.values()) c[k]++; return c; }
  /** three things that could happen next, while the balls are flying */
  poll() { const g = this.game, want = (g.phase === "fire" || g.phase === "visit") && (this.chat || this.waiting.length || this.people.some(p => p.n && this.seatOf(p) && !this.seatOf(p).alive)); if (want && !this.options && g.phase === "fire") { this.options = mix(Object.keys(TWISTS).filter(t => !g.last.includes(t))).slice(0, 3); this.votes.clear(); this.tell(); } const x = this.scene.extra; x.vote = this.options && g.phase !== "plan" && (this.chat || this.waiting.length) ? { title: "What comes next?", names: this.options.map((n, i) => `${i + 1} ${n}`), count: this.count() } : g.phase === "plan" && this.aims.size ? { title: "The crowd shoots at", names: this.top.slice(0, 3).map(([v]) => LETTERS[Math.floor(v / 10)] + (v % 10 + 1)), count: this.top.slice(0, 3).map(t => t[1]) } : null; }

  // ---- sound, also for those who are somewhere else
  hear(name, loud, x) { this.sound.play(name, loud, x); if (this.online && this.people.length) this.noise.push(`${name},${loud.toFixed(2)},${x.toFixed(2)}`); }

  // ---- what is on the screen besides the game
  key(e) {
    if (e.target.closest?.("input") || e.metaKey || e.ctrlKey || e.altKey) return; if (e.code === "Escape") { if (!$(".twitch", this.root).hidden) $(".twitch", this.root).hidden = true; else this.back(); return; } if (e.repeat) return; if (this.phase === "plan" && this.desk && !$(".desk", this.root).hidden) { if (this.desk.key(e)) e.preventDefault(); return; } if (e.code === "Enter" && !e.target.closest?.("button")) { e.preventDefault(); this.start(); }
  }
  paint() {
    const g = this.game; if (!g) return; const phase = g.phase === "lobby" ? "lobby" : g.phase === "end" && this.again ? "again" : "play"; this.root.dataset.phase = phase; const here = this.people.some(p => p.here), n = this.table.filter(t => !t.who && !t.crowd).length; $(".bots span", this.root).textContent = n === 1 ? "1 bot" : n + " bots"; $(".here", this.root).setAttribute("aria-pressed", here); setWord($(".start span", this.root), phase === "again" ? "AGAIN" : "START"); $(".start", this.root).disabled = !this.people.length && !this.table.some(t => t.crowd); if (phase !== "again") $(".start i", this.root).style.animation = "none";
    g.room = phase === "lobby" ? [-0.40, 0.66, 0.97, -0.70] : g.phase === "plan" && this.desk && !$(".desk", this.root).hidden ? [-0.97, 0.66, 0.36, -0.93] : g.phase === "plan" && this.table.some(t => t.crowd) ? [-0.95, g.p.length > 4 ? 0.62 : 0.70, 0.95, -0.82] : null; if (g.phase !== "plan") this.closeDesk(); this.tools();
  }
  tools() { const m = $(".mute", this.root); m.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/>${this.sound.off ? '<path d="M16 9l6 6m0-6l-6 6"/>' : '<path d="M16.5 8.5a5 5 0 010 7M19 6a9 9 0 010 12"/>'}</svg>`; $(".full", this.root).innerHTML = `<svg viewBox="0 0 24 24"><path d="${document.fullscreenElement ? "M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5" : "M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"}"/></svg>`; $(".exit", this.root).innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>'; const c = $(".chat", this.root); c.textContent = this.chat ? this.chat.channel : "TWITCH"; c.classList.toggle("on", !!this.chat && this.live === "on"); }
  /** the little cross next to a name in the lobby */
  hover(e) { const b = $(".minus", this.root); if (this.phase !== "lobby") { b.hidden = true; return; } if (e.target === b) return; const l = this.scene.hud.tags || []; let best = null, d = 60; for (const t of l) { const p = this.table.find(x => x.c === t.c)?.who; if (!p || p.here) continue; const x = t.x * innerWidth, y = t.y * innerHeight, q = Math.hypot((e.clientX - x) * 0.6, e.clientY - y); if (q < d) { d = q; best = { p, x, y }; } } b.hidden = !best; if (best) { this.over = best.p; b.style.left = (best.x - this.ox) / this.s + "px"; b.style.top = (best.y - this.oy) / this.s - 44 + "px"; } }
  /** a slow or covered computer takes longer than planned, the phones have to know */
  late(now) { if (!this.plans || now - (this.lateAt || 0) < 400) return; this.lateAt = now; const end = clock() + this.game.left * 1000; if (Math.abs(end - this.plans.end) < 350) return; this.plans.end = end; this.room?.send(SEATED, "e|" + Math.round(end)); if (this.desk?.s) this.desk.s.end = end; }
  each(now) {
    this.poll(); const still = this.phase === "plan"; if (still) this.late(now); if (this.online && this.people.some(p => p.n && !p.quiet && (!still || !this.seatOf(p)))) { if (this.wasStill && !still) this.eye.keyAt = -1e9; this.eye.frame(now, still, this.scene.canvas, this.scene.over); } this.wasStill = still; if (this.noise.length && now - this.noiseAt > 90) { this.noiseAt = now; this.room.send(SEATED, "S|" + this.noise.splice(0, 12).join(";")); this.noise = []; }
    for (const p of this.people) if (p.left && now - p.left > (this.phase === "lobby" ? 6000 : 9000) && !p.away) { if (this.phase === "lobby") { this.remove(p); break; } p.away = true; for (const t of this.table) if (t.who === p) { t.who = null; t.was = p.id; } this.people = this.people.filter(q => q !== p); const came = this.waiting.filter(w => this.sit(w)); this.seats(); for (const w of came) this.welcome(w); break; }
  }
}

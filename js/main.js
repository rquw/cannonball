import { Sound } from "./sound.js"; import { words } from "./letters.js"; import { home } from "./rooms.js"; import { Pad } from "./pad.js"; import { DOWNLOADS } from "./downloads.js";
const $ = (s, r = document) => r.querySelector(s), sound = new Sound(), app = await home(), here = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname), guest = app && !here, touch = matchMedia("(pointer: coarse)").matches, phone = touch && Math.min(screen.width, screen.height) < 600;
if (app) app.base = `ws://${location.host}`; const store = { get(k) { try { return localStorage.getItem("party." + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem("party." + k, v); } catch {} } }; let now = null, turn = 0;
const show = id => { document.body.dataset.page = id; words($("#" + id)); }, go = h => { if (location.hash.slice(1) === h) route(); else location.hash = h; };

// the castles are only loaded where they are needed, phones that join never do
let making = null; const scene = () => making ||= Promise.all([import("./scene.js"), import("./host.js")]).then(async ([a, b]) => { const s = await new a.Scene($("#sea"), $("#over")).open(); s.HostGame = b.HostGame; return s; });
/** bots play behind the front page, without words and without sound */
function front(s) {
  s.silent = true; s.extra = {}; const again = () => { clearTimeout(s.demo); const g = s.play({ end: () => { s.demo = setTimeout(again, 6000); } }); g.room = innerWidth > innerHeight ? [-0.95, 0.44, 0.95, -0.50] : null; g.seat([0, 1, 2, 3].map(c => ({ c, name: "", human: false, bot: true }))); s.demo = setTimeout(() => g.begin(), 2600); }; again(); s.start(); document.body.classList.add("alive");
}
async function route() {
  const h = location.hash.slice(1), my = ++turn; now?.destroy(); now = null; const base = guest ? app.base : undefined; if (making && h !== "host") making.then(s => { if (turn === my) { clearTimeout(s.demo); s.stop(); } }).catch(() => {});
  if (h === "host" && !guest) { show("host"); document.body.classList.add("alive"); let s; try { s = await scene(); } catch (e) { console.error(e); $("#sorry").hidden = false; making = null; return; } if (turn !== my) return; clearTimeout(s.demo); now = new s.HostGame($("#host"), s, sound, app, () => go("")); s.start(); return; }
  document.body.classList.remove("alive"); if (h === "join" || /^\d{5}$/.test(h) || guest || phone) {      // whoever opens this on a phone wants to join
    const code = guest ? app.code : /^\d{5}$/.test(h) ? h : ""; if (code && store.get("name") !== null) { enter(code, store.get("name"), base); return; } $("#join").classList.toggle("first", phone && !guest && !h); show("join"); const f = $("#join form"); f.code.value = code; f.code.closest("label").hidden = !!code; f.name.value = store.get("name") || ""; (code ? f.name : f.code).focus(); return; }
  show("home"); if (touch) return; while (document.hidden) { await new Promise(r => document.addEventListener("visibilitychange", r, { once: true })); if (turn !== my) return; } try { const s = await scene(); if (turn === my) front(s); } catch (e) { console.error(e); making = null; }
}
function enter(code, name, base) { show("pad"); now = new Pad($("#pad"), sound, { code, name, base, leave: () => { guest ? location.reload() : go(""); }, retry: why => { guest ? location.reload() : go(why === "none" ? "join" : code); } }); }
$("#home .host").onclick = () => { sound.start(); go("host"); }; $("#home .join").onclick = () => go("join"); $("#join .back").onclick = () => go(""); $("#join .other").onclick = $("#home .host").onclick;
$("#join form").onsubmit = e => { e.preventDefault(); const f = e.target, code = f.code.value.replace(/\D/g, ""); if (code.length !== 5) { f.code.focus(); f.classList.remove("no"); f.offsetWidth; f.classList.add("no"); return; } store.set("name", f.name.value.trim()); if (guest || location.hash.slice(1) === code) route(); else location.hash = code; };
$("#join form").code.oninput = e => { const v = e.target.value = e.target.value.replace(/\D/g, "").slice(0, 5); if (v.length === 5) $("#join form").name.focus(); };
addEventListener("hashchange", route); addEventListener("gesturestart", e => e.preventDefault()); document.addEventListener("dblclick", e => e.preventDefault());
const os = navigator.maxTouchPoints > 1 ? "" : /Mac/.test(navigator.platform) ? "mac" : /Win/.test(navigator.platform) ? "win" : "", file = !app && DOWNLOADS[os]; if (file) { const a = $("#home .get"); a.href = file.url; a.innerHTML = `Download for ${os === "mac" ? "Mac" : "Windows"} <small>${file.mb} MB</small>`; a.hidden = false; }
route();

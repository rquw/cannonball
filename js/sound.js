// Recorded sounds. Every one exists several times and is played a little higher or lower each time.
const PITCH = [0.92, 0.97, 1, 1.04, 1.09], EXACT = new Set(["drums", "whistle", "fanfare", "join", "toll", "build"]), VOICE = [1, 1, 1, 0.9, 0.88, 1.12, 1.13, 0.84];
// one ball touches many stones at once: how long a sound keeps its own kind quiet, unless the next one is much louder
const GAP = { stone: 0.26, thud: 0.26, crumble: 0.2, wood: 0.14, plop: 0.1, splash: 0.3, collapse: 0.6, smack: 0.3, boom: 0.1 };
export class Sound {
  constructor() { this.data = {}; this.last = {}; this.level = 0; try { this.off = localStorage.getItem("party.mute") === "1"; } catch { this.off = false; } }
  /** has to be called from a click or a key press, browsers insist on that */
  start() {
    if (this.a) { if (this.a.state !== "running") this.a.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const a = this.a = new A({ latencyHint: "interactive" }), g = this.out = a.createGain(), c = a.createDynamicsCompressor(); g.gain.value = this.off ? 0 : 0.85; c.threshold.value = -9; c.knee.value = 6; c.ratio.value = 10; c.attack.value = 0.002; c.release.value = 0.16; g.connect(c); c.connect(a.destination); a.resume();
    fetch(new URL("../sounds.pack", import.meta.url)).then(r => r.arrayBuffer()).then(b => { const n = new DataView(b).getUint32(0, true); let at = 4 + n; for (const [name, size] of JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))) { a.decodeAudioData(b.slice(at, at += size)).then(d => { d.skip = lead(d); (this.data[name] ||= []).push(d); if (name === "sea") this.loop(d); }).catch(() => {}); } }).catch(() => {});
    document.addEventListener("visibilitychange", () => { if (!document.hidden && a.state !== "running") a.resume(); });
  }
  mute(off) { this.off = off; try { localStorage.setItem("party.mute", off ? "1" : "0"); } catch {} if (this.out) this.out.gain.setTargetAtTime(off ? 0 : 0.85, this.a.currentTime, 0.02); }
  /** "ouch.4" is the voice of the king with colour 4 */
  play(what, loud = 1, x = 0.5) {
    const a = this.a; if (!a || a.state !== "running" || this.off) return; const [name, who] = what.split("."), c = who === undefined ? -1 : +who, key = c < 0 ? name : name + "ABC"[c % 3], l = this.data[key]; if (!l) return; const t = a.currentTime, p = this.last[key] || [-1, -9, 0]; if (t - p[1] < 0.03 || t - p[1] < (GAP[name] || 0) && loud < p[2] * 1.8) return;
    let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === p[0]) i = (i + 1) % l.length; this.last[key] = [i, t, loud];
    const s = a.createBufferSource(), g = a.createGain(); s.buffer = l[i]; s.playbackRate.value = c >= 0 ? VOICE[c] ?? 1 : EXACT.has(name) ? 1 : PITCH[Math.floor(Math.random() * 5)]; g.gain.value = Math.min(1, loud); s.connect(g); let end = g; if (a.createStereoPanner) { end = a.createStereoPanner(); end.pan.value = Math.max(-1, Math.min(1, (x - 0.5) * 1.1)); g.connect(end); } end.connect(this.out); s.start(0, l[i].skip);
  }
  loop(b) { const s = this.a.createBufferSource(), g = this.water = this.a.createGain(); g.gain.value = 0; s.buffer = b; s.loop = true; s.loopStart = b.skip; s.loopEnd = Math.min(b.duration, b.skip + 12.5); s.connect(g); g.connect(this.out); s.start(0, b.skip); this.sea(this.level); }
  /** waves around the castles */
  sea(v) { this.level = v; if (this.water) this.water.gain.setTargetAtTime(v, this.a.currentTime, 0.6); }
}
/** some browsers keep the silence that packing puts in front */
function lead(b) { const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * 0.08); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.004) return Math.max(0, i / b.sampleRate - 0.001); return 0; }

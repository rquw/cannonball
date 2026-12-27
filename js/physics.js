// Loads the physics (C++ compiled to WebAssembly) and gives it a pleasant face.
const quiet = () => 0;

export async function physics(url = new URL("../cannon.wasm", import.meta.url)) {
  let mem; const view = () => new DataView(mem.buffer);
  const wasi = {
    clock_time_get: (id, precision, at) => { view().setBigUint64(at, BigInt(Math.round(performance.now() * 1e6)), true); return 0; },
    fd_write: (fd, list, n, out) => { let s = 0; for (let i = 0; i < n; i++) s += view().getUint32(list + i * 8 + 4, true); view().setUint32(out, s, true); return 0; },
    fd_close: quiet, fd_seek: quiet,
  };
  const bytes = await (await fetch(url)).arrayBuffer();
  const { instance } = await WebAssembly.instantiate(bytes, { wasi_snapshot_preview1: wasi });
  const x = instance.exports; mem = x.memory; x._initialize?.(); x.start();
  const p = Object.create(x);
  let buffer, f, u, vox, quads;
  const fresh = () => { if (buffer === mem.buffer) return; buffer = mem.buffer; f = new Float32Array(buffer, x.aus(), 96 * 1024); u = new Uint32Array(buffer, x.liste(), 65536); vox = new Uint8Array(buffer, x.vox(), 8 << 20); quads = new Uint8Array(buffer, x.netz(), 420000 * 8); };
  Object.defineProperties(p, {
    out: { get() { fresh(); return f; } }, list: { get() { fresh(); return u; } }, voxels: { get() { fresh(); return vox; } }, quads: { get() { fresh(); return quads; } },
  });
  const v3 = (i = 0) => { const a = p.out; return [a[i], a[i + 1], a[i + 2]]; };
  p.spot = (castle, n) => { const ok = x.platz(castle, n); return { ok: !!ok, p: v3() }; };
  p.ruin = castle => { x.ruine(castle); return v3(); };
  p.state = body => { if (!x.stand(body)) return null; const a = p.out; return { p: v3(), v: v3(3), up: v3(6), wet: a[9], calm: a[10] }; };
  p.ray = (o, d, far = 900) => { const hit = x.strahl(...o, ...d, far), a = p.out; return { body: hit, p: v3(), n: v3(3), far: a[6], kind: a[7], owner: a[8] }; };
  p.shoot = (kind, who, from, to, eye, before) => { const id = x.schuss(kind, who, ...from, ...to, ...eye, before), a = p.out; return { id, time: a[0], way: a[1], free: !!a[2], dir: v3(3) }; };
  p.events = () => { const n = x.ereignisse(), a = p.out, l = []; for (let i = 0; i < n; i++) l.push({ kind: a[i * 8], p: v3(i * 8 + 1), s: a[i * 8 + 4], who: a[i * 8 + 5], mat: a[i * 8 + 6] }); return l; };
  return p;
}
export const KIND = { rubble: 0, king: 1, ball: 2, balloon: 3, castle: 4, boat: 5 };
export const BALL = { iron: 0, bomb: 1, giant: 2, fire: 3, meteor: 4 };
export const EVENT = { hit: 1, crack: 2, bump: 3, splash: 4, blast: 5, fire: 6, king: 7, balloon: 8, collapse: 9 };

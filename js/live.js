// The moving picture for players who are not in the same room. WebCodecs where it exists, single pictures otherwise.
const W = 848, H = 480, RATE = 1_500_000;
const bytes = b => b instanceof Uint8Array ? b : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : new Uint8Array(b);

export class Camera {
  /** send(Uint8Array), tell(text) */
  constructor(send, tell) { this.send = send; this.tell = tell; this.c = document.createElement("canvas"); this.c.width = W; this.c.height = H; this.pen = this.c.getContext("2d", { alpha: false }); this.last = 0; this.keyAt = -1e9; this.pack = []; this.setup(); }
  async setup() {
    if (typeof VideoEncoder === "undefined") return; for (const codec of ["avc1.42001f", "avc1.4d001f", "vp8"]) { const c = { codec, width: W, height: H, bitrate: RATE, framerate: 30, latencyMode: "realtime", ...(codec[0] === "a" ? { avc: { format: "avc" } } : {}) }; try { if (!(await VideoEncoder.isConfigSupported(c)).supported) continue; } catch { continue; }
      const e = new VideoEncoder({ output: (k, m) => this.out(k, m), error: () => { this.enc = null; } }); e.configure(c); this.enc = e; return; }
  }
  out(k, m) {
    const d = m?.decoderConfig; if (d) { const t = "V|" + JSON.stringify({ codec: d.codec, d: d.description ? btoa(String.fromCharCode(...bytes(d.description))) : "" }); if (t !== this.config) { this.config = t; this.tell(t); } }
    const a = new Uint8Array(k.byteLength + 9), v = new DataView(a.buffer); a[0] = k.type === "key" ? 1 : 0; v.setUint32(1, Math.round(k.timestamp / 1000)); v.setUint32(5, k.byteLength); k.copyTo(a.subarray(9)); this.pack.push(a); if (this.pack.length >= 3 || a[0] || this.calm) this.flush();
  }
  flush() { if (!this.pack.length) return; const n = this.pack.reduce((s, a) => s + a.length, 1), o = new Uint8Array(n); o[0] = 2; let at = 1; for (const a of this.pack) { o.set(a, at); at += a.length; } this.pack = []; this.send(o); }
  /** somebody new is watching */
  again() { this.keyAt = -1e9; if (this.config) this.tell(this.config); }
  /** calm: nothing much moves, two pictures a second will do */
  frame(now, calm, ...layers) {
    if (now - this.last < (calm ? 480 : this.enc ? 31 : 160)) return; this.calm = calm; this.last = now; const l = layers[0], s = Math.max(W / l.width, H / l.height), w = l.width * s, h = l.height * s; for (const q of layers) this.pen.drawImage(q, (W - w) / 2, (H - h) / 2, w, h);
    if (this.enc) { if (this.enc.encodeQueueSize > 3) return; const f = new VideoFrame(this.c, { timestamp: Math.round(now * 1000) }), key = now - this.keyAt > 4000; if (key) this.keyAt = now; try { this.enc.encode(f, { keyFrame: key }); } catch { this.enc = null; } f.close(); }
    else if (!this.busy) { this.busy = true; this.c.toBlob(async b => { const d = new Uint8Array(await b.arrayBuffer()), o = new Uint8Array(d.length + 1); o[0] = 3; o.set(d, 1); this.send(o); this.busy = false; }, "image/jpeg", 0.5); }
  }
  close() { try { this.enc?.close(); } catch {} this.enc = null; }
}

export class Screen {
  constructor(canvas) { this.c = canvas; this.c.width = W; this.c.height = H; this.pen = canvas.getContext("2d", { alpha: false }); this.wait = true; }
  config(j) { if (typeof VideoDecoder === "undefined") { this.none = true; return; } if (j === this.cfg && this.dec?.state === "configured") return; try { this.dec?.close(); } catch {} const o = JSON.parse(j), c = { codec: o.codec, optimizeForLatency: true, ...(o.d ? { description: Uint8Array.from(atob(o.d), x => x.charCodeAt(0)) } : {}) }; this.cfg = j; this.wait = true; this.dec = new VideoDecoder({ output: f => { this.pen.drawImage(f, 0, 0, W, H); f.close(); this.seen = performance.now(); }, error: () => { this.wait = true; this.dec = null; if ((this.fails = (this.fails || 0) + 1) < 5) this.config(j); } }); this.dec.configure(c); }
  feed(u) {
    if (u[0] === 3) { createImageBitmap(new Blob([u.subarray(1)], { type: "image/jpeg" })).then(b => { this.pen.drawImage(b, 0, 0, W, H); this.seen = performance.now(); }); return; } if (!this.dec) return; const v = new DataView(u.buffer, u.byteOffset); let at = 1;
    while (at + 9 <= u.length) { const key = u[at] === 1, t = v.getUint32(at + 1), n = v.getUint32(at + 5), d = u.subarray(at + 9, at + 9 + n); at += 9 + n; if (key) this.wait = false; if (this.wait || this.dec.state !== "configured") continue; if (!key && this.dec.decodeQueueSize > 12) { this.wait = true; continue; } try { this.dec.decode(new EncodedVideoChunk({ type: key ? "key" : "delta", timestamp: t * 1000, data: d })); } catch { this.wait = true; } }
  }
  close() { try { this.dec?.close(); } catch {} this.dec = null; }
}

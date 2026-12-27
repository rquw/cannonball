// Draws the scene with WebGL 2: shadows, sky, water with reflections, smoke, glow, and a steady picture made of many slightly shifted ones.
import * as S from "./shaders.js";

export const COLORS = ["#e8402a", "#2f62f4", "#17a673", "#f2c21b", "#f08bb4", "#f07f13", "#8c5bd8", "#35c4d6"];
export const NAMES = ["RED", "BLUE", "GREEN", "YELLOW", "PINK", "ORANGE", "PURPLE", "TEAL"];
export const linear = h => { const n = parseInt(h.slice(1), 16), f = s => { const c = (n >> s & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return [f(16), f(8), f(0)]; };
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
export const M = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  look(e, t) { const z = V.norm(V.sub(e, t)), x = V.norm(V.cross([0, 1, 0], z)), y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
  lens(fov, aspect, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); },
  inv(m) { const o = new Float32Array(16), a = m, b = [a[0] * a[5] - a[1] * a[4], a[0] * a[6] - a[2] * a[4], a[0] * a[7] - a[3] * a[4], a[1] * a[6] - a[2] * a[5], a[1] * a[7] - a[3] * a[5], a[2] * a[7] - a[3] * a[6], a[8] * a[13] - a[9] * a[12], a[8] * a[14] - a[10] * a[12], a[8] * a[15] - a[11] * a[12], a[9] * a[14] - a[10] * a[13], a[9] * a[15] - a[11] * a[13], a[10] * a[15] - a[11] * a[14]], d = 1 / (b[0] * b[11] - b[1] * b[10] + b[2] * b[9] + b[3] * b[8] - b[4] * b[7] + b[5] * b[6]);
    o[0] = (a[5] * b[11] - a[6] * b[10] + a[7] * b[9]) * d; o[1] = (a[2] * b[10] - a[1] * b[11] - a[3] * b[9]) * d; o[2] = (a[13] * b[5] - a[14] * b[4] + a[15] * b[3]) * d; o[3] = (a[10] * b[4] - a[9] * b[5] - a[11] * b[3]) * d; o[4] = (a[6] * b[8] - a[4] * b[11] - a[7] * b[7]) * d; o[5] = (a[0] * b[11] - a[2] * b[8] + a[3] * b[7]) * d; o[6] = (a[14] * b[2] - a[12] * b[5] - a[15] * b[1]) * d; o[7] = (a[8] * b[5] - a[10] * b[2] + a[11] * b[1]) * d; o[8] = (a[4] * b[10] - a[5] * b[8] + a[7] * b[6]) * d; o[9] = (a[1] * b[8] - a[0] * b[10] - a[3] * b[6]) * d; o[10] = (a[12] * b[4] - a[13] * b[2] + a[15] * b[0]) * d; o[11] = (a[9] * b[2] - a[8] * b[4] - a[11] * b[0]) * d; o[12] = (a[5] * b[7] - a[4] * b[9] - a[6] * b[6]) * d; o[13] = (a[0] * b[9] - a[1] * b[7] + a[2] * b[6]) * d; o[14] = (a[13] * b[1] - a[12] * b[3] - a[14] * b[0]) * d; o[15] = (a[8] * b[3] - a[9] * b[1] + a[10] * b[0]) * d; return o; },
  apply(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; },
};

const mood = (sun, sunCol, zen, zenPow, rim, halo, stars, cloud, deep, haze, hazeK, sky, exp, night, size) => ({ sun: V.norm(sun), sunCol, zen, zenPow, rim, halo, stars, cloud, deep, haze, hazeK, sky, exp, night, size });
export const MOODS = [
  mood([-0.62, 0.55, 0.42], [8.6, 7.1, 5.2], [0.16, 0.36, 0.74], 0.55, [0.78, 0.92, 1.02], 1, 0, [0.46, 0.16, 0.5], [0.004, 0.115, 0.150], [0.50, 0.76, 0.95], 0.0003, 1.25, 0.62, 0, 0.018),
  mood([-0.80, 0.30, 0.24], [11.0, 5.6, 2.3], [0.17, 0.21, 0.66], 0.42, [1.45, 0.62, 0.34], 1.3, 0, [0.42, 0.13, 0.55], [0.010, 0.075, 0.120], [1.0, 0.50, 0.40], 0.0009, 1.0, 0.72, 0.35, 0.022),
  mood([0.70, 0.36, 0.45], [8.2, 6.3, 4.6], [0.26, 0.42, 0.62], 0.5, [1.05, 0.90, 0.80], 1.1, 0, [0.36, 0.15, 0.7], [0.012, 0.125, 0.125], [1.0, 0.82, 0.68], 0.0006, 1.1, 0.62, 0.1, 0.03),
  mood([0.45, 0.62, 0.38], [0.62, 0.84, 1.25], [0.022, 0.042, 0.100], 0.5, [0.075, 0.120, 0.205], 0.6, 1.4, [0.47, 0.22, 0.6], [0.003, 0.018, 0.034], [0.055, 0.090, 0.160], 0.0010, 1.35, 2.3, 1, 0.02),
];

/// colour and surface of every material: class * 8 + shade
function palette() {
  const base = { 1: ["#7e776c", 0.9], 2: ["#6d8b3a", 0.95], 3: ["#b9ae9b", 0.85], 4: ["#7f7a75", 0.8], 5: ["#8a5e36", 0.75], 6: ["#d3bc8c", 0.95], 7: ["#ffb41e", 0.34, 0.35], 8: ["#3a3d42", 0.35, 0.85], 9: ["#ff5a14", 1, 0, 5.5, 1], 10: ["#1d1a18", 0.95], 11: ["#edb98e", 0.6], 12: ["#0c0b0b", 0.4], 13: ["#e9e2d4", 0.8], 14: ["#ffc46b", 0.5, 0, 9], 15: ["#a6503a", 0.85], 24: ["#17171a", 0.3, 0.2], 25: ["#4e7a2c", 0.9], 26: ["#d8ecef", 0.25], 27: ["#ff8a2a", 1, 0, 12], 28: ["#9fd0d8", 0.1] };
  const lift = [1, 0.88, 1.1, 0.95, 0.8, 1.04, 0.68, 0.74], o = new Float32Array(256 * 2 * 4), times = (a, b) => a.map((x, i) => x * b[i]);
  for (let k = 0; k < 32; k++) { const [hex, rough = 0.8, metal = 0, glow = 0, flicker = 0] = k >= 16 && k < 24 ? [COLORS[k - 16], 0.62] : base[k] || ["#808080"];
    for (let s = 0; s < 8; s++) { let c = linear(hex); if (!glow) c = V.mul(c, lift[s]); if (k === 3 || k === 4 || k === 13) { if (s === 7) c = times(c, [0.72, 0.86, 0.55]); else if (s === 2) c = times(c, [1.03, 1, 0.94]); else if (s === 1) c = times(c, [0.97, 0.99, 1.05]); } if (k === 2 || k === 25) c = times(c, s % 3 === 0 ? [1.18, 1.05, 0.7] : s % 3 === 1 ? [0.85, 0.98, 0.9] : [1, 1, 1]);
      const i = (k * 8 + s) * 4; o.set([Math.min(0.95, c[0]), Math.min(0.95, c[1]), Math.min(0.95, c[2]), rough], i); o.set([metal, glow, flicker, 0], i + 1024); } }
  return o;
}
function noise() {      // soft clouds in red, their slope in green and blue, repeats at the edges
  const n = 256, h = new Float32Array(n * n), r = [...Array(5)].map((_, o) => { const m = 4 << o; return { m, v: Float32Array.from({ length: m * m }, () => Math.random()) }; });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, a = 0.5; for (const { m, v } of r) { const u = x / n * m, w = y / n * m, i = Math.floor(u), j = Math.floor(w); let f = u - i, g = w - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (a, b) => v[(a % m) + (b % m) * m]; s += a * ((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g); a *= 0.55; } h[y * n + x] = s; }
  let lo = 9, hi = -9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const o = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, k = v => (v - lo) / (hi - lo), dx = k(h[y * n + (x + 1) % n]) - k(h[y * n + (x + n - 1) % n]), dy = k(h[(y + 1) % n * n + x]) - k(h[(y + n - 1) % n * n + x]); o.set([k(h[i]) * 255, Math.max(0, Math.min(255, 128 - dx * 1400)), Math.max(0, Math.min(255, 128 - dy * 1400)), 255], i * 4); } return o;
}
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const WAVE = [-190, -140, 380, 280];

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const gl = this.gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance" }); if (!gl) throw Error("no webgl"); if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw Error("no float targets"); gl.getExtension("OES_texture_float_linear");
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); this.waiting = []; this.p = {}; const make = (n, v, f) => { this.p[n] = this.program(v, f); };
    make("shadow", S.SHADOW_V, S.SHADOW_F); make("solid", S.SOLID_V, S.SOLID_F); make("bits", S.BITS_V, S.BITS_F); make("sky", S.FULL, S.SKY_F); make("waves", S.FULL, S.WAVES_F); make("mirror", S.MIRROR_V, S.MIRROR_F); make("light", S.FULL, S.LIGHT_F); make("smoke", S.SMOKE_V, S.SMOKE_F); make("steady", S.FULL, S.STEADY_F); make("copy", S.FULL, S.COPY_F); make("down", S.FULL, S.DOWN_F); make("up", S.FULL, S.UP_F); make("final", S.FULL, S.FINAL_F);
    this.tVox = this.tex(4096, 2048, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE); this.tBody = this.tex(8, 1500, gl.RGBA32F, gl.RGBA, gl.FLOAT); this.tPal = this.tex(256, 2, gl.RGBA32F, gl.RGBA, gl.FLOAT, { data: palette() }); this.tNoise = this.tex(256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, { data: noise(), soft: true, repeat: true, mips: true });
    this.quads = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.quads); gl.bufferData(gl.ARRAY_BUFFER, 420000 * 8, gl.DYNAMIC_DRAW);
    this.vaoQ = gl.createVertexArray(); gl.bindVertexArray(this.vaoQ); for (const [i, n, t, o] of [[0, 4, gl.UNSIGNED_BYTE, 0], [1, 2, gl.UNSIGNED_BYTE, 4], [2, 1, gl.UNSIGNED_SHORT, 6]]) { gl.enableVertexAttribArray(i); gl.vertexAttribIPointer(i, n, t, 8, o); gl.vertexAttribDivisor(i, 1); }
    this.bits = gl.createBuffer(); this.nBits = 0; this.vaoB = gl.createVertexArray(); gl.bindVertexArray(this.vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, this.bits); gl.bufferData(gl.ARRAY_BUFFER, 7000 * 40, gl.DYNAMIC_DRAW); for (const [i, o] of [[0, 0], [1, 16]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(i, 1); } gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_INT, 40, 32); gl.vertexAttribDivisor(2, 1);
    this.puffs = gl.createBuffer(); this.vaoS = gl.createVertexArray(); gl.bindVertexArray(this.vaoS); gl.bindBuffer(gl.ARRAY_BUFFER, this.puffs); gl.bufferData(gl.ARRAY_BUFFER, 900 * 48, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.vao0 = gl.createVertexArray(); gl.bindVertexArray(null); this.shadeN = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)) >= 4096 ? 3072 : 2048;
    this.tShade = this.tex(this.shadeN, this.shadeN, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); this.fShade = this.frame([], this.tShade); const s = this.sCmp = gl.createSampler(); gl.samplerParameteri(s, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(s, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, gl.LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.samplerParameteri(s, w, gl.CLAMP_TO_EDGE);
    this.tSky = this.tex(1024, 512, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, { soft: true, mips: true, around: true }); this.fSky = this.frame([this.tSky]); this.waves = [0, 1].map(() => { const t = this.tex(380, 280, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, { soft: true }); const f = this.frame([t]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f }; });
    this.mood = MOODS[0]; this.sea = this.seaOld = 0; this.time = 0; this.hits = []; this.lamps = []; this.cloud = []; this.frameNo = 0; this.white = 0; this.dim = 0; this.setMood(0);
  }
  program(v, f) {
    const gl = this.gl, p = gl.createProgram(), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); return o; }, a = sh(gl.VERTEX_SHADER, v), b = sh(gl.FRAGMENT_SHADER, f); gl.linkProgram(p); let u = null;
    return { get id() { return p; }, use() { gl.useProgram(p); if (!u) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error((gl.getShaderInfoLog(a) || "") + (gl.getShaderInfoLog(b) || "") + gl.getProgramInfoLog(p)); u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const q = gl.getActiveUniform(p, i), name = q.name.replace("[0]", ""); u[name] = { at: gl.getUniformLocation(p, q.name), type: q.type }; } let unit = 0; for (const k in u) if ([gl.SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D, gl.SAMPLER_2D_SHADOW, gl.INT_SAMPLER_2D].includes(u[k].type)) { u[k].unit = unit; gl.uniform1i(u[k].at, unit++); } } return this; },
      set(o) { for (const k in o) { const q = u[k], x = o[k]; if (!q || x === undefined) continue; switch (q.type) { case gl.FLOAT: gl.uniform1f(q.at, x); break; case gl.INT: case gl.BOOL: gl.uniform1i(q.at, x); break; case gl.FLOAT_VEC2: gl.uniform2fv(q.at, x); break; case gl.FLOAT_VEC3: gl.uniform3fv(q.at, x); break; case gl.FLOAT_VEC4: gl.uniform4fv(q.at, x); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(q.at, false, x); break; default: gl.activeTexture(gl.TEXTURE0 + q.unit); gl.bindTexture(gl.TEXTURE_2D, x.t || x); gl.bindSampler(q.unit, x.s || null); } } return this; } };
  }
  tex(w, h, inside, format, type, { data = null, soft = false, repeat = false, around = false, mips = false } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); const lv = mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, lv, inside, w, h); if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, data); if (mips && data) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : soft ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, soft ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat || around ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); return t;
  }
  frame(colors, depth) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; }
  into(f, w, h) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); }
  full() { const gl = this.gl; gl.bindVertexArray(this.vao0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  setMood(i) {
    const gl = this.gl, m = this.mood = MOODS[i % MOODS.length]; this.moodNo = i % MOODS.length; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); this.into(this.fSky, 1024, 512); this.p.sky.use().set({ uZen: [...m.zen, m.zenPow], uRim: [...m.rim, m.halo], uSunS: [...m.sun, m.stars], uSunC: [...m.sunCol, 0], uCloud: [...m.cloud, 7.3 + i * 5.1] }); this.full(); gl.bindTexture(gl.TEXTURE_2D, this.tSky); gl.generateMipmap(gl.TEXTURE_2D);
  }
  /** brings everything the physics changed onto the graphics card */
  sync(ph, dt) {
    const gl = this.gl; this.dt = dt; ph.netze(); let n = ph.voxneu(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tVox); for (let i = 0; i < n; i++) { const o = ph.list[i * 2], a = o >> 12, b = o + ph.list[i * 2 + 1] - 1 >> 12; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, 4096, b - a + 1, gl.RED_INTEGER, gl.UNSIGNED_BYTE, ph.voxels, a * 4096); }
    n = ph.netzneu(); if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.quads); for (let i = 0; i < n; i++) { const o = ph.list[i * 2] * 8, l = ph.list[i * 2 + 1] * 8; gl.bufferSubData(gl.ARRAY_BUFFER, o, ph.quads, o, l); } } this.nQuads = ph.netzende();
    n = ph.koerper(); if (n) { gl.bindTexture(gl.TEXTURE_2D, this.tBody); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, n, gl.RGBA, gl.FLOAT, ph.out, 0); }
    n = this.nBits = ph.teile(); if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bits); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ph.out, 0, n * 10); }
    n = ph.wellen(); for (let i = 0; i < n && this.hits.length < 96; i++) this.hits.push([ph.out[i * 4], ph.out[i * 4 + 1], ph.out[i * 4 + 2], ph.out[i * 4 + 3]]);
    n = ph.quellen(); const o = ph.out; for (let i = 0; i < n; i++) { const a = i * 10, heat = o[a + 9]; if (heat > 0.3 && o[a + 6] < 4 && Math.random() > 0.45) continue; this.puff([o[a], o[a + 1], o[a + 2]], [o[a + 3], o[a + 4], o[a + 5]], o[a + 6], o[a + 7], o[a + 8], heat); }
    this.fires = []; n = ph.feuer(); for (let i = 0; i < n; i++) this.fires.push([ph.out[i * 4], ph.out[i * 4 + 1], ph.out[i * 4 + 2], ph.out[i * 4 + 3]]); if (this.mood.night > 0.2) { this.glows = []; n = ph.lampen(); for (let i = 0; i < n; i++) this.glows.push([ph.out[i * 4], ph.out[i * 4 + 1], ph.out[i * 4 + 2]]); } else this.glows = [];
  }
  /** one little cloud: dust is light, soot is dark, heat glows */
  puff(p, v, r, dust, soot, heat) { if (dust + soot + heat < 0.02) return; if (this.cloud.length > 700) this.cloud.splice(0, 40); const s = dust + soot + 1e-3, j = r * 0.35, R = () => Math.random() - 0.5; this.cloud.push({ p: [p[0] + R() * j, p[1] + R() * j, p[2] + R() * j], v: [v[0] * 0.5 + R() * 3, v[1] * 0.5 + R() * 3 + 1, v[2] * 0.5 + R() * 3], r: r * (0.8 + Math.random() * 0.5), grow: 1.4 + r * 0.45, age: 0, life: heat > 0.6 && dust + soot < 0.3 ? 0.55 + Math.random() * 0.5 : (dust > 0.2 ? 2.2 : 1.2) + Math.random() * 1.6, d: Math.min(1, s * 1.15 + heat * 0.25), c: V.mix([0.60, 0.55, 0.48], [0.13, 0.125, 0.12], soot / s), h: Math.min(1.6, heat * 0.62), seed: Math.random(), kind: 0 }); }
  trail(p, r, color, life = 0.7) { this.cloud.push({ p: [...p], v: [0, 0, 0], r, grow: -r * 0.6, age: 0, life, d: 0.55, c: color, h: 0, seed: Math.random(), kind: 2 }); }
  flash(p, r, color = [30, 17, 7], life = 0.16, light = 9000) { this.cloud.push({ p: [...p], v: [0, 0, 0], r, grow: r * 3, age: 0, life, d: 1, c: color, h: 0, seed: 0, kind: 1 }); this.lamps.push({ p: [p[0], p[1] + 3, p[2]], c: [1, 0.55, 0.22], k: light, r: 130, age: 0, life: 0.32 }); }
  step(dt) {      // smoke, lights, ripples
    this.time += dt; const wind = 3.2; for (const c of this.cloud) { c.age += dt; const k = Math.exp(-1.6 * dt); c.v[0] = (c.v[0] - wind) * k + wind; c.v[2] *= k; c.v[1] = c.v[1] * k + (c.h * 26 * Math.max(0, 1 - c.age * 1.4) + (c.kind ? 0 : 1.6)) * dt; if (c.kind) c.v[0] = 0; for (let i = 0; i < 3; i++) c.p[i] += c.v[i] * dt; c.r += c.grow * dt * (c.kind ? 1 : Math.exp(-c.age * 0.8)); }
    this.cloud = this.cloud.filter(c => c.age < c.life && c.r > 0.05); for (const l of this.lamps) l.age += dt; this.lamps = this.lamps.filter(l => l.age < l.life);
    const gl = this.gl; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); this.waveRest = Math.min(0.05, (this.waveRest || 0) + dt); while (this.waveRest >= 1 / 60) { this.waveRest -= 1 / 60; const h = this.hits.splice(0, 24), a = new Float32Array(96); h.forEach((x, i) => a.set(x, i * 4)); const [o, w] = this.waves; this.into(w.f, 380, 280); this.p.waves.use().set({ tOld: o.t, uWave: WAVE, uHit: a, uHits: h.length }); this.full(); this.waves.reverse(); }
  }
  /** shadow map around a point */
  shadows(c, R) {
    const gl = this.gl, s = this.mood.sun, x = V.norm(V.cross([0, 1, 0], s)), y = V.cross(s, x), D = R + 110, t = 2 * R / this.shadeN, snap = v => Math.round(v / t) * t, cx = snap(V.dot(c, x)), cy = snap(V.dot(c, y)), cz = V.dot(c, s);
    this.light = new Float32Array([x[0] / R, y[0] / R, -s[0] / D, 0, x[1] / R, y[1] / R, -s[1] / D, 0, x[2] / R, y[2] / R, -s[2] / D, 0, -cx / R, -cy / R, cz / D, 1]); this.lightW = 2 * R; this.lightD = 2 * D;
    this.into(this.fShade, this.shadeN, this.shadeN); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); this.p.shadow.use().set({ uLight: this.light, tBody: this.tBody }); this.cubes(); gl.disable(gl.POLYGON_OFFSET_FILL);
  }
  cubes() { const gl = this.gl; gl.bindVertexArray(this.vaoQ); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.nQuads || 0); }
  allLamps(eye) { const l = []; for (const a of this.lamps) { const s = 1 - a.age / a.life; l.push([...a.p, a.r, ...V.mul(a.c, a.k * s * s)]); } for (const f of this.fires || []) l.push([f[0], f[1], f[2], 70, ...V.mul([1, 0.42, 0.12], f[3] * 900 * (0.85 + Math.random() * 0.25))]); let g = (this.glows || []).map(q => [...q, 34, ...V.mul([1, 0.6, 0.25], 130 * this.mood.night)]); const free = 16 - l.length; if (g.length > free) { if (V.len(V.sub(this.eye || eye, eye)) > 190) { const n = g.length; g = Array.from({ length: Math.max(0, free) }, (_, i) => g[Math.floor((i + 0.5) * n / free)]); } else g.sort((a, b) => Math.hypot(a[0] - eye[0], a[2] - eye[2]) - Math.hypot(b[0] - eye[0], b[2] - eye[2])); } return l.concat(g).slice(0, 16); }
}

/** One camera with its own size. The big screen has one, the still pictures for the phones have another. */
export class View {
  constructor(stage) { this.s = stage; this.w = this.h = 0; this.n = 0; }
  size(w, h) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === this.w && h === this.h) return; const s = this.s, gl = s.gl; for (const t of this.all || []) t.t ? (gl.deleteTexture(t.t)) : gl.deleteFramebuffer(t.f); this.all = []; this.w = w; this.h = h; this.fresh = true;
    const T = (...a) => { const t = s.tex(...a); this.all.push({ t }); return t; }, F = (...a) => { const f = s.frame(...a); this.all.push({ f }); return f; }, half = o => [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, { soft: true, ...o }];
    this.tMat = T(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE); this.tNor = T(w, h, gl.RGB10_A2, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV); this.tMv = T(w, h, gl.RG16F, gl.RG, gl.HALF_FLOAT); this.tZ = T(w, h, gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT); this.fSolid = F([this.tMat, this.tNor, this.tMv], this.tZ);
    this.tCol = T(w, h, ...half()); this.tMv2 = T(w, h, gl.RG16F, gl.RG, gl.HALF_FLOAT); this.fLight = F([this.tCol, this.tMv2]); this.hist = [0, 1].map(() => { const t = T(w, h, ...half()); return { t, f: F([t]) }; }); this.tMix = T(w, h, ...half()); this.fMix = F([this.tMix]);
    this.mw = w >> 1; this.mh = h >> 1; this.tMir = T(this.mw, this.mh, ...half()); this.tMirZ = T(this.mw, this.mh, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT); this.fMir = F([this.tMir], this.tMirZ);
    this.glow = []; let a = w, b = h; for (let i = 0; i < 6 && a > 24 && b > 24; i++) { a >>= 1; b >>= 1; const d = T(a, b, ...half()), u = T(a, b, ...half()); this.glow.push({ w: a, h: b, d, fd: F([d]), u, fu: F([u]) }); }
  }
  /** cam: { eye, look, fov }. target: framebuffer or null for the canvas */
  draw(cam, { target = null, tw = this.s.canvas.width, th = this.s.canvas.height, first = false, keep = 0.92, smoke = true, white = 0, dim = 0 } = {}) {
    const s = this.s, gl = s.gl, m = s.mood, { w, h } = this, n = this.n++; if (first || this.fresh) { this.old = null; this.fresh = false; }
    const view = M.look(cam.eye, cam.look), lens = M.lens(cam.fov, tw / th, 5, 2600), vp = M.mul(lens, view), old = this.old?.vp || vp, jit = [(halton(n % 16 + 1, 2) - 0.5) * 2 / w, (halton(n % 16 + 1, 3) - 0.5) * 2 / h]; this.vp = vp; const vpj = new Float32Array(vp); for (let i = 0; i < 4; i++) { vpj[i * 4] += jit[0] * vp[i * 4 + 3]; vpj[i * 4 + 1] += jit[1] * vp[i * 4 + 3]; }
    s.eye = cam.eye; const lamps = s.allLamps(cam.look), lp = new Float32Array(64), lc = new Float32Array(64); lamps.forEach((l, i) => { lp.set(l.slice(0, 4), i * 4); lc.set(l.slice(4, 7), i * 4); });
    const env = { uVP: vp, uVPold: old, uInv: M.inv(vpj), uView: view, uLight: s.light, uEye: cam.eye, uSun: m.sun, uSunCol: m.sunCol, uHaze: m.haze, uDeep: m.deep, uWave: WAVE, uTime: s.time, uSea: s.sea, uSeaOld: this.old?.sea ?? s.sea, uSunSize: m.size, uHazeK: m.hazeK, uSkyK: m.sky, uGlow: 1 / Math.max(m.exp, 0.62) * 0.62, uLightW: s.lightW, uLightD: s.lightD, uNight: m.night, uSize: [w, h], uJit: jit, uFrame: n, uLamps: lamps.length, uLampP: lp, uLampC: lc, tPal: s.tPal, tSky: s.tSky, tWaves: s.waves[0].t, tShade: { t: s.tShade, s: s.sCmp }, tShadeZ: s.tShade, tVox: s.tVox, tBody: s.tBody, tNoise: s.tNoise, uDt: s.dt || 1 / 60 };
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); gl.clearDepth(1);
    // the world upside down
    const flip = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * s.sea, 0, 1]); s.into(this.fMir, this.mw, this.mh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.cullFace(gl.FRONT); s.p.mirror.use().set({ ...env, uVPm: M.mul(vp, flip) }); s.cubes(); gl.cullFace(gl.BACK);
    // solid things
    s.into(this.fSolid, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); s.p.solid.use().set(env); s.cubes(); if (s.nBits) { s.p.bits.use().set(env); gl.bindVertexArray(s.vaoB); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, s.nBits); }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); s.into(this.fLight, w, h); s.p.light.use().set({ ...env, tMat: this.tMat, tNor: this.tNor, tMove: this.tMv, tZ: this.tZ, tMirror: this.tMir }); s.full();
    const [a, b] = this.hist; s.into(b.f, w, h); s.p.steady.use().set({ tNow: this.tCol, tMove: this.tMv2, tLast: a.t, uSize: [w, h], uKeep: this.old ? keep : 0 }); s.full(); this.hist.reverse();
    s.into(this.fMix, w, h); s.p.copy.use().set({ tA: this.hist[0].t }); s.full(); if (smoke && s.cloud.length) this.smoke(env, cam);
    let src = this.tMix, sw = w, sh = h; const g = this.glow; g.forEach((l, i) => { s.into(l.fd, l.w, l.h); s.p.down.use().set({ tA: src, uTexel: [1 / l.w, 1 / l.h], uCut: i ? 0 : 1.6 / m.exp }); s.full(); src = l.d; sw = l.w; sh = l.h; });
    for (let i = g.length - 1; i >= 0; i--) { const l = g[i], up = g[i + 1]; s.into(l.fu, l.w, l.h); s.p.copy.use().set({ tA: l.d }); s.full(); if (up) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); s.p.up.use().set({ tA: up.u, uTexel: [1 / up.w, 1 / up.h] }); s.full(); gl.disable(gl.BLEND); } }
    s.into(target, tw, th); s.p.final.use().set({ tA: this.tMix, tGlow: g[0].u, uSize: [w, h], uExp: m.exp, uWhite: white, uDim: dim, uFrame: n }); s.full(); this.old = { vp, sea: s.sea };
  }
  smoke(env, cam) {
    const s = this.s, gl = s.gl, f = V.norm(V.sub(cam.look, cam.eye)), l = s.cloud.map(c => ({ c, d: V.dot(V.sub(c.p, cam.eye), f) })).filter(x => x.d > 2).sort((a, b) => b.d - a.d).slice(-900), a = new Float32Array(l.length * 12);
    l.forEach(({ c }, i) => { const t = c.age / c.life, fade = c.kind === 1 ? (1 - t) ** 2 : Math.min(1, c.age * 14 + 0.25) * (1 - t) ** 1.3; a.set([...c.p, c.r, ...c.c, c.d * fade, c.h * Math.max(0, 1 - t * 1.25), c.seed, c.age, c.kind], i * 12); });
    if (!l.length) return; gl.bindBuffer(gl.ARRAY_BUFFER, s.puffs); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); s.p.smoke.use().set({ ...env, tZ: this.tZ, uOut: [this.w, this.h] }); gl.bindVertexArray(s.vaoS); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, l.length); gl.disable(gl.BLEND);
  }
  /** where a point of the world is on the picture, 0 to 1 */
  where(p) { const q = M.apply(this.vp, p); return { x: q[0] * 0.5 + 0.5, y: 0.5 - q[1] * 0.5, front: q[3] > 0 }; }
  /** and the other way round: direction of a pixel */
  beam(cam, x, y, aspect) { const v = M.look(cam.eye, cam.look), t = Math.tan(cam.fov / 2), a = (x * 2 - 1) * t * aspect, b = (1 - y * 2) * t; return V.norm([v[0] * a + v[1] * b - v[2], v[4] * a + v[5] * b - v[6], v[8] * a + v[9] * b - v[10]]); }
}

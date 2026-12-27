// All shaders. One block is one unit, y points up, the sea is a plane at uSea.
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp sampler2DShadow;
const float PI = 3.14159265;
float h31(ivec3 p) { uint h = uint(p.x) * 374761393u + uint(p.y) * 668265263u + uint(p.z) * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return float((h ^ (h >> 16)) & 0xffffffu) / 16777216.0; }
float h21(vec2 p) { return h31(ivec3(ivec2(floor(p)), 7)); }
float n21(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
float fbm(vec2 p, int o) { float s = 0., a = .5; for (int i = 0; i < o; i++) { s += a * n21(p); p = vec2(p.x * 1.6 - p.y * 1.2, p.x * 1.2 + p.y * 1.6) + 3.7; a *= .5; } return s; }
float sat(float x) { return clamp(x, 0., 1.); }
`;

// Everything about one picture
export const FRAME = `
uniform mat4 uVP, uVPold, uInv, uView, uLight; uniform vec3 uEye, uSun, uSunCol, uHaze, uDeep; uniform vec4 uWave;      // lower corner and size of the wave field
uniform float uTime, uSea, uSeaOld, uSunSize, uHazeK, uSkyK, uGlow, uLightW, uLightD, uNight; uniform vec2 uSize, uJit; uniform int uFrame, uLamps; uniform vec4 uLampP[16], uLampC[16];
`;

export const FULL = `#version 300 es
precision highp float; out vec2 uv; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1); uv = p * .5 + .5; gl_Position = vec4(p, 0, 1); }`;

const CUBES = `
layout(location = 0) in uvec4 aP; layout(location = 1) in uvec2 aS; layout(location = 2) in uint aB; uniform highp sampler2D tBody;
const vec2 CORNER[6] = vec2[6](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1));
vec4 row(int i) { return texelFetch(tBody, ivec2(i, int(aB)), 0); }
void corner(out vec3 p, out vec3 n) { vec2 q = CORNER[gl_VertexID]; int s = int(aP.w), a = s >> 1, b = (a + 1) % 3, c = (a + 2) % 3; bool plus = (s & 1) == 1; if (!plus) q = q.yx; p = vec3(aP.xyz); p[b] += q.x * float(aS.x); p[c] += q.y * float(aS.y); n = vec3(0); n[a] = plus ? 1. : -1.; }
vec3 place(int i, vec4 l) { return vec3(dot(row(i), l), dot(row(i + 1), l), dot(row(i + 2), l)); }
`;
const VOXEL = `
uniform usampler2D tVox; uniform highp sampler2D tBody;
uint voxel(vec4 b, ivec3 v) { if (any(lessThan(v, ivec3(0))) || v.x >= int(b.y) || v.y >= int(b.z) || v.z >= int(b.w)) return 0u; int i = int(b.x) + v.x + int(b.y) * (v.y + int(b.z) * v.z); return texelFetch(tVox, ivec2(i & 4095, i >> 12), 0).r; }
`;

// Shadow map
export const SHADOW_V = HEAD + CUBES + `uniform mat4 uLight; void main() { vec3 p, n; corner(p, n); gl_Position = uLight * vec4(place(0, vec4(p, 1)), 1); }`;
export const SHADOW_F = HEAD + `void main() {}`;

// Geometry: material, normal, motion
export const SOLID_V = HEAD + CUBES + `uniform mat4 uVP, uVPold; uniform vec2 uJit; out vec3 vL; flat out vec3 vN; flat out int vB; out vec4 vNow, vOld;
void main() { vec3 p, n; corner(p, n); vec4 l = vec4(p, 1); vL = p; vN = n; vB = int(aB); vNow = uVP * vec4(place(0, l), 1); vOld = uVPold * vec4(place(3, l), 1); gl_Position = vNow; gl_Position.xy += uJit * vNow.w; }`;
const OUT = `layout(location = 0) out vec4 oMat; layout(location = 1) out vec4 oNor; layout(location = 2) out vec4 oMove; vec2 moved(vec4 a, vec4 b) { return (b.xy / b.w - a.xy / a.w) * .5; }
`;
export const SOLID_F = HEAD + VOXEL + OUT + `in vec3 vL; flat in vec3 vN; flat in int vB; in vec4 vNow, vOld;
void main() {
  vec4 b = texelFetch(tBody, ivec2(6, vB), 0); vec3 n = vN, l = vL; ivec3 v = ivec3(floor(l - n * .5)); uint m = voxel(b, v); vec3 f = l - vec3(v), N = n; float px = length(fwidth(l)); const float e = .2;
  float big = sat(1.6 - px * 2.4); if (big > 0.) for (int a = 0; a < 3; a++) { if (abs(n[a]) > .5) continue; float d = 0., s = 0.; if (f[a] < e) { d = e - f[a]; s = -1.; } else if (f[a] > 1. - e) { d = f[a] - 1. + e; s = 1.; } if (s == 0.) continue; ivec3 w = v; w[a] += int(s); if (voxel(b, w) == 0u) N[a] += s * d / e * .75 * big; }
  // little dark corners where blocks meet
  int a = abs(n.x) > .5 ? 0 : abs(n.y) > .5 ? 1 : 2, u = (a + 1) % 3, w = (a + 2) % 3; ivec3 o = v; o[a] += int(n[a]); ivec3 du = ivec3(0), dw = ivec3(0); du[u] = 1; dw[w] = 1; float fu = f[u], fw = f[w];
  float L = voxel(b, o - du) != 0u ? 1. : 0., R = voxel(b, o + du) != 0u ? 1. : 0., D = voxel(b, o - dw) != 0u ? 1. : 0., U = voxel(b, o + dw) != 0u ? 1. : 0.;
  float c0 = voxel(b, o - du - dw) != 0u ? 1. : 0., c1 = voxel(b, o + du - dw) != 0u ? 1. : 0., c2 = voxel(b, o - du + dw) != 0u ? 1. : 0., c3 = voxel(b, o + du + dw) != 0u ? 1. : 0.;
  float x = max(L * (1. - fu), R * fu), y = max(D * (1. - fw), U * fw), c = max(max(c0 * (1. - fu) * (1. - fw), c1 * fu * (1. - fw)), max(c2 * (1. - fu) * fw, c3 * fu * fw)); float ao = (1. - .5 * x * x) * (1. - .5 * y * y) * (1. - .35 * c * c);
  vec4 r0 = texelFetch(tBody, ivec2(0, vB), 0), r1 = texelFetch(tBody, ivec2(1, vB), 0), r2 = texelFetch(tBody, ivec2(2, vB), 0); vec4 q = vec4(N, 0);
  oNor = vec4(normalize(vec3(dot(r0, q), dot(r1, q), dot(r2, q))) * .5 + .5, 1); oMat = vec4(float(m) / 255., h31(v + int(b.x) % 1024), ao, 1); oMove = vec4(moved(vNow, vOld), 0, 1);
}`;

// Flying bits: little cubes, stretched while they are sparks
export const BITS_V = HEAD + `layout(location = 0) in vec4 aP; layout(location = 1) in vec4 aV; layout(location = 2) in uvec2 aM; uniform mat4 uVP, uVPold; uniform vec2 uJit; uniform float uDt; flat out vec3 vN; flat out uint vM; out vec4 vNow, vOld;
const vec2 C[6] = vec2[6](vec2(0, 0), vec2(1, 0), vec2(1, 1), vec2(0, 0), vec2(1, 1), vec2(0, 1)); uint pcg(inout uint s) { s = s * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; } float zz(inout uint s) { return float(pcg(s) >> 8) / 16777216.; }
void main() {
  int s = gl_VertexID / 6, a = s >> 1, u = (a + 1) % 3, w = (a + 2) % 3; vec2 q = C[gl_VertexID % 6]; bool plus = (s & 1) == 1; if (!plus) q = q.yx; vec3 p, n = vec3(0); n[a] = plus ? 1. : -1.; p[a] = n[a] * .5; p[u] = q.x - .5; p[w] = q.y - .5;
  uint r = aM.y; vec3 ax = normalize(vec3(zz(r), zz(r), zz(r)) - .5 + 1e-3); float t = aV.w, w0 = zz(r) * 6. + t * 5. * (zz(r) - .5), c = cos(w0), si = sin(w0); mat3 k = mat3(c) + (1. - c) * outerProduct(ax, ax) + si * mat3(0, ax.z, -ax.y, -ax.z, 0, ax.x, ax.y, -ax.x, 0);
  bool spark = (aM.x >> 3) == 27u; vec3 pl = k * p * aP.w * min(1., t * 2.5) * 1.6; if (spark) { vec3 d = normalize(aV.xyz + 1e-3); pl += d * dot(pl, d) * min(5., length(aV.xyz) * .12); }
  vNow = uVP * vec4(aP.xyz + pl, 1); vOld = uVPold * vec4(aP.xyz + pl - aV.xyz * uDt, 1); gl_Position = vNow; gl_Position.xy += uJit * vNow.w; vN = k * n; vM = aM.x;
}`;
export const BITS_F = HEAD + OUT + `flat in vec3 vN; flat in uint vM; in vec4 vNow, vOld; void main() { oMat = vec4(float(vM) / 255., .5, 1, 1); oNor = vec4(normalize(vN) * .5 + .5, 1); oMove = vec4(moved(vNow, vOld), 0, 1); }`;

// Sky, painted once per mood into a panorama
export const SKY_F = HEAD + `uniform vec4 uZen, uRim, uSunS, uSunC, uCloud; in vec2 uv; out vec4 o;
void main() {
  float ph = (uv.x - .5) * 2. * PI, th = uv.y * PI; vec3 d = vec3(sin(th) * sin(ph), cos(th), sin(th) * cos(ph)); float y = max(d.y, 0.);
  vec3 c = mix(uRim.rgb, uZen.rgb, pow(y, uZen.w)); float s = sat(dot(d, uSunS.xyz)); c += uSunC.rgb * (.05 * pow(s, 6.) + .16 * pow(s, 60.) + .5 * pow(s, 700.)) * uRim.w * smoothstep(-.1, .05, d.y);
  if (d.y > .015) { vec2 p = d.xz / (d.y + .12) * 1.1 + uCloud.w; float q = fbm(p, 6), w = smoothstep(uCloud.x, uCloud.x + .28, q) * smoothstep(.015, .16, d.y); float q2 = fbm(p + uSunS.xz * .16, 5); float li = sat(.6 + (q - q2) * 2.6); c = mix(c, (uCloud.y * uSunC.rgb * (.35 + .65 * li) + uZen.rgb * uCloud.z), w * .85); }
  if (uSunS.w > 0.) { vec2 p = vec2(ph, th) * 90.; vec2 i = floor(p); float r = h21(i); if (r > .985 && d.y > 0.) { vec2 f = fract(p) - .5; c += vec3(.8, .85, 1) * uSunS.w * exp(-dot(f, f) * 30.) * (r - .985) * 66. * smoothstep(0., .25, d.y); } }
  if (d.y < 0.) c = mix(uRim.rgb, uRim.rgb * .35, sat(-d.y * 3.)); o = vec4(min(c, 40.), 1);
}`;

// Ripples from splashes: height now, height before, foam
export const WAVES_F = HEAD + `uniform sampler2D tOld; uniform vec4 uWave; uniform vec4 uHit[24]; uniform int uHits; in vec2 uv; out vec4 o;
void main() {
  ivec2 m = textureSize(tOld, 0) - 1, p = ivec2(gl_FragCoord.xy);
#define T(x, y) texelFetch(tOld, clamp(p + ivec2(x, y), ivec2(0), m), 0)
  vec4 c = T(0, 0), l = T(-1, 0), e = T(1, 0), a = T(0, -1), u = T(0, 1); float lap = (l.x + e.x + a.x + u.x) * .2 + (T(-1, -1).x + T(1, -1).x + T(-1, 1).x + T(1, 1).x) * .05 - c.x;
  float h = c.x + (c.x - c.y) * .994 + lap * .42; h *= .9985; vec2 w = uWave.xy + uv * uWave.zw; vec2 r = min(vec2(p), vec2(m - p)); h *= smoothstep(0., 14., min(r.x, r.y));
  float foam = max(0., (c.z * .5 + (l.z + e.z + a.z + u.z) * .125) * .986 - .0011); foam += sat(abs(lap) * 3.2 - .16) * .14;
  for (int i = 0; i < uHits; i++) { float d = distance(w, uHit[i].xy) / max(1.5, uHit[i].z); if (d < 2.5) { float s = uHit[i].w; h += s * (exp(-d * d * 1.8) * -1.1 + .55 * exp(-(d - 1.3) * (d - 1.3) * 6.)); foam = max(foam, exp(-d * d) * min(.72, .12 + s * .3)); } }
  o = vec4(clamp(h, -5., 5.), c.x, min(foam, .78), 0);
}`;

const LIGHTING = `
uniform sampler2D tPal, tSky, tWaves, tMirror; uniform sampler2DShadow tShade; uniform highp sampler2D tShadeZ;
vec2 skyuv(vec3 d) { return vec2(atan(d.x, d.z) / (2. * PI) + .5, acos(clamp(d.y, -1., 1.)) / PI); }
vec3 sky(vec3 d, float mip) { return textureLod(tSky, skyuv(d), mip).rgb * uSkyK; }
vec2 spiral(int i, int n, float a) { float r = sqrt((float(i) + .5) / float(n)), t = float(i) * 2.39996 + a; return vec2(cos(t), sin(t)) * r; }
/// share of the sun that arrives, softer the further away the thing in between is
float shade(vec3 p, vec3 n, float a) {
  vec4 q = uLight * vec4(p + n * .3 + uSun * .15, 1); vec3 s = q.xyz * .5 + .5; if (any(lessThan(s, vec3(.002))) || any(greaterThan(s, vec3(.998)))) return 1.; float bias = .25 / uLightD, b = 0., c = 0.; float find = 3.2 / uLightW;
  for (int i = 0; i < 6; i++) { float z = textureLod(tShadeZ, s.xy + spiral(i, 6, a) * find, 0.).r; if (z < s.z - bias) { b += z; c++; } } if (c == 0.) return 1.;
  float d = (s.z - b / c) * uLightD, r = clamp(d * uSunSize * 2., .22, 4.5) / uLightW, h = 0.; for (int i = 0; i < 10; i++) h += textureLod(tShade, vec3(s.xy + spiral(i, 10, a) * r, s.z - bias), 0.); return h / 10.;
}
float shade1(vec3 p, vec3 n) { vec4 q = uLight * vec4(p + n * .5, 1); vec3 s = q.xyz * .5 + .5; if (any(lessThan(s, vec3(.002))) || any(greaterThan(s, vec3(.998)))) return 1.; return textureLod(tShade, vec3(s.xy, s.z - .4 / uLightD), 0.); }
vec3 lamps(vec3 p, vec3 n, float wrap) { vec3 c = vec3(0); for (int i = 0; i < uLamps; i++) { vec3 d = uLampP[i].xyz - p; float q = dot(d, d), r = uLampP[i].w; if (q > r * r) continue; float l = sqrt(q); c += uLampC[i].rgb * max((dot(n, d / l) + wrap) / (1. + wrap), 0.) / (q + 4.) * pow(sat(1. - q / (r * r)), 2.); } return c; }
/// light of the sky, a little green and warm light from below
vec3 around(vec3 n) { vec3 c = sky(n, 6.) * (.62 + .38 * n.y); return c + uSunCol * max(uSun.y, .15) * vec3(.060, .058, .040) * (.55 - .45 * n.y); }
float ggx(float nh, float r) { float a = r * r, a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }
`;

// What the water mirrors: the same scene upside down, simply lit
export const MIRROR_V = HEAD + CUBES + `uniform mat4 uVPm; out vec3 vL, vP; flat out vec3 vN; flat out int vB; void main() { vec3 p, n; corner(p, n); vL = p; vN = n; vB = int(aB); vP = place(0, vec4(p, 1)); gl_Position = uVPm * vec4(vP, 1); }`;
export const MIRROR_F = HEAD + FRAME + VOXEL + LIGHTING + `in vec3 vL, vP; flat in vec3 vN; flat in int vB; out vec4 o;
void main() { if (vP.y < uSea - .2) discard; vec4 b = texelFetch(tBody, ivec2(6, vB), 0); ivec3 v = ivec3(floor(vL - vN * .5)); uint m = voxel(b, v); vec4 q = vec4(vN, 0); vec3 N = normalize(vec3(dot(texelFetch(tBody, ivec2(0, vB), 0), q), dot(texelFetch(tBody, ivec2(1, vB), 0), q), dot(texelFetch(tBody, ivec2(2, vB), 0), q)));
  vec4 c = texelFetch(tPal, ivec2(int(m), 0), 0), k = texelFetch(tPal, ivec2(int(m), 1), 0); vec3 l = around(N) * .8 + uSunCol * max(dot(N, uSun), 0.) * shade1(vP, N) + lamps(vP, N, .2); o = vec4(min(c.rgb * l + c.rgb * k.y * uGlow, 30.), 1); }`;

// The picture: sun, sky, water, haze
export const LIGHT_F = HEAD + FRAME + LIGHTING + `
uniform sampler2D tMat, tNor, tMove; uniform highp sampler2D tZ; layout(location = 0) out vec4 oCol; layout(location = 1) out vec4 oMove; in vec2 uv;
vec3 at(ivec2 g, float z) { vec4 f = uInv * vec4((vec2(g) + .5) / uSize * 2. - 1., z * 2. - 1., 1); return f.xyz / f.w; }
vec2 moved(vec4 a, vec4 b) { return (b.xy / b.w - a.xy / a.w) * .5; }
/// swell: height and slope
vec3 swell(vec2 p, float t) { const vec2 r[6] = vec2[6](vec2(.86, .5), vec2(-.42, .91), vec2(.98, -.19), vec2(.3, .95), vec2(-.77, -.64), vec2(.6, -.8)); const float l[6] = float[6](46., 29., 17., 10.5, 6.7, 4.1), a[6] = float[6](.42, .28, .15, .085, .05, .028); vec3 s = vec3(0); for (int i = 0; i < 6; i++) { float k = 2. * PI / l[i], w = sqrt(42. * k) * .42, f = dot(p, r[i]) * k + t * w + float(i) * 1.7, e = exp(sin(f) - 1.); s.x += a[i] * (2. * e - .8); s.yz += r[i] * (a[i] * 2. * e * cos(f) * k); } return s; }
vec3 under(vec3 c, float l) { return c * exp(-vec3(.21, .075, .062) * l) + uDeep * (1. - exp(-.075 * l)); }
/// how much of the sky this spot sees, from the depth buffer
float open(vec3 P, vec3 N, float far, float a) { float r = 11., px = min(r / far * uSize.y * uView[1][1] * .9, uSize.y * .22), s = 0.; vec2 c = gl_FragCoord.xy; const int n = 10; for (int i = 0; i < n; i++) { ivec2 q = ivec2(c + spiral(i, n, a * 1.7) * px); if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, ivec2(uSize)))) continue; float z = texelFetch(tZ, q, 0).r; if (z >= 1.) continue; vec3 v = at(q, z) - P; float d = dot(v, v), f = max(1. - d / (r * r), 0.); s += f * f * max(dot(v, N) - .25, 0.) / (sqrt(d) + .6); } return sat(1. - s * 2.3 / float(n)); }
void main() {
  ivec2 g = ivec2(gl_FragCoord.xy); float z = texelFetch(tZ, g, 0).r, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * float(uFrame % 64), vec2(.06711056, .00583715)))) * 6.2831853;
  vec3 P = at(g, min(z, .99999)), V = normalize(P - uEye); bool solid = z < 1.; float far = solid ? distance(P, uEye) : 1e5; vec2 mv = texelFetch(tMove, g, 0).xy; vec3 F;
  float tw = V.y < -1e-4 ? (uSea - uEye.y) / V.y : 1e9; bool wet = tw > 0. && tw < far;
  if (!solid && !wet) { F = sky(V, 0.); vec3 q = uEye + V * 5000.; mv = moved(uVP * vec4(q, 1), uVPold * vec4(q, 1)); }
  else {
    ivec2 h = g; vec3 Q = P; bool ground = solid; vec3 wn = vec3(0, 1, 0), W = P; float foam = 0.;
    if (wet) {
      W = uEye + V * tw; vec2 wuv = (W.xz - uWave.xy) / uWave.zw; vec2 slope = swell(W.xz, uTime).yz; float close = exp(-tw * .0022);
      if (all(greaterThan(wuv, vec2(0))) && all(lessThan(wuv, vec2(1)))) { vec2 e = 1. / vec2(textureSize(tWaves, 0)); float l = textureLod(tWaves, wuv - vec2(e.x, 0), 0.).x, r = textureLod(tWaves, wuv + vec2(e.x, 0), 0.).x, d = textureLod(tWaves, wuv - vec2(0, e.y), 0.).x, u = textureLod(tWaves, wuv + vec2(0, e.y), 0.).x; slope += vec2(r - l, u - d) / (uWave.zw * e * 2.) * 1.1; foam = textureLod(tWaves, wuv, 0.).z; }
      vec2 fp = W.xz * .55 + uTime * vec2(.35, .22); float e = .35, n0 = fbm(fp, 3); slope += vec2(fbm(fp + vec2(e, 0), 3) - n0, fbm(fp + vec2(0, e), 3) - n0) / e * .075; slope *= mix(.35, .8, close); wn = normalize(vec3(-slope.x, 1, -slope.y));
      vec2 off = (mat3(uView) * vec3(wn.x, 0, wn.z)).xy * 26. / max(30., tw) * sat((far - tw) * .12); ivec2 hh = ivec2(vec2(g) + off * uSize.y * .55); ground = solid;
      if (all(greaterThanEqual(hh, ivec2(0))) && all(lessThan(hh, ivec2(uSize)))) { float z2 = texelFetch(tZ, hh, 0).r; if (z2 < 1.) { vec3 p2 = at(hh, z2); if (p2.y < uSea) { h = hh; Q = p2; ground = true; } } else ground = false; }
    }
    vec3 inside = uDeep;
    if (ground) {
      vec4 mm = texelFetch(tMat, h, 0); vec3 N = normalize(texelFetch(tNor, h, 0).xyz * 2. - 1.); int m = int(mm.x * 255. + .5); vec4 c = texelFetch(tPal, ivec2(m, 0), 0), k = texelFetch(tPal, ivec2(m, 1), 0); vec3 alb = c.rgb * (.9 + .2 * mm.y); float rough = c.w, met = k.x;
      float damp = smoothstep(uSea + 2.6, uSea + .2, Q.y + n21(Q.xz * .7) * 1.4); alb *= mix(1., .55, damp * (1. - met)); rough = mix(rough, .28, damp * .8); if (dot(N, V) > -.02 && !wet) N = normalize(N - V * (dot(N, V) + .05));
      float nl = max(dot(N, uSun), 0.); vec3 su = nl > 0. ? uSunCol * nl * shade(Q, N, a) : vec3(0); if (wet) { float t = uSea - Q.y; vec2 cp = (Q.xz + uSun.xz / max(.2, uSun.y) * t) * .33; float c1 = n21(cp + uTime * .7), c2 = n21(cp * 1.4 - uTime * .55 + 9.), ca = pow(sat(1. - abs(c1 + c2 - 1.) * 2.2), 5.) * 2.4 + .55; su *= ca * exp(-t * vec3(.14, .05, .04)); }
      float ao = wet ? mm.z : open(Q, N, far, a) * mm.z; vec3 aoc = pow(vec3(ao), 1. - alb * .45); vec3 di = su * mix(1., ao, .22) + around(N) * aoc + lamps(Q, N, .15) * mix(ao, 1., .4), sp = vec3(0);
      if (dot(su, vec3(1)) > 0. && !wet) { vec3 H = normalize(uSun - V); float fr = .04 + .96 * pow(1. - sat(dot(H, uSun)), 5.); sp += su * min(ggx(sat(dot(N, H)), max(rough, .2)) * .25, 8.) * mix(vec3(fr), alb, met); }
      vec3 rd = reflect(V, N); if (met > .2 && !wet) { vec3 r = sky(vec3(rd.x, abs(rd.y) + .05, rd.z), 1. + rough * 5.) * (rd.y < 0. ? .3 : 1.) * ao; sp += r * alb * met; di *= 1. - met * .75; } else if (damp > .1 && !wet) sp += sky(rd, 3.) * (.03 + .97 * pow(1. - sat(dot(rd, N)), 5.)) * damp * .5 * ao;
      vec3 glow = c.rgb * k.y * uGlow * (k.z > 0. ? .55 + .9 * n21(vec2(uTime * 7. + mm.y * 31., float(m))) : 1.); F = alb * di + sp + glow; inside = under(F, distance(Q, W));
    }
    if (wet) {
      float deep = ground ? uSea - Q.y : 30., fr = .02 + .98 * pow(1. - sat(dot(-V, wn)), 5.); vec3 rd = reflect(V, wn); rd.y = max(rd.y, .02); rd = normalize(rd); vec3 sp = sky(rd, 1.); vec4 mi = textureLod(tMirror, clamp(uv + wn.xz * vec2(1., .8) * 26. / max(40., tw), vec2(.002), vec2(.998)), 0.); sp = mix(sp, mi.rgb, mi.a);
      vec3 H = normalize(uSun - V); float gl = ggx(sat(dot(wn, H)), .2) * .25 * (.02 + .98 * pow(1. - sat(dot(H, uSun)), 5.)); float sw = shade(W, vec3(0, 1, 0), a); if (gl > .003) sp += sw * uSunCol * min(gl, 1.6) / max(fr, .02) * .45;
      float beach = ground ? smoothstep(1.5, .15, deep + (n21(W.xz * .8 + uTime * .25) - .5) * 1.4 + sin(uTime * 1.1 + W.x * .1 + W.z * .13) * .3) : 0.; float mu = fbm(W.xz * .9 + vec2(uTime * .12, -uTime * .1), 4); float sch = sat(smoothstep(.52, .2, mu) * beach * 1.3 + beach * .25 + sat(foam * 5.) * smoothstep(1. - foam * .72, 1.16 - foam * .55, mu * 1.5));
      vec3 le = sky(vec3(0, 1, 0), 6.) * .55 + uSunCol * uSun.y * sw + lamps(W, vec3(0, 1, 0), .2); vec3 white = vec3(.86, .9, .9) * le; vec3 scatter = lamps(W, wn, .3) * vec3(.02, .07, .07) + uSunCol * sw * uDeep * .06;
      F = mix(mix(inside + scatter, sp, fr), white, sch * .85); mv = moved(uVP * vec4(W, 1), uVPold * vec4(W.x, uSeaOld, W.z, 1)); far = tw;
    }
    float d = 1. - exp(-max(0., far - 120.) * uHazeK); F = mix(F, mix(uHaze, sky(normalize(vec3(V.x, .04, V.z)), 4.), .6), d);
  }
  oCol = vec4(any(isnan(F)) ? vec3(0) : clamp(F, 0., 60.), 1); oMove = vec4(mv, 0, 1);
}`;

// Smoke, dust, fire and flashes: soft round sprites lit by the sun
export const SMOKE_V = HEAD + FRAME + `layout(location = 0) in vec4 aP; layout(location = 1) in vec4 aC; layout(location = 2) in vec4 aX; out vec2 q; flat out vec4 vC, vX; out vec3 vP; out float vD;
const vec2 C[6] = vec2[6](vec2(-1, -1), vec2(1, -1), vec2(1, 1), vec2(-1, -1), vec2(1, 1), vec2(-1, 1));
void main() { q = C[gl_VertexID];
  vec3 r = vec3(uView[0][0], uView[1][0], uView[2][0]), u = vec3(uView[0][1], uView[1][1], uView[2][1]); r = normalize(r); u = normalize(u); vP = aP.xyz + (r * q.x + u * q.y) * aP.w; gl_Position = uVP * vec4(vP, 1); vD = distance(vP, uEye); vC = aC; vX = aX; }`;
export const SMOKE_F = HEAD + FRAME + LIGHTING + `uniform sampler2D tNoise; uniform highp sampler2D tZ; uniform vec2 uOut; in vec2 q; flat in vec4 vC, vX; in vec3 vP; in float vD; out vec4 o;
void main() {      // vC: colour and density, vX: heat, seed, age, kind (0 cloud, 1 flash, 2 plain)
  float d = dot(q, q); if (d > 1.) discard; vec2 s = gl_FragCoord.xy / uOut; float z = textureLod(tZ, s, 0.).r; vec4 f = uInv * vec4(s * 2. - 1., z * 2. - 1., 1); float back = z >= 1. ? 1e5 : distance(f.xyz / f.w, uEye), V = normalize(vP - uEye).y; if (V < 0.) back = min(back, (uSea - uEye.y) / V + 2.); float soft = sat((back - vD) / 3.5); if (soft <= 0.) discard;
  if (vX.w > .5 && vX.w < 1.5) { float k = pow(1. - sqrt(d), 2.2); o = vec4(vC.rgb * k * vC.a, 0); return; }
  if (vX.w > 1.5) { float k = smoothstep(1., .2, d) * vC.a * soft; o = vec4(vC.rgb * (around(vec3(0, 1, 0)) + uSunCol * .35) * k, k); return; }
  float c = cos(vX.y * 6.28 + vX.z * .25), i = sin(vX.y * 6.28 + vX.z * .25); vec2 p = mat2(c, i, -i, c) * q; vec3 n1 = textureLod(tNoise, p * .23 + vX.y, 0.).rgb, n2 = textureLod(tNoise, p * .55 + vX.y * 3.1 + vX.z * .02, 0.).rgb; float no = n1.r * .65 + n2.r * .35;
  float body = sat((1. - d) * 1.35 - (1. - no) * 1.05 + .18); float den = 1. - exp(-body * vC.a * 3.2); den *= soft; if (den < .004) discard;
  vec3 r = normalize(vec3(uView[0][0], uView[1][0], uView[2][0])), u = normalize(vec3(uView[0][1], uView[1][1], uView[2][1])), w = cross(r, u); vec2 g = (n1.gb - .5) * 1.3 + (n2.gb - .5) * .7; vec3 N = normalize(r * (q.x + g.x) + u * (q.y + g.y) + w * sqrt(max(0., 1. - d)) * .9);
  float li = sat(dot(N, uSun) * .55 + .45); vec3 col = vC.rgb * (uSunCol * li * li * .5 + around(N) * .85 + lamps(vP, N, .6)); float ht = vX.x * (no * 1.25 - .1 + (1. - d) * .35); if (ht > .02) { vec3 e = mix(vec3(1., .16, .02), vec3(1., .62, .22), sat(ht * 1.1 - .25)); col = mix(col, e * uGlow * ht * ht * 13., sat(ht * 2.2)); } o = vec4(min(col, 40.) * den, den);
}`;

// Keeps a steady picture out of slightly shifted ones
export const STEADY_F = HEAD + `uniform sampler2D tNow, tMove, tLast; uniform vec2 uSize; uniform float uKeep; in vec2 uv; out vec4 o; vec3 yc(vec3 c) { return vec3(dot(c, vec3(.25, .5, .25)), dot(c, vec3(.5, 0, -.5)), dot(c, vec3(-.25, .5, -.25))); } vec3 cy(vec3 c) { return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); } vec3 sq(vec3 c) { return c / (1. + max(c.r, max(c.g, c.b))); } vec3 un(vec3 c) { return c / max(1e-3, 1. - max(c.r, max(c.g, c.b))); }
vec3 last(vec2 u) { vec2 p = u * uSize, c = floor(p - .5) + .5, f = p - c, w0 = f * (-.5 + f * (1. - .5 * f)), w1 = 1. + f * f * (-2.5 + 1.5 * f), w2 = f * (.5 + f * (2. - 1.5 * f)), w3 = f * f * (-.5 + .5 * f), w = w1 + w2, a = (c - 1.) / uSize, b = (c + w2 / w) / uSize, d = (c + 2.) / uSize; vec4 s = vec4(textureLod(tLast, vec2(b.x, a.y), 0.).rgb, 1) * w.x * w0.y + vec4(textureLod(tLast, vec2(a.x, b.y), 0.).rgb, 1) * w0.x * w.y + vec4(textureLod(tLast, b, 0.).rgb, 1) * w.x * w.y + vec4(textureLod(tLast, vec2(d.x, b.y), 0.).rgb, 1) * w3.x * w.y + vec4(textureLod(tLast, vec2(b.x, d.y), 0.).rgb, 1) * w.x * w3.y; return max(s.rgb / s.a, 0.); }
void main() {
  ivec2 g = ivec2(gl_FragCoord.xy), m = ivec2(uSize) - 1; vec3 c = vec3(0), a = vec3(0), b = vec3(0); vec2 mv = texelFetch(tMove, g, 0).xy; float far = dot(mv, mv);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { ivec2 q = clamp(g + ivec2(x, y), ivec2(0), m); vec3 k = yc(sq(texelFetch(tNow, q, 0).rgb)); if (x == 0 && y == 0) c = k; a += k; b += k * k; vec2 w = texelFetch(tMove, q, 0).xy; if (dot(w, w) > far) { far = dot(w, w); mv = w; } }
  a /= 9.; b = sqrt(max(b / 9. - a * a, 0.)); vec2 u = uv + mv; vec3 h = c; float k = 1.; if (uKeep > 0. && all(greaterThan(u, vec2(0))) && all(lessThan(u, vec2(1)))) { h = yc(sq(last(u))); vec3 d = h - a, e = abs(d / max(b * 1.35, 1e-3)); float f = max(e.x, max(e.y, e.z)); if (f > 1.) h = a + d / f; k = mix(1. - uKeep, .35, sat(length(mv * uSize) * .03)); }
  o = vec4(un(cy(mix(h, c, k))), 1);
}`;
export const COPY_F = HEAD + `uniform sampler2D tA; in vec2 uv; out vec4 o; void main() { o = textureLod(tA, uv, 0.); }`;
export const DOWN_F = HEAD + `uniform sampler2D tA; uniform vec2 uTexel; uniform float uCut; in vec2 uv; out vec4 o; void main() { vec3 c = vec3(0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 q = textureLod(tA, uv + vec2(x, y) * uTexel * .75, 0.).rgb; if (uCut > 0.) { float l = max(q.x, max(q.y, q.z)); q *= max(0., l - uCut) / max(l, 1e-4); q /= 1. + l * .06; } c += q * float((x == 0 ? 2 : 1) * (y == 0 ? 2 : 1)); } o = vec4(c / 16., 1); }`;
export const UP_F = HEAD + `uniform sampler2D tA; uniform vec2 uTexel; in vec2 uv; out vec4 o; void main() { vec3 c = vec3(0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += textureLod(tA, uv + vec2(x, y) * uTexel, 0.).rgb * float((x == 0 ? 2 : 1) * (y == 0 ? 2 : 1)); o = vec4(c / 16., 1); }`;
export const FINAL_F = HEAD + `uniform sampler2D tA, tGlow; uniform vec2 uSize; uniform float uExp, uWhite, uDim; uniform int uFrame; in vec2 uv; out vec4 o;
vec3 film(vec3 x) { x = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * x, 0., 1.); }
void main() {
  vec2 e = 1. / uSize; vec3 c = textureLod(tA, uv, 0.).rgb, w = (textureLod(tA, uv + vec2(e.x, 0), 0.).rgb + textureLod(tA, uv - vec2(e.x, 0), 0.).rgb + textureLod(tA, uv + vec2(0, e.y), 0.).rgb + textureLod(tA, uv - vec2(0, e.y), 0.).rgb) * .25; c = max(c + clamp((c - w) * .45, -.16 * (c + .05), .16 * (c + .05)), 0.); c += textureLod(tGlow, uv, 0.).rgb * .085; c *= uExp;
  vec2 q = (uv - .5) * vec2(1.05, 1); c *= 1. - dot(q, q) * .55; vec3 d = c * 1.25, a = film(d); float m = max(max(d.r, d.g), max(d.b, 1e-4)); c = mix(a, d / m * film(vec3(m)), .42); c = mix(c, c * c * (3. - 2. * c), .18); float l = dot(c, vec3(.3, .6, .1)); c = max(mix(vec3(l), c, 1.08), 0.); c = mix(c, vec3(l) * vec3(.30, .36, .46), uDim); c = mix(c, vec3(1), uWhite);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (h31(ivec3(ivec2(gl_FragCoord.xy), uFrame & 63)) - .5) * .008; o = vec4(c, 1);
}`;

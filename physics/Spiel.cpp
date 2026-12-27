// Was das Spiel (JavaScript) von der Physik braucht. Mehrere Werte kommen über den Ablageplatz Aus zurück.
#include "Koerper.hpp"

extern float Schwere; extern uint32_t NetzEnde; extern std::vector<std::pair<uint32_t, uint32_t>> VoxNeu, NetzNeu;
static float Aus[96 * 1024]; static uint32_t Liste[65536];
static void leg(int i, f3 a) { Aus[i] = a.x; Aus[i + 1] = a.y; Aus[i + 2] = a.z; }
static bool gut(int i) { return i >= 0 && i < (int)K.size() && K[i].da; }
#define JS __attribute__((visibility("default"), used)) extern "C"

JS void leeren() { k_leeren(); for (int i = 0; i < 4; i++) k_netze(); }
JS void start() { static bool an = false; if (!an) k_start(8u << 20, 420000); an = true; leeren(); }
JS float *aus() { return Aus; }
JS uint32_t *liste() { return Liste; }
JS uint8_t *vox() { return Vox; }
JS KFlaeche *netz() { return k_netzspeicher(); }
JS void zufall(uint32_t s) { k_zufall(s); }
JS void wasserstand(float h) { k_wasser(h); }
JS void schwere(float g) { Schwere = g; }
JS void stellen(float haerte, float wucht, float loch) { Haerte = haerte; Wucht = wucht; Loch = loch; }

// MARK: Bauen
JS int burg(int form, int farbe, uint32_t saat, float x, float y, float z, float dreh) { return k_burg(form, farbe, saat, F(x, y, z), dreh); }
JS int koenig(int farbe, float x, float y, float z, float dreh) { int i = k_koenig(farbe, F(x, y, z), dreh); if (i >= 0) K[i].gehalten = true; return i; }
JS int boot(int farbe, float x, float y, float z) { return k_boot(farbe, F(x, y, z)); }
JS int rohr(int farbe, float x, float y, float z) { return k_rohr(farbe, F(x, y, z)); }
JS int ballon(int farbe, float x, float y, float z) { return k_ballon(farbe, F(x, y, z)); }
JS void weg(int i) { k_weg(i); }
JS void heben(int i, float dy) { k_heben(i, dy); }
/// Vom Spiel geführte Körper: Ort, Drehung um die Hochachse, Neigung
JS void fuehre(int i, float x, float y, float z, float dreh, float neig, float roll) {
    if (!gut(i)) return; Koerper &k = K[i]; k.gehalten = true; k.schlaf = false; k.x = F(x, y, z); k.v = k.w = F(0, 0, 0); k.blick = dreh; k.q = simd_mul(simd_quaternion(dreh, F(0, 1, 0)), simd_mul(simd_quaternion(neig, F(1, 0, 0)), simd_quaternion(roll, F(0, 0, 1)))); grenzen(k);
}
/// Wie fuehre, aber der Punkt p des Körpers kommt genau an den Ort
JS void stelle(int i, float x, float y, float z, float dreh, float neig, float roll, float px, float py, float pz) { if (!gut(i)) return; fuehre(i, x, y, z, dreh, neig, roll); Koerper &k = K[i]; k.x += simd_act(k.q, k.com - F(px, py, pz)); grenzen(k); }
/// Feste Körper verschieben (nur in der Lobby, ohne Geröll)
JS void schieben(int i, float dx, float dy, float dz) { if (!gut(i)) return; K[i].x += F(dx, dy, dz); grenzen(K[i]); }
JS int treffer(int i) { return k_treffer_von(i); }
JS void lass(int i, float vx, float vy, float vz) { if (!gut(i)) return; Koerper &k = K[i]; k.gehalten = false; k.v = F(vx, vy, vz); k.w = F(0, 0, 0); k.nass = 0; k.platsch = false; k.schlaf = false; }
JS void blick(int i, float w) { k_blick(i, w); }
JS void stoss(int i, float x, float y, float z) { k_stoss(i, F(x, y, z)); }

// MARK: Verstecke
JS int plaetze(int b) { return gut(b) ? (int)K[b].plaetze.size() : 0; }
/// Steht der Platz noch? Ort (Füße) kommt in Aus.
JS int platz(int b, int n) {
    if (!gut(b) || n < 0 || n >= (int)K[b].plaetze.size()) return 0; Koerper &k = K[b]; f3 p = k.plaetze[(size_t)n]; leg(0, welt(k, p)); int da = 0, alle = 0;
    for (int z = -4; z <= 4; z++) for (int x = -4; x <= 4; x++) { if (x * x + z * z > 17) continue; alle++; for (int y = 1; y <= 3; y++) if (drin(k, (int)p.x + x, (int)p.y - y, (int)p.z + z) && Vox[idx(k, (int)p.x + x, (int)p.y - y, (int)p.z + z)]) { da++; break; } }
    return da * 100 >= alle * 55 && Aus[1] > Wasser + 1.5f;
}
/// Letzte Zuflucht: die ebenste trockene Stelle der Ruine
JS int ruine(int b) {
    if (!gut(b)) return 0; Koerper &k = K[b]; float best = -1e9f; f3 ort = k.plaetze[2];
    auto hoch = [&](int x, int z) { for (int y = k.g.y - 1; y > 0; y--) if (Vox[idx(k, x, y, z)]) return y + 1; return 0; };
    for (int z = 14; z <= 60; z += 2) for (int x = 14; x <= 58; x += 2) { float d = hypotf(x - 36.f, z - 40.f); if (d > 21) continue; int lo = 999, hi = 0; for (int c = -4; c <= 4; c += 2) for (int a = -4; a <= 4; a += 2) { int h = hoch(x + a, z + c); lo = std::min(lo, h); hi = std::max(hi, h); } float y = k.x.y + hi - k.com.y; if (y < Wasser + 1.5f) continue; float w = -(hi - lo) * 3.f - d * .25f - fabsf(hi - 24.f) * .6f; if (w > best) { best = w; ort = F(x + .5f, (float)hi, z + .5f); } }
    leg(0, welt(k, ort)); return best > -1e8f;
}
/// Loses Geröll um einen Punkt wegräumen
JS int raeumen(float x, float y, float z, float r) {
    int n = 0; f3 o = F(x, y, z); for (auto &k : K) if (k.da && k.art == ART_BROCKEN && !k.fest && !k.wegdamit && simd_distance(simd_clamp(o, k.lo, k.hi), o) < r) { for (uint32_t q : k.rand) if (zahl(Saat) < .35f) teilchen(welt(k, F((q & 1023) + .5f, (q >> 10 & 1023) + .5f, (q >> 20) + .5f)), F(zahl(Saat) - .5f, .5f + zahl(Saat), zahl(Saat) - .5f) * 14, .5f, .5f + .5f * zahl(Saat), Vox[idx(k, (int)(q & 1023), (int)(q >> 10 & 1023), (int)(q >> 20))]); k.wegdamit = true; n++; } return n;
}
/// Schichten y0 bis y1 der Burg in den Neuzustand bringen, gibt die Zahl der neuen Klötze zurück
JS int aufbauen(int b, int y0, int y1) {
    if (!gut(b)) return 0; Koerper &k = K[b]; if (k.urform.empty()) return 0; k.burg->pause = y1 < k.g.y; int n = 0; y0 = std::max(0, y0); y1 = std::min(k.g.y, y1); i3 lo = {999, y0, 999}, hi = {-1, y1, -1};
    for (int z = 0; z < k.g.z; z++) for (int y = y0; y < y1; y++) for (int x = 0; x < k.g.x; x++) { uint32_t o = (uint32_t)(x + k.g.x * (y + k.g.y * z)); uint8_t m = k.urform[o]; uint8_t &w = Vox[k.ab + o]; if (!m || (w && w >> 3 != M_KOHLE && w >> 3 != M_GLUT)) continue; w = m; n++; lo.x = std::min(lo.x, x); lo.z = std::min(lo.z, z); hi.x = std::max(hi.x, x + 1); hi.z = std::max(hi.z, z + 1); if (zahl(Saat) < .05f) teilchen(welt(k, F(x + .5f, y + .5f, z + .5f)), F(zahl(Saat) - .5f, zahl(Saat), zahl(Saat) - .5f) * 10, .3f, .4f + .4f * zahl(Saat), m); }
    if (n) geaendert(b, lo, hi); if (y1 >= k.g.y) { k.glut.clear(); k.burg->pause = false; k.burg->dreckig = true; k.burg->geprueft = false; k.burg->schub.clear(); } return n;
}
/// Wie viel von der Burg steht noch, 0 bis 1
JS float ganz(int b) { if (!gut(b)) return 0; Koerper &k = K[b]; int a = 0, n = 0; for (size_t i = 0; i < k.urform.size(); i += 3) { uint8_t m = k.urform[i]; if (!m || stoffe[m >> 3].anker) continue; a++; n += Vox[k.ab + i] != 0; } return a ? (float)n / a : 0; }
JS void beben(int b, float kraft) { if (!gut(b)) return; Koerper &k = K[b]; for (int i = 0; i < 10; i++) { f3 l = F(16 + 40 * zahl(Saat), 28 + 34 * zahl(Saat), 16 + 40 * zahl(Saat)); float w = zahl(Saat) * 6.28f; ruck(b, l, F(cosf(w), .2f, sinf(w)) * kraft, .25f); } }

// MARK: Schießen
/// Trifft der Strahl etwas? Ort und Richtung der Fläche in Aus, Rückgabe: Körper oder -1, -2 für Wasser
JS int strahl(float ox, float oy, float oz, float dx, float dy, float dz, float weit) {
    f3 o = F(ox, oy, oz), d = simd_normalize(F(dx, dy, dz)); float best = weit; int wer = -1; f3 n = F(0, 1, 0);
    if (d.y < -1e-4f) { float t = (Wasser - o.y) / d.y; if (t > 0 && t < best) { best = t; wer = -2; } }
    for (auto &k : K) { if (!k.da || k.art == ART_KUGEL || k.art == ART_BOOT) continue; f3 a = (k.lo - o) / d, b = (k.hi - o) / d; float t0 = std::max(0.f, std::max(fminf(a.x, b.x), std::max(fminf(a.y, b.y), fminf(a.z, b.z)))), t1 = fminf(best, fminf(fmaxf(a.x, b.x), fminf(fmaxf(a.y, b.y), fmaxf(a.z, b.z)))); if (!(t1 > t0)) continue;
        f3 p = lokal(k, o + d * (t0 + 1e-3f)), r = simd_act(simd_conjugate(k.q), d); int c[3] = {(int)floorf(p.x), (int)floorf(p.y), (int)floorf(p.z)}, st[3], achse = -1; float tm[3], td[3]; for (int e = 0; e < 3; e++) { st[e] = r[e] > 0 ? 1 : -1; td[e] = fabsf(r[e]) > 1e-6f ? 1 / fabsf(r[e]) : 1e9f; tm[e] = fabsf(r[e]) > 1e-6f ? ((r[e] > 0 ? c[e] + 1 - p[e] : p[e] - c[e]) * td[e]) : 1e9f; } float t = t0;
        while (t < t1) { if (drin(k, c[0], c[1], c[2]) && Vox[idx(k, c[0], c[1], c[2])]) { best = t; wer = k.nr; f3 q = F(0, 0, 0); if (achse >= 0) q[achse] = (float)-st[achse]; n = simd_act(k.q, q); break; } achse = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2); t = t0 + tm[achse]; tm[achse] += td[achse]; c[achse] += st[achse]; } }
    leg(0, o + d * best); leg(3, n); Aus[6] = best; Aus[7] = wer >= 0 ? (float)K[wer].art : -1; Aus[8] = wer >= 0 ? (float)K[wer].wem : -1; return wer;
}
struct Bahn { f3 v, a; float T; };
/// Bahn mit gleichmäßiger Beschleunigung, die genau im Ziel aus Richtung d mit Tempo s ankommt
static Bahn bahnen(f3 von, f3 ziel, f3 d, float s) { f3 w = ziel - von; float lang = hypotf(w.x, w.z), q = hypotf(d.x, d.z), T = klemm(lang / (s * std::max(q, .35f)), 2.2f, 3.6f); Bahn b; b.T = T; b.a = (d * (s * T) - w) * (2 / (T * T)); b.v = d * s - b.a * T; return b; }
static bool bahnfrei(const Bahn &b, f3 von, float r) {
    float ts = .55f / 80; for (float t = b.T - .7f; t < b.T - .045f; t += ts) { f3 p = von + b.v * t + b.a * (.5f * t * t); for (auto &k : K) { if (!k.da || !k.fest || p.x < k.lo.x || p.x > k.hi.x || p.y < k.lo.y || p.y > k.hi.y || p.z < k.lo.z || p.z > k.hi.z) continue; float s; f3 n; if (tast(k, lokal(k, p), s, n) && s < r * .5f) return false; } } return true;
}
/// Kugel, die genau im Ziel einschlägt. vor = so viele Sekunden vor dem Einschlag taucht sie auf, 0 = Abschuss zeigen. Richtung k ist der Blick der Kamera, von dort ist der Weg immer frei.
JS int schuss(int art, int wem, float ax, float ay, float az, float zx, float zy, float zz, float kx, float ky, float kz, float vor) {
    f3 von = F(ax, ay, az), ziel = F(zx, zy, zz), kam = simd_normalize(F(kx, ky, kz)), h = F(zx - ax, 0, zz - az); float l = simd_length(h); h = l > 1 ? h / l : F(0, 0, -1); const float s = 82, r = art == KUGEL_RIESE ? 4.6f : art == KUGEL_METEOR ? 4.1f : 2.9f; Bahn b{}; bool da = false; int wie = 0;
    for (float g : {55.f, 63.f, 47.f, 71.f, 78.f}) { float w = g * (float)M_PI / 180; b = bahnen(von, ziel, h * cosf(w) - F(0, sinf(w), 0), s); if ((da = bahnfrei(b, von, r))) break; wie++; }
    f3 nat = h * .5f - F(0, .87f, 0); if (!da) for (float m : {.35f, .6f, .8f, 1.f}) { b = bahnen(von, ziel, simd_normalize(nat * (1 - m) + kam * m), s); if ((da = bahnfrei(b, von, r))) break; wie++; }
    int i = k_kugel(art, wem, von, b.v); if (i < 0) return -1; Koerper &k = K[i]; k.geplant = true; k.p0 = von; k.v0 = b.v; k.ba = b.a; k.dauer = vor > 0 ? b.T : -1; k.flug = vor > 0 ? std::max(0.f, b.T - vor) : 0; k.x = k.x0 = von + b.v * k.flug + b.a * (.5f * k.flug * k.flug); k.v = b.v + b.a * k.flug; grenzen(k); Aus[0] = b.T; Aus[1] = (float)wie; Aus[2] = da; leg(3, simd_normalize(b.v)); return i;
}
/// Kugel, die frei fällt (Meteore, Bomben vom Himmel)
JS int kugel(int art, int wem, float x, float y, float z, float vx, float vy, float vz) { return k_kugel(art, wem, F(x, y, z), F(vx, vy, vz)); }
JS void explosion(float x, float y, float z, float r, float kraft, int wem) { k_explosion(F(x, y, z), r, kraft, wem); }
JS void spritz(float x, float y, float z, float r, float kraft, int n) { k_spritz(F(x, y, z), r, kraft, n); }
JS void konfetti(float x, float y, float z, int farbe, int n) { k_konfetti(F(x, y, z), farbe, n); }
JS void rauch(float x, float y, float z, float vx, float vy, float vz, float r, float staub, float rauch, float hitze) { quelle(F(x, y, z), F(vx, vy, vz), r, staub, rauch, hitze); }

// MARK: Ablauf und Abholen
JS void schritt(float dt) { k_schritt(dt); }
JS int stand(int i) { KStand s = k_stand(i); leg(0, s.p); leg(3, s.v); leg(6, s.oben); Aus[9] = s.nass; Aus[10] = s.ruhe; return s.da; }
/// Bewegt sich um diesen Ort noch etwas Größeres?
JS int unruhe(float x, float z, float r) { int n = 0; for (auto &k : K) if (k.da && !k.fest && !k.gehalten && !k.schlaf && k.art != ART_BALLON && hypotf(k.x.x - x, k.x.z - z) < r && k.n > 20 && simd_length_squared(k.v) > 12 && k.nass < .1f) n++; return n; }
JS int koerper() {
    int m = 0; for (int i = 0; i < (int)K.size() && i < 1500; i++) { Koerper &k = K[i]; if (!k.da) continue; m = i + 1; float *a = Aus + i * 32; auto mat = [&](float *z, f3 x, qu q) { m3 R = simd_matrix3x3(q); f3 t = x - simd_mul(R, k.com); for (int e = 0; e < 3; e++) { z[e * 4] = R.columns[0][e]; z[e * 4 + 1] = R.columns[1][e]; z[e * 4 + 2] = R.columns[2][e]; z[e * 4 + 3] = t[e]; } };
        mat(a, k.x, k.q); mat(a + 12, k.x0, k.q0); a[24] = (float)k.ab; a[25] = (float)k.g.x; a[26] = (float)k.g.y; a[27] = (float)k.g.z; a[28] = (float)k.art; a[29] = (float)k.wem; a[30] = k.radius; a[31] = k.fest; k.x0 = k.x; k.q0 = k.q; } return m;
}
JS void netze() { k_netze(); }
JS uint32_t netzende() { return NetzEnde; }
static int bereiche(std::vector<std::pair<uint32_t, uint32_t>> &v) { std::sort(v.begin(), v.end()); int n = 0; for (auto &p : v) { if (n && p.first <= Liste[n * 2 - 2] + Liste[n * 2 - 1] + 512) { Liste[n * 2 - 1] = std::max(Liste[n * 2 - 1], p.first + p.second - Liste[n * 2 - 2]); continue; } if (n >= 32000) break; Liste[n * 2] = p.first; Liste[n * 2 + 1] = p.second; n++; } v.clear(); return n; }
JS int voxneu() { for (auto &k : K) if (k.da && !k.glut.empty()) schmutz(k.ab, k.platz); return bereiche(VoxNeu); }
JS int netzneu() { return bereiche(NetzNeu); }
JS int teile() { int n = std::min((int)Teile.size(), 7000); for (int i = 0; i < n; i++) { float *a = Aus + i * 10; KTeilchen &t = Teile[(size_t)i]; a[0] = t.p.x; a[1] = t.p.y; a[2] = t.p.z; a[3] = t.r; a[4] = t.v.x; a[5] = t.v.y; a[6] = t.v.z; a[7] = t.t; memcpy(a + 8, &t.mat, 4); memcpy(a + 9, &t.dreh, 4); } return n; }
JS int ereignisse() { static KEreignis e[512]; int n = k_ereignisse(e, 512); for (int i = 0; i < n; i++) { float *a = Aus + i * 8; a[0] = (float)e[i].art; leg(i * 8 + 1, e[i].p); a[4] = e[i].s; a[5] = (float)e[i].wem; a[6] = (float)e[i].mat; } return n; }
JS int quellen() { static KQuelle q[160]; int n = k_quellen(q, 160); for (int i = 0; i < n; i++) { float *a = Aus + i * 10; leg(i * 10, q[i].p); leg(i * 10 + 3, q[i].v); a[6] = q[i].r; a[7] = q[i].staub; a[8] = q[i].rauch; a[9] = q[i].hitze; } return n; }
JS int wellen() { static KWelle w[64]; int n = k_wellen(w, 64); memcpy(Aus, w, (size_t)n * sizeof(KWelle)); return n; }
JS int feuer() { static simd_float4 f[32]; int n = k_feuer(f, 24); for (int i = 0; i < n; i++) { leg(i * 4, f[i].xyz); Aus[i * 4 + 3] = f[i].w; } return n; }
JS int lampen() { static simd_float4 f[64]; int n = k_lampen(f, 64); for (int i = 0; i < n; i++) { leg(i * 4, f[i].xyz); Aus[i * 4 + 3] = f[i].w; } return n; }
JS int zahlen(int w) { return k_zahl(w); }
JS float dauer(int w) { return k_dauer(w); }

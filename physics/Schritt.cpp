// Ein Zeitschritt: Kugeln, Feuer, Wasser, Tragwerk, Berührungen, Teilchen.
#include "Koerper.hpp"

int beruehrungen(); static float dauer[8]; static float feuertakt = 0; static float Dehn = 1;

void stosse(Koerper &k, f3 p, f3 j) { k.v += j * k.im; k.w += simd_mul(k.Iw, simd_cross(p - k.x, j)); k.schlaf = false; k.ruhe = 0; }

// MARK: Explosion
extern "C" void k_explosion(f3 ort, float R, float kraft, int wem) {
    ereignis(E_EXPLOSION, ort, R, -1, wem); for (int i = 0; i < 5; i++) quelle(ort + F(zahl(Saat) - .5f, zahl(Saat) * .7f, zahl(Saat) - .5f) * R * .8f, F(zahl(Saat) - .5f, .8f, zahl(Saat) - .5f) * 26, R * .55f, .5f, 1.2f, 3.2f); if (ort.y < Wasser + R * .8f) welle(ort, R * .9f, 5);
    for (int i = 0; i < 90; i++) { f3 d = simd_normalize(F(zahl(Saat) - .5f, zahl(Saat) - .3f, zahl(Saat) - .5f)); teilchen(ort + d * 2, d * (20 + 50 * zahl(Saat)), .18f + .25f * zahl(Saat), .5f + 1.2f * zahl(Saat), M_FUNKE * 8 + (int)(zahl(Saat) * 7)); }
    size_t n = K.size(); for (size_t i = 0; i < n; i++) { if (!K[i].da || K[i].wegdamit || K[i].gehalten) continue; Koerper *k = &K[i]; if (ort.x < k->lo.x - R || ort.x > k->hi.x + R || ort.y < k->lo.y - R || ort.y > k->hi.y + R || ort.z < k->lo.z - R || ort.z > k->hi.z + R) continue;
        if (k->fest) { float a = 0; f3 l = lokal(*k, ort); int w = krater((int)i, l, R * .62f, R, F(0, 0, 0), a, wem); if (w) for (int e = 0; e < 6; e++) { f3 d = F(e == 0, e == 2, e == 4) - F(e == 1, e == 3, e == 5); ruck((int)i, l + d * R, simd_act(k->q, d) * kraft * 2600, .12f); } continue; }
        f3 d = k->x - ort; float a = simd_length(d); if (k->art == ART_BROCKEN && k->n > 60 && a < R + k->radius) { f3 l = lokal(*k, ort); float s; f3 nn; if (tast(*k, l, s, nn) ? s < R * .5f : a < R) { float ar = 0; krater((int)i, l, R * .5f, R * .85f, F(0, 0, 0), ar, wem); k = &K[i]; masse(*k); if (k->n < 5) { k->wegdamit = true; continue; } bruch((int)i, l, kraft * 3000, F(0, 1, 0)); if (K[i].wegdamit) continue; k = &K[i]; } }
        float rr = R * 2.1f; if (a > rr) continue; float f = 1 - a / rr; f3 v = (d / (a + .3f) + F(0, .45f, 0)) * kraft * f * f * (k->art == ART_KOENIG ? .8f : 1.15f) / (1 + k->m * 4e-4f); k->v += v; k->w += F(zahl(Saat) - .5f, zahl(Saat) - .5f, zahl(Saat) - .5f) * kraft * .15f * f; k->schlaf = false; k->ruhe = 0; k->treffer = wem; if (k->art == ART_BALLON) { k->wegdamit = true; ereignis(E_BALLON, k->x, 1, (int)i, wem); } }
    for (size_t i = n; i < K.size(); i++) if (K[i].da) { f3 d = K[i].x - ort; float a = simd_length(d) + .3f; K[i].v += (d / a + F(0, .4f, 0)) * kraft * .5f * std::max(0.f, 1 - a / (R * 2)); }
}

// MARK: Feuer
static void zuende(int i, f3 l, float r) { Koerper &k = K[i]; int R = (int)r + 1; for (int z = (int)l.z - R; z <= l.z + R; z++) for (int y = (int)l.y - R; y <= l.y + R; y++) for (int x = (int)l.x - R; x <= l.x + R; x++) if (drin(k, x, y, z) && simd_distance(F(x + .5f, y + .5f, z + .5f), l) < r) { uint8_t &m = Vox[idx(k, x, y, z)]; if (m && stoffe[m >> 3].brennt && (m >> 3) != M_GLUT && zahl(Saat) < .6f && k.glut.size() < 1500) { m = (uint8_t)(M_GLUT * 8 + (int)(zahl(Saat) * 8)); k.glut.push_back({(uint32_t)(x + k.g.x * (y + k.g.y * z)), 1.5f + 3 * zahl(Saat)}); } } }
static void feuer(float dt) {
    feuertakt += dt; bool jetztBauen = feuertakt > .22f; if (jetztBauen) feuertakt = 0; static std::vector<std::vector<uint32_t>> aus(1500);
    for (int i = 0; i < (int)K.size(); i++) { Koerper &k = K[i]; if (!k.da || k.glut.empty() || k.wegdamit) continue; auto &tot = aus[(size_t)i]; std::vector<std::pair<uint32_t, float>> neuG; size_t w = 0; int sy = k.g.x, sz = k.g.x * k.g.y;
        for (size_t j = 0; j < k.glut.size(); j++) { auto g = k.glut[j]; uint8_t &m = Vox[k.ab + g.first]; if ((m >> 3) != M_GLUT) continue; int x = (int)g.first % sy, y = (int)g.first / sy % k.g.y, z = (int)g.first / sz; g.second -= dt; f3 p = F(0, 0, 0); bool sicht = zahl(Saat) < .02f || (j % 24 == 0); if (sicht) { p = welt(k, F(x + .5f, y + .5f, z + .5f)); if (p.y < Wasser) { m = (uint8_t)(M_KOHLE * 8 + (m & 7)); continue; } }
            if (zahl(Saat) < dt * 1.5f) { int a = (int)(zahl(Saat) * 3) - 1, b = (int)(zahl(Saat) * 4) - 1, c = (int)(zahl(Saat) * 3) - 1; if (drin(k, x + a, y + b, z + c)) { uint8_t &q = Vox[idx(k, x + a, y + b, z + c)]; int kl = q >> 3; if (q && stoffe[kl].brennt && kl != M_GLUT && k.glut.size() + neuG.size() < 1500) { q = (uint8_t)(M_GLUT * 8 + (int)(zahl(Saat) * 8)); neuG.push_back({idx(k, x + a, y + b, z + c) - k.ab, 1.4f + 3.2f * zahl(Saat)}); } } }
            if (g.second < 0) { if (zahl(Saat) < .62f) tot.push_back(g.first); else m = (uint8_t)(M_KOHLE * 8 + (m & 7)); continue; }
            if (zahl(Saat) < dt * .35f) teilchen(welt(k, F(x + .5f, y + 1.f, z + .5f)), F(zahl(Saat) - .5f, .8f + zahl(Saat), zahl(Saat) - .5f) * 7, .12f, .6f + zahl(Saat), M_FUNKE * 8 + 3);
            k.glut[w++] = g; }
        k.glut.resize(w); k.glut.insert(k.glut.end(), neuG.begin(), neuG.end());
        int q = std::min<int>(k.fest ? 7 : 2, (int)k.glut.size() / 5 + 1); for (int e = 0; e < q && !k.glut.empty(); e++) { uint32_t g = k.glut[(size_t)(zahl(Saat) * (k.glut.size() - 1))].first; float st = std::min(1.f, .25f + k.glut.size() / 160.f); quelle(welt(k, F((int)g % sy + .5f, (int)g / sy % k.g.y + 1.5f, (int)g / sz + .5f)), F(0, 9, 0), 1.6f + st * 1.2f, 0, .05f * st, .5f * st); }
        if (jetztBauen && !tot.empty()) { i3 lo = {999, 999, 999}, hi = {-1, -1, -1}; for (uint32_t g : tot) { uint8_t &m = Vox[k.ab + g]; m = 0; int x = (int)g % sy, y = (int)g / sy % k.g.y, z = (int)g / sz; lo = {std::min(lo.x, x), std::min(lo.y, y), std::min(lo.z, z)}; hi = {std::max(hi.x, x + 1), std::max(hi.y, y + 1), std::max(hi.z, z + 1)}; } tot.clear(); geaendert(i, lo, hi); if (!k.fest) { k.schlaf = false; k.ruhe = 0; if (k.n < 6) k.wegdamit = true; else if (zahl(Saat) < .25f) bruch(i, F(lo), 50, F(0, 0, 0)); } else { f3 a = welt(k, F(lo)), b = welt(k, F(hi)); wecke(simd_min(a, b) - 3, simd_max(a, b) + 3); } }
        else if (!jetztBauen && k.glut.empty() && tot.empty()) tot.clear(); }
}

// MARK: Kugeln
/// Berührt eine Kugel den Körper? Das Abstandsfeld reicht nur zwei Klötze weit, große Kugeln tasten deshalb auch mit ihrer Hülle.
static bool trifft(const Koerper &b, f3 l, float r) {
    float d; f3 n; if (tast(b, l, d, n) && d < std::min(r - .4f, 2.2f)) return true; if (r < 2.7f) return false;
    for (int e = 0; e < 14; e++) { f3 o = e < 6 ? F(e == 0, e == 2, e == 4) - F(e == 1, e == 3, e == 5) : F(e & 1 ? .577f : -.577f, e & 2 ? .577f : -.577f, (e - 6) & 4 ? .577f : -.577f); if (tast(b, l + o * (r - 1.8f), d, n) && d < 1.4f) return true; } return false;
}
static void kugeln(float dt) {
    size_t n = K.size(); for (size_t i = 0; i < n; i++) { if (!K[i].da || K[i].art != ART_KUGEL || !K[i].scharf || K[i].wegdamit) continue; if (K[i].geplant && (K[i].dauer < 0 || K[i].flug < K[i].dauer - .7f)) { if (K[i].sorte == KUGEL_FEUER || K[i].sorte == KUGEL_METEOR) quelle(K[i].x, K[i].v * .1f, 3, .05f, .15f, 1.6f); else quelle(K[i].x, K[i].v * .06f, 1.7f, .035f, 0, 0); if (K[i].dauer < 0) { if (K[i].alter > 1.7f) K[i].wegdamit = true; } continue; } float r = K[i].radius; int art = K[i].sorte, wem = K[i].wem; K[i].v.y -= 0; float v0 = simd_length(K[i].v);
        if (art == KUGEL_FEUER) quelle(K[i].x, K[i].v * .15f, 2, 0, .05f, 1.2f); else if (art == KUGEL_METEOR) { quelle(K[i].x, K[i].v * .1f, 4, .1f, .3f, 2.4f); quelle(K[i].x - K[i].v * .02f, K[i].v * .1f, 3.4f, 0, .3f, 1.4f); } else if (v0 > 20) quelle(K[i].x, K[i].v * .06f, 1.7f, .035f, 0, 0);
        if (art == KUGEL_METEOR || art == KUGEL_FEUER) for (int e = 0; e < 2; e++) teilchen(K[i].x + F(zahl(Saat) - .5f, zahl(Saat) - .5f, zahl(Saat) - .5f) * r, K[i].v * .2f, .14f, .4f + .4f * zahl(Saat), M_FUNKE * 8 + 2);
        if (v0 < 13 && K[i].alter > .4f && art != KUGEL_BOMBE) { K[i].scharf = false; continue; } if (K[i].x.y < Wasser - r) { K[i].scharf = false; continue; }
        int st = std::max(1, (int)ceilf(v0 * dt)); bool ende = false; f3 weg = K[i].v * dt; for (int s = 1; s <= st && !ende; s++) { f3 p = K[i].x + weg * ((float)s / st);
            for (size_t j = 0; j < n && !ende; j++) { Koerper &b = K[j]; if (!b.da || b.wegdamit || j == i || b.art == ART_KUGEL || b.art == ART_BOOT) continue; if (p.x < b.lo.x - r || p.x > b.hi.x + r || p.y < b.lo.y - r || p.y > b.hi.y + r || p.z < b.lo.z - r || p.z > b.hi.z + r) continue;
                if (b.art == ART_BALLON) { if (simd_distance(p, b.x) < 11 + r) { b.wegdamit = true; ereignis(E_BALLON, b.x, 1, (int)j, wem); for (int e = 0; e < 160; e++) { uint32_t q = b.rand[(size_t)(zahl(Saat) * (b.rand.size() - 1))]; f3 l = F((q & 1023) + .5f, (q >> 10 & 1023) + .5f, (q >> 20) + .5f); teilchen(welt(b, l), (l - b.com) * 2 + K[i].v * .15f, .5f, 2.5f, Vox[idx(b, (int)(q & 1023), (int)(q >> 10 & 1023), (int)(q >> 20))]); } } continue; }
                if ((b.art == ART_KOENIG || b.fest) && b.wem == wem && K[i].alter < .55f) continue;      // die eigene Burg ist beim Abschuss nicht im Weg
                f3 l = lokal(b, p); if (!trifft(b, l, r)) continue; f3 rel = K[i].v - tempo(b, p); float v = simd_length(rel); b.treffer = wem;
                if (art == KUGEL_BOMBE) { K[i].wegdamit = true; k_explosion(p, 11, 62, wem); ende = true; break; }
                if (art == KUGEL_METEOR) { K[i].wegdamit = true; k_explosion(p, 11.5f, 74, wem); for (size_t e = 0; e < K.size(); e++) if (K[e].da && !K[e].wegdamit && K[e].holz > 0 && simd_distance(simd_clamp(p, K[e].lo, K[e].hi), p) < 8) zuende((int)e, lokal(K[e], p), 13); ende = true; break; }
                if (art == KUGEL_FEUER) { K[i].wegdamit = true; ereignis(E_FEUER, p, 1, (int)j, wem); for (int e = 0; e < 4; e++) quelle(p, F(zahl(Saat) - .5f, .7f, zahl(Saat) - .5f) * 14, 4, 0, .5f, 2.6f); float a = 0; krater((int)j, l, 3, 5, rel, a, wem); if (b.fest) ruck((int)j, l, rel * 900, .1f); for (size_t e = 0; e < K.size(); e++) if (K[e].da && !K[e].wegdamit && simd_distance(simd_clamp(p, K[e].lo, K[e].hi), p) < 7) zuende((int)e, lokal(K[e], p), 8.5f); for (int e = 0; e < 60; e++) teilchen(p, F(zahl(Saat) - .5f, zahl(Saat) * .8f, zahl(Saat) - .5f) * 40, .2f, .5f + zahl(Saat), M_FUNKE * 8 + 2); ende = true; break; }
                if (b.art == ART_KOENIG) { f3 J = rel * (b.m * K[i].m / (b.m + K[i].m)) * 1.25f; stosse(b, p, J * .85f); b.v.y += 7; if (art == KUGEL_NORMAL) { float q = simd_length(F(b.v.x, 0, b.v.z)); if (q > 15) { b.v.x *= 15 / q; b.v.z *= 15 / q; } }   /* ein normaler Treffer wirft ihn um, aber nicht gleich ins Meer */
                     K[i].v -= J * K[i].im; K[i].geplant = false; K[i].scharf = false; ereignis(E_KOENIG, p, 1e5f, (int)j, b.wem); break; }
                if (v < 15) { K[i].scharf = false; K[i].geplant = false; break; } float e0 = .5f * K[i].m * v * v, ar = 0; f3 vor = K[i].v; int weg2 = krater((int)j, l, (r * .9f + v * .008f) * Loch, (r + 1.2f + v * .03f) * Loch, rel, ar, wem); if (!weg2) { K[i].geplant = false; if (b.fest) { ereignis(E_TREFFER, p, v * r, (int)j, wem, M_FELS * 8); quelle(p, F(0, 5, 0), 3, .5f, 0, 0); K[i].scharf = false; } continue; }
                K[i].geplant = false; float bleibt = sqrtf(std::max(.06f, 1 - ar * 4.2f / e0)); K[i].v = tempo(b, p) + rel * bleibt; f3 dp = (vor - K[i].v) * K[i].m; ereignis(E_TREFFER, p, v * r, (int)j, wem, M_STEIN * 8); quelle(p, rel * .12f, r + 1.5f, .75f, 0, 0); weg = K[i].v * dt;
                if (b.fest) ruck((int)j, l, dp * Wucht, .12f); else { stosse(b, p, dp); if (b.n < 5) b.wegdamit = true; else bruch((int)j, l, e0 * .25f, rel); } } }
    }
}

static void wasser(float dt) {
    for (auto &k : K) { if (!k.da || k.fest || k.gehalten || k.art == ART_BALLON || (k.schlaf && k.lo.y > Wasser)) continue; if (k.lo.y > Wasser) { k.nass = 0; continue; } if (k.schlaf) { k.schlaf = false; k.ruhe = 0; }
        f3 g = (F(k.g) - 2) * .25f, h = F(k.g) * .5f; float V = k.n / 8.f, s = 0; f3 vz = F(0, 0, 0), wz = F(0, 0, 0); float ho = std::max(.6f, std::min(g.y, std::min(g.x, g.z)) * 1.2f);
        for (int e = 0; e < 8; e++) { f3 r = simd_act(k.q, h + F(e & 1 ? g.x : -g.x, e & 2 ? g.y : -g.y, e & 4 ? g.z : -g.z) - k.com), p = k.x + r; float t = klemm((Wasser + .35f * sinf(p.x * .11f + p.z * .07f + k.alter * 1.7f) - p.y) / ho * .5f + .5f, 0, 1); if (t <= 0) continue; s += t / 8; f3 j = F(0, t * V * 42 * dt, 0) * 1.f; vz += j * k.im; wz += simd_mul(k.Iw, simd_cross(r, j)); }
        k.v += vz; k.w += wz; float d = expf(-2.4f * dt * s), dw = expf(-3.2f * dt * s); k.v *= d; k.w *= dw; k.nass = s; if (!k.platsch && s > .12f) { k.platsch = true; float v = -k.v.y; float q = cbrtf((float)k.n); if (v > 4 && k.n > 12) { f3 p = F(k.x.x, Wasser, k.x.z); ereignis(E_PLATSCH, p, v * q, -1, k.wem); welle(p, q * .7f + 1, std::min(4.f, v * q * .012f)); int m = std::min(60, (int)(v * q * .16f)); for (int e = 0; e < m; e++) { float a = zahl(Saat) * 6.28f, z = q * .5f * sqrtf(zahl(Saat)); teilchen(p + F(cosf(a) * z, .3f, sinf(a) * z), F(cosf(a) * v * .16f, v * (.25f + .45f * zahl(Saat)), sinf(a) * v * .16f), .16f + .3f * zahl(Saat), 2.5f, M_WASSER * 8 + (int)(zahl(Saat) * 8)); } } }
        if (k.art == ART_BROCKEN && k.alter > 9) { k.alter = 6; k.dichteplus += .12f; float a = k.m; k.m += k.n * .12f; k.im = 1 / k.m; (void)a; } }
}

static void teilchenSchritt(float dt) {
    static std::vector<int> ins; ins.clear(); for (int i = 0; i < (int)K.size(); i++) if (K[i].da && K[i].fest) ins.push_back(i); size_t n = Teile.size(); if (!n) return;
    for (size_t i = 0; i < n; i++) { KTeilchen &t = Teile[i]; int kl = (int)t.mat >> 3; t.t -= dt; float zieh = kl == M_FUNKE ? 1.6f : .25f; t.v.y -= (kl == M_FUNKE ? 8.f : 42.f) * dt; t.v *= 1 - zieh * dt; f3 p = t.p + t.v * dt;
        if (p.y < Wasser && t.p.y >= Wasser) { if (kl == M_WASSER || kl == M_FUNKE) { t.t = -1; continue; } } if (p.y < Wasser) { t.v *= 1 - 3 * dt; if (kl == M_HOLZ) { t.v.y += 60 * dt; } else t.t -= dt; }
        else for (int j : ins) { const Koerper &k = K[j]; if (p.x < k.lo.x || p.x > k.hi.x || p.z < k.lo.z || p.z > k.hi.z || p.y < k.lo.y || p.y > k.hi.y) continue; float d; f3 nn; if (tast(k, lokal(k, p), d, nn) && d < t.r * .5f) { float l = simd_length(nn); f3 no = l > .05f ? simd_act(k.q, nn / l) : F(0, 1, 0); float v = simd_dot(t.v, no); if (v < 0) t.v -= no * (v * 1.3f); t.v *= 1 - std::min(1.f, 7 * dt); p += no * std::min(1.f, t.r * .5f - d); if (kl == M_WASSER) t.t -= 4 * dt; } break; }
        t.p = p; }
    size_t w = 0; for (size_t i = 0; i < n; i++) if (Teile[i].t > 0 && Teile[i].p.y > Wasser - 14) Teile[w++] = Teile[i]; Teile.resize(w);
}

extern "C" {
void k_dehnung(float f) { Dehn = f; }
void k_spritz(f3 o, float r, float kraft, int n) { for (int e = 0; e < n; e++) { float a = zahl(Saat) * 6.28f, z = r * sqrtf(zahl(Saat)); teilchen(o + F(cosf(a) * z, .4f, sinf(a) * z), F(cosf(a) * kraft * .25f, kraft * (.5f + zahl(Saat)), sinf(a) * kraft * .25f), .18f + .32f * zahl(Saat), 2.2f, M_WASSER * 8 + (int)(zahl(Saat) * 8)); } if (fabsf(o.y - Wasser) < 2 && zahl(Saat) < .3f) welle(o, r + 1, kraft * .022f); }
void k_konfetti(f3 o, int farbe, int n) { for (int e = 0; e < n; e++) { f3 d = simd_normalize(F(zahl(Saat) - .5f, zahl(Saat) * .9f, zahl(Saat) - .5f)); int q = zahl(Saat) < .6f ? M_FARBE0 + (farbe & 7) : zahl(Saat) < .5f ? M_WEISS : M_GOLD; teilchen(o + d, d * (14 + 26 * zahl(Saat)), .2f + .22f * zahl(Saat), 1.6f + 1.6f * zahl(Saat), q * 8 + (int)(zahl(Saat) * 3)); } }
void k_schritt(float dt) {
    double t0 = jetzt(); if (dt <= 0) return;
    for (int i = 0; i < (int)K.size(); i++) if (K[i].da && K[i].wegdamit) loesche(i);
    for (auto &k : K) if (k.da) { k.alter += dt; k.bruchpause -= dt; if (!k.fest) { m3 R = simd_matrix3x3(k.q); k.Iw = simd_mul(simd_mul(R, k.Il), simd_transpose(R)); }
        if (k.art == ART_KOENIG && !k.gehalten) { f3 o = simd_act(k.q, F(0, 1, 0)), vo = simd_act(k.q, F(0, 0, 1)); f3 ax = simd_cross(o, F(0, 1, 0)); if (o.y < -.9f) ax += F(.3f, 0, 0); float s = k.nass > .3f ? .3f : 1; k.w += ax * (95 * dt * s); k.w *= 1 - std::min(1.f, 5.5f * dt); if (o.y > .8f) { float w = atan2f(vo.x, vo.z) - k.blick; w -= 6.2832f * roundf(w / 6.2832f); k.w.y -= w * 26 * dt * s; } k.schlaf = false; }
        if (k.art == ART_BALLON) { k.x += k.v * dt; k.x.y += sinf(k.alter * 1.3f) * .9f * dt; k.q = simd_quaternion(sinf(k.alter * .9f) * .06f, F(0, 0, 1)); grenzen(k); k.w = F(0, 0, 0); } }
    kugeln(dt); double t1 = jetzt(); feuer(dt); wasser(dt); double t2 = jetzt();
    static std::vector<int> bu; bu.clear(); for (int i = 0; i < (int)K.size(); i++) if (K[i].da && K[i].burg) bu.push_back(i);
    tragwerke(bu.data(), (int)bu.size(), dt); double t3 = jetzt();
    loese(dt); for (auto &k : K) if (k.da && k.geplant) { k.flug += dt; if (!k.scharf || (k.dauer > 0 && k.flug > k.dauer + 1.5f)) { k.geplant = false; continue; } k.x = k.p0 + k.v0 * k.flug + k.ba * (.5f * k.flug * k.flug); k.v = k.v0 + k.ba * k.flug; }
    double t4 = jetzt(); teilchenSchritt(dt);
    int lose = 0; for (int i = 0; i < (int)K.size(); i++) { Koerper &k = K[i]; if (!k.da || k.fest) continue; lose++; if (!(simd_length_squared(k.x) < 4e6f)) { k.wegdamit = true; continue; } if (k.art == ART_KOENIG || k.gehalten) continue; if (k.x.y < Wasser - 26 || (k.art == ART_KUGEL && !k.scharf && k.alter > 9)) k.wegdamit = true; }
    if (lose > 380) { int best = -1; float bw = 1e9f; for (int i = 0; i < (int)K.size(); i++) { Koerper &k = K[i]; if (k.da && k.art == ART_BROCKEN && !k.wegdamit && k.alter > 1.5f) { float w = (float)k.n - k.alter * 2; if (w < bw) { bw = w; best = i; } } } if (best >= 0) { Koerper &k = K[best]; for (uint32_t r : k.rand) if (zahl(Saat) < .5f) teilchen(welt(k, F((r & 1023) + .5f, (r >> 10 & 1023) + .5f, (r >> 20) + .5f)), k.v, .5f, .8f, Vox[idx(k, (int)(r & 1023), (int)(r >> 10 & 1023), (int)(r >> 20))]); k.wegdamit = true; } }
    double t5 = jetzt(); float d[6] = {(float)(t1 - t0), (float)(t2 - t1), (float)(t3 - t2), (float)(t4 - t3), (float)(t5 - t4), (float)(t5 - t0)}; for (int i = 0; i < 6; i++) dauer[i] = d[i];
}
KStand k_stand(int i) { KStand s{}; if (i < 0 || i >= (int)K.size() || !K[i].da) return s; Koerper &k = K[i]; s.p = k.x; s.v = k.v; s.oben = simd_act(k.q, F(0, 1, 0)); s.vorn = simd_act(k.q, F(0, 0, 1)); s.da = 1; s.ruhe = k.ruhe; s.nass = k.nass; return s; }
int k_treffer_von(int i) { return i >= 0 && i < (int)K.size() && K[i].da ? K[i].treffer : -1; }
void k_stoss(int i, f3 dv) { if (i >= 0 && i < (int)K.size() && K[i].da) { K[i].v += dv; K[i].schlaf = false; } }
void k_blick(int i, float w) { if (i >= 0 && i < (int)K.size() && K[i].da) K[i].blick = w; }
void k_weg(int i) { if (i >= 0 && i < (int)K.size() && K[i].da) loesche(i); }
void k_heben(int i, float dy) { if (i >= 0 && K[i].da) { K[i].x.y += dy; grenzen(K[i]); } }
void k_setzen(int i, f3 o, f3 v) { if (i >= 0 && K[i].da) { K[i].x = o; K[i].v = v; K[i].w = F(0, 0, 0); K[i].schlaf = false; grenzen(K[i]); } }
int k_kloetze(int i) { return i >= 0 && i < (int)K.size() && K[i].da ? K[i].n : 0; }
int k_feuer(simd_float4 *aus, int max) { int n = 0; for (auto &k : K) { if (!k.da || k.glut.size() < 6) continue; int t = std::min(3, (int)k.glut.size() / 60 + 1); for (int e = 0; e < t && n < max; e++) { size_t s = k.glut.size() / (size_t)t; f3 m = F(0, 0, 0); int c = 0; for (size_t j = s * (size_t)e; j < s * (size_t)(e + 1); j += 1 + s / 16) { uint32_t g = k.glut[j].first; m += F((int)g % k.g.x + .5f, (int)g / k.g.x % k.g.y + 1.5f, (int)g / (k.g.x * k.g.y) + .5f); c++; } if (c) { f3 p = welt(k, m / (float)c); aus[n++] = simd_make_float4(p + F(0, 1.5f, 0), std::min(1.f, (float)s / 90)); } } } return n; }
int k_lampen(simd_float4 *aus, int max) { int n = 0; for (auto &k : K) if (k.da && k.fest) for (uint32_t o : k.lampen) if (n < max && (Vox[k.ab + o] >> 3) == M_LICHT) aus[n++] = simd_make_float4(welt(k, F((int)o % k.g.x + .5f, (int)o / k.g.x % k.g.y + .5f, (int)o / (k.g.x * k.g.y) + .5f)), 1); return n; }
int k_zahl(int w) { int n = 0; switch (w) { case 0: for (auto &k : K) n += k.da; break; case 1: for (auto &k : K) n += k.da && !k.fest && !k.schlaf; break; case 2: n = beruehrungen(); break; case 3: n = (int)Teile.size(); break; default: for (auto &k : K) if (k.da && k.fest) n += k.n; } return n; }
float k_dauer(int w) { return w < 6 ? dauer[w] : 0; }
float k_hoehe(f3 o) { float h = Wasser; for (auto &k : K) if (k.da && k.fest) { f3 l = lokal(k, o); int x = (int)l.x, z = (int)l.z; if (x < 0 || z < 0 || x >= k.g.x || z >= k.g.z) continue; for (int y = k.g.y - 1; y >= 0; y--) if (Vox[idx(k, x, y, z)]) { h = std::max(h, k.x.y + y + 1 - k.com.y); break; } } return h; }
int k_frei(f3 a, f3 b) { float l = simd_distance(a, b); int n = (int)(l / .8f) + 1; for (int i = 0; i <= n; i++) { f3 p = a + (b - a) * ((float)i / n); for (auto &k : K) if (k.da && (k.fest || (k.n > 50 && k.art != ART_KOENIG)) && p.x > k.lo.x && p.x < k.hi.x && p.y > k.lo.y && p.y < k.hi.y && p.z > k.lo.z && p.z < k.hi.z) { f3 q = lokal(k, p); if (drin(k, (int)q.x, (int)q.y, (int)q.z) && Vox[idx(k, (int)q.x, (int)q.y, (int)q.z)]) return 0; } } return 1; }
}

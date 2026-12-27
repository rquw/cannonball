// Klotzkörper: Speicher, Masse, Abstandsfeld, Netze, Abspalten.
#include "Koerper.hpp"

//                          Dichte zäh  Zug    Druck  Schub  brennt anker
const Stoff stoffe[32] = {
    {0, 0, 0, 0, 0, false, false},             {2.4f, 9e9f, 9e9f, 9e9f, 9e9f, false, true},       // Luft, Fels
    {2.0f, 9e9f, 9e9f, 9e9f, 9e9f, false, true}, {2.2f, 900, 2600, 26000, 5200, false, false},     // Gras, Stein
    {2.3f, 1150, 3200, 30000, 6000, false, false}, {0.62f, 420, 6500, 15000, 5200, true, false},   // dunkler Stein, Holz
    {1.8f, 9e9f, 9e9f, 9e9f, 9e9f, false, true}, {3.0f, 700, 5000, 26000, 6000, false, false},     // Sand, Gold
    {7.0f, 9e9f, 9e9f, 9e9f, 9e9f, false, false}, {0.55f, 200, 2200, 7000, 2000, true, false},     // Eisen, Glut
    {0.5f, 150, 1100, 5200, 1100, false, false}, {1.0f, 9e9f, 9e9f, 9e9f, 9e9f, false, false},     // Kohle, Haut
    {1.0f, 9e9f, 9e9f, 9e9f, 9e9f, false, false}, {1.9f, 650, 2600, 24000, 4600, false, false},    // Schwarz, Weiß (Putz)
    {1.5f, 300, 4000, 20000, 5000, false, false}, {1.9f, 700, 2200, 22000, 4400, false, false},    // Licht, Ziegel
    {0.9f, 380, 4200, 15000, 4200, true, false}, {0.9f, 380, 4200, 15000, 4200, true, false}, {0.9f, 380, 4200, 15000, 4200, true, false}, {0.9f, 380, 4200, 15000, 4200, true, false},
    {0.9f, 380, 4200, 15000, 4200, true, false}, {0.9f, 380, 4200, 15000, 4200, true, false}, {0.9f, 380, 4200, 15000, 4200, true, false}, {0.9f, 380, 4200, 15000, 4200, true, false},
    {5.0f, 9e9f, 9e9f, 9e9f, 9e9f, false, false}, {0.4f, 120, 3000, 9000, 3000, true, false},      // Bombe, Laub
    {1, 1, 1, 1, 1, false, false}, {1, 1, 1, 1, 1, false, false}, {2.0f, 250, 1500, 16000, 2500, false, false}, {1, 1, 1, 1, 1, false, false}, {1, 1, 1, 1, 1, false, false}, {1, 1, 1, 1, 1, false, false}};

uint8_t *Vox; int8_t *Sdf; std::vector<Koerper> K; float Wasser = 0; uint32_t Saat = 1;
std::vector<KTeilchen> Teile; std::vector<KEreignis> Ereignisse; std::vector<KQuelle> Quellen; std::vector<KWelle> Wellen;
static KFlaeche *Netz; static Lager voxLager, netzLager; static std::vector<Netzstueck> St; static std::vector<int> stFrei; uint32_t NetzEnde = 0;
std::vector<std::pair<uint32_t, uint32_t>> VoxNeu, NetzNeu;
void schmutz(uint32_t ab, uint32_t n) { if (!VoxNeu.empty() && VoxNeu.back().first <= ab && VoxNeu.back().first + VoxNeu.back().second >= ab + n) return; VoxNeu.push_back({ab, n}); }
static void netzLeer(uint32_t ab, uint32_t n) { memset(Netz + ab, 0, (size_t)n * sizeof(KFlaeche)); NetzNeu.push_back({ab, n}); }
static float ausSdf[256];

double jetzt() { return std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now().time_since_epoch()).count(); }

void ereignis(int art, f3 p, float s, int k, int wem, int mat, f3 r) { if (Ereignisse.size() < 512) Ereignisse.push_back({p, r, s, art, wem, mat}); (void)k; }
void quelle(f3 p, f3 v, float r, float staub, float rauch, float hitze) { if (Quellen.size() < 160) Quellen.push_back({p, v, r, staub, rauch, hitze}); }
void welle(f3 p, float r, float s) { if (Wellen.size() < 64) Wellen.push_back({p.x, p.z, r, s}); }
void teilchen(f3 p, f3 v, float r, float t, int mat) {
    if (Teile.size() >= 7000) { if (zahl(Saat) < .5f) return; Teile[(size_t)(zahl(Saat) * (Teile.size() - 1))] = {p, v, r, t, (uint32_t)mat, Saat}; return; }
    Teile.push_back({p, v, r, t, (uint32_t)mat, Saat}); zahl(Saat);
}

// MARK: Speicher
int neu(i3 g, bool fest) {
    uint32_t len = (uint32_t)(g.x * g.y * g.z), o = voxLager.hol(len); if (o == UINT32_MAX) return -1;
    int i = -1; for (int j = 0; j < (int)K.size(); j++) if (!K[j].da) { i = j; break; }
    if (i < 0) { if (K.size() >= 1400) { voxLager.gib(o, len); return -1; } i = (int)K.size(); K.emplace_back(); }
    Koerper &k = K[i]; k = Koerper(); k.da = true; k.fest = fest; k.g = g; k.ab = o; k.platz = len; k.q = k.q0 = k.dq = simd_quaternion(0.f, 0.f, 0.f, 1.f); k.nr = i;
    memset(Vox + o, 0, len); schmutz(o, len); return i;
}
static void netzWeg(int s) { Netzstueck &t = St[s]; if (t.platz) { netzLager.gib(t.ab, t.platz); netzLeer(t.ab, t.platz); } t = Netzstueck(); stFrei.push_back(s); }
void loesche(int i) {
    Koerper &k = K[i]; if (!k.da) return; voxLager.gib(k.ab, k.platz); for (int s : k.stuecke) netzWeg(s); delete k.burg; k.burg = nullptr; k.stuecke.clear(); k.rand.clear(); k.glut.clear(); k.da = false;
}

// MARK: Masse
void masse(Koerper &k) {
    double M = 0; double cx = 0, cy = 0, cz = 0, xx = 0, yy = 0, zz = 0, xy = 0, xz = 0, yz = 0; int n = 0, holz = 0;
    for (int z = 0; z < k.g.z; z++) for (int y = 0; y < k.g.y; y++) { const uint8_t *r = Vox + idx(k, 0, y, z);
        for (int x = 0; x < k.g.x; x++) if (r[x]) {
            double d = stoffe[r[x] >> 3].dichte + k.dichteplus, px = x + .5, py = y + .5, pz = z + .5; n++; if (stoffe[r[x] >> 3].brennt) holz++;
            M += d; cx += d * px; cy += d * py; cz += d * pz; xx += d * px * px; yy += d * py * py; zz += d * pz * pz; xy += d * px * py; xz += d * px * pz; yz += d * py * pz;
        } }
    k.n = n; k.holz = n ? (float)holz / n : 0; if (!n) { k.m = 0; return; }
    k.m = (float)M; cx /= M; cy /= M; cz /= M; f3 c = F((float)cx, (float)cy, (float)cz);
    xx = xx - M * cx * cx + M / 12; yy = yy - M * cy * cy + M / 12; zz = zz - M * cz * cz + M / 12; xy -= M * cx * cy; xz -= M * cx * cz; yz -= M * cy * cz;
    simd_float3x3 I = simd_matrix(F((float)(yy + zz), (float)-xy, (float)-xz), F((float)-xy, (float)(xx + zz), (float)-yz), F((float)-xz, (float)-yz, (float)(xx + yy)));
    if (k.fest) { k.im = 0; k.Il = simd_diagonal_matrix(F(0, 0, 0)); k.Iw = k.Il; return; }        // feste Körper drehen um ihren Ursprung com
    k.x = k.x + simd_act(k.q, c - k.com); k.x0 = k.x0 + simd_act(k.q0, c - k.com); k.com = c; k.im = 1 / k.m; k.Il = simd_inverse(I);
}
void grenzen(Koerper &k) {
    f3 h = F(k.g) * .5f, c = welt(k, h); m3 R = simd_matrix3x3(k.q); f3 e = simd_abs(R.columns[0]) * h.x + simd_abs(R.columns[1]) * h.y + simd_abs(R.columns[2]) * h.z; k.lo = c - e; k.hi = c + e;
}

// MARK: Abstandsfeld (innen negativ, reicht zwei Klötze weit)
static void abstand(Koerper &k, i3 lo, i3 hi) {
    lo = {std::max(0, lo.x - 3), std::max(0, lo.y - 3), std::max(0, lo.z - 3)}; hi = {std::min(k.g.x, hi.x + 3), std::min(k.g.y, hi.y + 3), std::min(k.g.z, hi.z + 3)};
    i3 a = {std::max(0, lo.x - 2), std::max(0, lo.y - 2), std::max(0, lo.z - 2)}, b = {std::min(k.g.x, hi.x + 2), std::min(k.g.y, hi.y + 2), std::min(k.g.z, hi.z + 2)};
    int nx = b.x - a.x, ny = b.y - a.y, nz = b.z - a.z; if (nx <= 0 || ny <= 0 || nz <= 0) return;
    static std::vector<uint8_t> A, B, C; size_t N = (size_t)nx * ny * nz; if (A.size() < N * 2) { A.resize(N * 2); B.resize(N * 2); C.resize(N * 2); }
    for (int s = 0; s < 2; s++) {                // s = 0: Abstand bis zur Luft, 1: Abstand bis zum nächsten Klotz
        uint8_t *P = A.data() + s * N, *Q = B.data() + s * N, *R = C.data() + s * N; const uint8_t gr = 60;
        for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) { const uint8_t *v = Vox + idx(k, a.x, a.y + y, a.z + z); uint8_t *p = P + (size_t)nx * (y + (size_t)ny * z); for (int x = 0; x < nx; x++) p[x] = ((v[x] != 0) == (s == 1)) ? 0 : gr; }
        for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) { const uint8_t *p = P + (size_t)nx * (y + (size_t)ny * z); uint8_t *q = Q + (size_t)nx * (y + (size_t)ny * z);
            for (int x = 0; x < nx; x++) q[x] = p[x];
            for (int x = 1; x < nx; x++) q[x] = std::min(q[x], (uint8_t)(p[x - 1] + 1)); for (int x = 0; x + 1 < nx; x++) q[x] = std::min(q[x], (uint8_t)(p[x + 1] + 1));
            for (int x = 2; x < nx; x++) q[x] = std::min(q[x], (uint8_t)(p[x - 2] + 9)); for (int x = 0; x + 2 < nx; x++) q[x] = std::min(q[x], (uint8_t)(p[x + 2] + 9)); }
        auto reihe = [&](const uint8_t *p, uint8_t *q, size_t schritt, int i, int n, size_t o) { const uint8_t *m = p + o; uint8_t *z = q + o; for (int x = 0; x < nx; x++) z[x] = m[x];
            if (i > 0) { const uint8_t *w = m - schritt; for (int x = 0; x < nx; x++) z[x] = std::min(z[x], (uint8_t)(w[x] + 1)); } if (i + 1 < n) { const uint8_t *w = m + schritt; for (int x = 0; x < nx; x++) z[x] = std::min(z[x], (uint8_t)(w[x] + 1)); }
            if (i > 1) { const uint8_t *w = m - 2 * schritt; for (int x = 0; x < nx; x++) z[x] = std::min(z[x], (uint8_t)(w[x] + 9)); } if (i + 2 < n) { const uint8_t *w = m + 2 * schritt; for (int x = 0; x < nx; x++) z[x] = std::min(z[x], (uint8_t)(w[x] + 9)); } };
        for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) reihe(Q, R, (size_t)nx, y, ny, (size_t)nx * (y + (size_t)ny * z));
        for (int z = 0; z < nz; z++) for (int y = 0; y < ny; y++) reihe(R, P, (size_t)nx * ny, z, nz, (size_t)nx * (y + (size_t)ny * z));
    }
    static uint8_t w[128]; if (!w[1]) for (int i = 0; i < 128; i++) w[i] = (uint8_t)std::min(126.f, sqrtf(i * .25f) * 48.f);
    for (int z = lo.z; z < hi.z; z++) for (int y = lo.y; y < hi.y; y++) for (int x = lo.x; x < hi.x; x++) {
        size_t o = (size_t)(x - a.x) + (size_t)nx * ((y - a.y) + (size_t)ny * (z - a.z)); int i = A[o], u = A[N + o]; Sdf[idx(k, x, y, z)] = i ? (int8_t)-w[std::min(i, 127)] : (int8_t)w[std::min(u, 127)];
    }
}
/// Abstand und Richtung nach außen an einer Stelle im Körper
bool tast(const Koerper &k, f3 l, float &s, f3 &n) {
    f3 u = l - .5f; int x = (int)floorf(u.x), y = (int)floorf(u.y), z = (int)floorf(u.z); if (x < 0 || y < 0 || z < 0 || x + 1 >= k.g.x || y + 1 >= k.g.y || z + 1 >= k.g.z) return false;
    const int8_t *p = Sdf + idx(k, x, y, z); int sy = k.g.x, sz = k.g.x * k.g.y; float fx = u.x - x, fy = u.y - y, fz = u.z - z;
    float a = ausSdf[(uint8_t)p[0]], b = ausSdf[(uint8_t)p[1]], c = ausSdf[(uint8_t)p[sy]], d = ausSdf[(uint8_t)p[sy + 1]], e = ausSdf[(uint8_t)p[sz]], f = ausSdf[(uint8_t)p[sz + 1]], g = ausSdf[(uint8_t)p[sz + sy]], h = ausSdf[(uint8_t)p[sz + sy + 1]];
    float ab = a + (b - a) * fx, cd = c + (d - c) * fx, ef = e + (f - e) * fx, gh = g + (h - g) * fx, l0 = ab + (cd - ab) * fy, l1 = ef + (gh - ef) * fy; s = l0 + (l1 - l0) * fz;
    float gx = ((b - a) * (1 - fy) + (d - c) * fy) * (1 - fz) + ((f - e) * (1 - fy) + (h - g) * fy) * fz, gy = (cd - ab) * (1 - fz) + (gh - ef) * fz, gz = l1 - l0; n = F(gx, gy, gz); return true;
}

// MARK: Netze. Flächen gleicher Lage werden zusammengefasst, das Material liest die Grafik aus dem Klotzspeicher.
static void netzBau(int s) {
    Netzstueck &t = St[s]; Koerper &k = K[t.koerper]; static std::vector<KFlaeche> aus; aus.clear(); i3 lo = t.lo, hi = t.hi; int g[3] = {k.g.x, k.g.y, k.g.z}, l[3] = {lo.x, lo.y, lo.z}, h[3] = {hi.x, hi.y, hi.z}; int schritt[3] = {1, k.g.x, k.g.x * k.g.y};
    const uint8_t *V = Vox + k.ab; static std::vector<uint64_t> M;
    for (int a = 0; a < 3; a++) { int b = (a + 1) % 3, c = (a + 2) % 3, nb = h[b] - l[b], nc = h[c] - l[c]; M.resize((size_t)nc);
        for (int seite = 0; seite < 2; seite++) for (int i = l[a]; i < h[a]; i++) {
            int nach = seite ? i + 1 : i - 1; bool offen = nach < 0 || nach >= g[a], etwas = false;
            for (int z = 0; z < nc; z++) { uint64_t m = 0; const uint8_t *p = V + i * schritt[a] + (l[c] + z) * schritt[c] + l[b] * schritt[b]; int d = (nach - i) * schritt[a], sb = schritt[b]; for (int y = 0; y < nb; y++, p += sb) if (*p && (offen || !p[d])) m |= 1ull << y; M[z] = m; etwas |= m != 0; }
            if (!etwas) continue;
            for (int z = 0; z < nc; z++) while (M[z]) {
                int y0 = __builtin_ctzll(M[z]); uint64_t r = ~(M[z] >> y0); int br = r ? __builtin_ctzll(r) : 64 - y0; br = std::min(br, nb - y0); uint64_t mm = (br >= 64 ? ~0ull : ((1ull << br) - 1)) << y0; int z1 = z + 1; while (z1 < nc && (M[z1] & mm) == mm) { M[z1] &= ~mm; z1++; } M[z] &= ~mm;
                uint8_t p[3]; p[a] = (uint8_t)(seite ? i + 1 : i); p[b] = (uint8_t)(l[b] + y0); p[c] = (uint8_t)(l[c] + z); aus.push_back({p[0], p[1], p[2], (uint8_t)(a * 2 + seite), (uint8_t)br, (uint8_t)(z1 - z), (uint16_t)t.koerper});
            } } }
    uint32_t f = (uint32_t)aus.size(); t.neu = false; if (f > t.platz) { if (t.platz) { netzLager.gib(t.ab, t.platz); netzLeer(t.ab, t.platz); } t.platz = 0; uint32_t will = (f + f / 8 + 63) & ~63u, o = netzLager.hol(will); if (o == UINT32_MAX) { t.flaechen = 0; return; } t.ab = o; t.platz = will; NetzEnde = std::max(NetzEnde, o + will); }
    t.flaechen = f; t.da = f > 0; if (!t.platz) return; memcpy(Netz + t.ab, aus.data(), f * sizeof(KFlaeche)); memset(Netz + t.ab + f, 0, (t.platz - f) * sizeof(KFlaeche)); NetzNeu.push_back({t.ab, t.platz});
}
static int neuesStueck(int k, i3 lo, i3 hi) { int s; if (stFrei.empty()) { s = (int)St.size(); St.emplace_back(); } else { s = stFrei.back(); stFrei.pop_back(); } St[s].koerper = k; St[s].lo = lo; St[s].hi = hi; St[s].neu = true; return s; }

static void randListe(Koerper &k) {
    k.rand.clear(); if (k.fest) return;
    for (int z = 0; z < k.g.z; z++) for (int y = 0; y < k.g.y; y++) { uint32_t o = idx(k, 0, y, z); for (int x = 0; x < k.g.x; x++) if (Vox[o + x] && Sdf[o + x] > -36) k.rand.push_back((uint32_t)x | (uint32_t)y << 10 | (uint32_t)z << 20); }
}
void fertig(int i, bool ganz) {
    Koerper &k = K[i]; abstand(k, {0, 0, 0}, k.g); masse(k); randListe(k); k.radius = simd_length(F(k.g)) * .5f; grenzen(k); if (!ganz) return;
    if (k.fest || std::max(k.g.x, std::max(k.g.y, k.g.z)) > 60) { const int S = k.fest ? 24 : 48; for (int z = 0; z < k.g.z; z += S) for (int y = 0; y < k.g.y; y += S) for (int x = 0; x < k.g.x; x += S) k.stuecke.push_back(neuesStueck(i, {x, y, z}, {std::min(k.g.x, x + S), std::min(k.g.y, y + S), std::min(k.g.z, z + S)})); }
    else k.stuecke.push_back(neuesStueck(i, {0, 0, 0}, k.g));
    for (uint32_t j = 0; j < k.platz; j++) if ((Vox[k.ab + j] >> 3) == M_GLUT) k.glut.push_back({j, 1.f + 2.f * zahl(Saat)});
}
void geaendert(int i, i3 lo, i3 hi) {
    Koerper &k = K[i]; abstand(k, lo, hi); masse(k); if (!k.fest) randListe(k); { int a = std::max(0, lo.z), b = std::min(k.g.z, hi.z); if (b > a) schmutz(k.ab + (uint32_t)(k.g.x * k.g.y * a), (uint32_t)(k.g.x * k.g.y * (b - a))); }
    for (int s : k.stuecke) { Netzstueck &t = St[s]; if (t.lo.x <= hi.x + 1 && t.hi.x >= lo.x - 1 && t.lo.y <= hi.y + 1 && t.hi.y >= lo.y - 1 && t.lo.z <= hi.z + 1 && t.hi.z >= lo.z - 1) t.neu = true; }
    if (k.burg) { k.burg->dreckig = true; k.burg->geprueft = false; }
}
void wecke(f3 lo, f3 hi) { for (auto &k : K) if (k.da && k.schlaf && k.lo.x < hi.x && k.hi.x > lo.x && k.lo.y < hi.y && k.hi.y > lo.y && k.lo.z < hi.z && k.hi.z > lo.z) { k.schlaf = false; k.ruhe = 0; } }

/// Alle Klötze mit dieser Marke werden ein eigener Körper. Winziges zerfällt zu Teilchen.
int abspalten(Koerper &src, const std::vector<int32_t> &marke, int welche, i3 lo, i3 hi, bool leeren) {
    i3 a = {9999, 9999, 9999}, b = {-1, -1, -1}; int n = 0; int si = src.nr;
    for (int z = lo.z; z < hi.z; z++) for (int y = lo.y; y < hi.y; y++) { uint32_t o = (uint32_t)(src.g.x * (y + src.g.y * z)); for (int x = lo.x; x < hi.x; x++) if (marke[o + x] == welche && Vox[src.ab + o + x]) { n++; a.x = std::min(a.x, x); a.y = std::min(a.y, y); a.z = std::min(a.z, z); b.x = std::max(b.x, x); b.y = std::max(b.y, y); b.z = std::max(b.z, z); } }
    if (!n) return -1; int wach = 0; for (auto &k : K) if (k.da && !k.fest) wach++;
    int grenze = wach > 420 ? 60 : wach > 300 ? 24 : wach > 200 ? 12 : 5;
    if (n >= grenze) {
        i3 g = {b.x - a.x + 3, b.y - a.y + 3, b.z - a.z + 3}; int i = neu(g, false);
        if (i >= 0) { Koerper &q = K[si], &k = K[i];                     // neu() kann K verschieben
            for (int z = a.z; z <= b.z; z++) for (int y = a.y; y <= b.y; y++) for (int x = a.x; x <= b.x; x++) { uint32_t o = (uint32_t)(x + q.g.x * (y + q.g.y * z)); if (marke[o] != welche) continue; uint8_t m = Vox[q.ab + o]; if (!m) continue; Vox[idx(k, x - a.x + 1, y - a.y + 1, z - a.z + 1)] = m; if (leeren) Vox[q.ab + o] = 0; }
            f3 v = F(a) - 1.f; k.q = k.q0 = q.q; k.com = F(0, 0, 0); k.x = welt(q, v); k.x0 = q.x0 + simd_act(q.q0, v - q.com); k.muster = {q.muster.x + a.x - 1, q.muster.y + a.y - 1, q.muster.z + a.z - 1}; k.dichteplus = q.dichteplus;
            fertig(i); k.v = q.fest ? F(0, 0, 0) : tempo(q, k.x); k.w = q.fest ? F(0, 0, 0) : q.w; k.treffer = q.treffer; k.bruchpause = .12f; k.nass = q.nass; k.platsch = q.platsch; return i;
        }
    }
    for (int z = a.z; z <= b.z; z++) for (int y = a.y; y <= b.y; y++) for (int x = a.x; x <= b.x; x++) { uint32_t o = (uint32_t)(x + src.g.x * (y + src.g.y * z)); if (marke[o] != welche) continue; uint8_t m = Vox[src.ab + o]; if (!m) continue; if (leeren) Vox[src.ab + o] = 0;
        if (n > 60 && zahl(Saat) < .6f) continue; f3 p = welt(src, F(x + .5f, y + .5f, z + .5f)); teilchen(p, (src.fest ? F(0, 0, 0) : tempo(src, p)) + F(zahl(Saat) - .5f, zahl(Saat) - .2f, zahl(Saat) - .5f) * 5, .32f + .25f * zahl(Saat), 2.f + 3.f * zahl(Saat), m); }
    return -2;
}

// MARK: Nach außen
extern "C" {
void k_start(uint32_t n, uint32_t f) {
    Vox = (uint8_t *)calloc(n, 1); Sdf = (int8_t *)calloc(n, 1); Netz = (KFlaeche *)calloc(f, sizeof(KFlaeche)); for (int i = 0; i < 256; i++) ausSdf[i] = (float)(int8_t)i / 48.f; K.reserve(1500); voxLager.start(n); netzLager.start(f);
}
KFlaeche *k_netzspeicher(void) { return Netz; }
void k_leeren(void) { for (int i = 0; i < (int)K.size(); i++) if (K[i].da) loesche(i); Teile.clear(); Ereignisse.clear(); Quellen.clear(); Wellen.clear(); }
void k_zufall(uint32_t s) { Saat = s; }
void k_netze(void) { voxLager.takt(); netzLager.takt(); for (int s = 0; s < (int)St.size(); s++) if (St[s].neu && St[s].koerper >= 0) netzBau(s); }
int k_teilchen(KTeilchen *aus, int max) { int n = std::min(max, (int)Teile.size()); std::copy(Teile.begin(), Teile.begin() + n, aus); return n; }
int k_ereignisse(KEreignis *aus, int max) { int n = std::min(max, (int)Ereignisse.size()); std::copy(Ereignisse.begin(), Ereignisse.begin() + n, aus); Ereignisse.clear(); return n; }
int k_quellen(KQuelle *aus, int max) { int n = std::min(max, (int)Quellen.size()); std::copy(Quellen.begin(), Quellen.begin() + n, aus); Quellen.clear(); return n; }
int k_wellen(KWelle *aus, int max) { int n = std::min(max, (int)Wellen.size()); std::copy(Wellen.begin(), Wellen.begin() + n, aus); Wellen.clear(); return n; }
void k_wasser(float h) { Wasser = h; }
float k_wasserhoehe(void) { return Wasser; }
}

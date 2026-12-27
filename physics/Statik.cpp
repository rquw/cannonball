// Tragwerk: Jede Burg wird in Zellen zu vier Klötzen zerlegt. Benachbarte Zellen hängen über Federn zusammen
// (Zug, Druck, Schub, Biegung). Daraus ergibt sich, welche Stelle wie viel tragen muss. Was zu viel trägt, bricht.
#include "Koerper.hpp"

static const float G = 42;
float Haerte = .5f, Wucht = 3, Loch = 1.2f;
static const uint64_t X0 = 0x1111111111111111ull, X3 = 0x8888888888888888ull, Y0 = 0x000f000f000f000full, Y3 = 0xf000f000f000f000ull;
static inline uint64_t fuelle(uint64_t s, uint64_t m) { for (;;) { uint64_t g = s | ((s & ~X3) << 1) | ((s & ~X0) >> 1) | ((s & ~Y3) << 4) | ((s & ~Y0) >> 4) | (s << 16) | (s >> 16); g &= m; if (g == s) return s; s = g; } }

i3 ziegel(int klasse, int x, int y, int z, i3 m) {
    x += m.x; y += m.y; z += m.z;
    switch (klasse) {
        case M_HOLZ: case M_KOHLE: case M_GLUT: return {x >> 1, (y + ((x ^ z) & 2)) >> 2, z >> 1};
        case M_FARBE0 ... M_FARBE0 + 7: return {(x + (y & 2)) >> 2, y >> 1, z >> 2};
        case M_LAUB: return {x >> 1, y >> 1, z >> 1};
        case M_ZIEGEL: return {(x + (y & 1)) >> 1, y, (z + (y & 1)) >> 1};
        default: { int r = y >> 1; return {(x + (r & 1) * 2) >> 2, r, (z + ((r + 1) & 1) * 2) >> 2}; }
    }
}

static void graph(Koerper &k) {
    Burg &b = *k.burg; b.z = {k.g.x / 4, k.g.y / 4, k.g.z / 4}; int nz = b.z.x * b.z.y * b.z.z;
    static std::vector<Knoten> alt; static std::vector<int> altErster; static std::vector<float> altU; alt.swap(b.kn); altErster.swap(b.erster); altU.swap(b.u);
    b.kn.clear(); b.bd.clear(); b.erster.assign((size_t)nz + 1, 0); if (b.fest.empty()) { b.fest.assign((size_t)nz, 1); b.last.assign((size_t)nz, F(0, 0, 0)); }
    for (int c = 0, z = 0; z < b.z.z; z++) for (int y = 0; y < b.z.y; y++) for (int x = 0; x < b.z.x; x++, c++) {
        b.erster[c] = (int)b.kn.size(); uint64_t m = 0; uint32_t w[16];
        for (int j = 0; j < 16; j++) { memcpy(&w[j], Vox + idx(k, x * 4, y * 4 + (j & 3), z * 4 + (j >> 2)), 4); if (w[j]) for (int i = 0; i < 4; i++) if (w[j] >> (i * 8) & 255) m |= 1ull << (j * 4 + i); }
        while (m) {
            uint64_t t = fuelle(m & -m, m); m &= ~t; Knoten n; n.zelle = c; n.maske = t; n.m = n.zug = n.druck = n.schub = 0; n.anker = false; f3 s = F(0, 0, 0); int cnt = 0;
            for (uint64_t r = t; r; r &= r - 1) { int i = __builtin_ctzll(r); const Stoff &st = stoffe[(w[i >> 2] >> ((i & 3) * 8) & 255) >> 3]; if (st.anker) n.anker = true; else { n.zug += st.zug; n.druck += st.druck; n.schub += st.schub; cnt++; } n.m += st.dichte; s += st.dichte * F((i & 3) + .5f, ((i >> 2) & 3) + .5f, (i >> 4) + .5f); }
            n.c = s / n.m + F(x * 4.f, y * 4.f, z * 4.f); if (cnt) { n.zug /= cnt; n.druck /= cnt; n.schub /= cnt; } else n.zug = n.druck = n.schub = 1e9f; b.kn.push_back(n);
        }
    }
    b.erster[nz] = (int)b.kn.size(); b.u.assign(b.kn.size() * 6, 0);
    if (altErster.size() == b.erster.size()) for (size_t i = 0; i < b.kn.size(); i++) { int c = b.kn[i].zelle, best = -1, bz = 0; for (int j = altErster[c]; j < altErster[c + 1]; j++) { int q = __builtin_popcountll(alt[j].maske & b.kn[i].maske); if (q > bz) { bz = q; best = j; } } if (best >= 0) memcpy(&b.u[i * 6], &altU[(size_t)best * 6], 24); }
    int dc[3] = {1, b.z.x, b.z.x * b.z.y}; const uint64_t vorn[3] = {X0, Y0, 0xffffull}; const int sh[3] = {3, 12, 48};
    for (int c = 0, z = 0; z < b.z.z; z++) for (int y = 0; y < b.z.y; y++) for (int x = 0; x < b.z.x; x++, c++) for (int i = b.erster[c]; i < b.erster[c + 1]; i++) for (int a = 0; a < 3; a++) {
        if ((a == 0 && x + 1 >= b.z.x) || (a == 1 && y + 1 >= b.z.y) || (a == 2 && z + 1 >= b.z.z)) continue; uint64_t s = (b.kn[i].maske >> sh[a]) & vorn[a]; if (!s) continue; int d = c + dc[a];
        for (int j = b.erster[d]; j < b.erster[d + 1]; j++) { uint64_t g = s & b.kn[j].maske & vorn[a]; if (!g || (b.kn[i].anker && b.kn[j].anker)) continue;
            Band v; v.a = i; v.b = j; v.achse = a; v.A = (float)__builtin_popcountll(g); f3 p = F(0, 0, 0); for (uint64_t r = g; r; r &= r - 1) { int q = __builtin_ctzll(r); p += F((q & 3) + .5f, ((q >> 2) & 3) + .5f, (q >> 4) + .5f); } p /= v.A; p[a] = 4; v.p = p + F(x * 4.f, y * 4.f, z * 4.f); v.fest = std::max(b.fest[c], b.fest[d]); b.bd.push_back(v); }
    }
}

/// Alles, was nicht mehr am Fels hängt, wird frei und fällt.
static bool loesen(Koerper &k) {
    Burg &b = *k.burg; int n = (int)b.kn.size(); static std::vector<int> v; v.resize((size_t)n); for (int i = 0; i < n; i++) v[i] = i;
    auto w = [&](int i) { while (v[i] != i) { v[i] = v[v[i]]; i = v[i]; } return i; }; int fels = -1;
    for (int i = 0; i < n; i++) if (b.kn[i].anker) { if (fels < 0) fels = i; else v[w(i)] = w(fels); }
    for (auto &q : b.bd) { int i = w(q.a), j = w(q.b); if (i != j) v[i] = j; }
    int f = fels < 0 ? -1 : w(fels); std::vector<int> namen; static std::vector<int32_t> marke; bool weg = false; i3 lo = {999, 999, 999}, hi = {-1, -1, -1};
    for (int i = 0; i < n; i++) if (w(i) != f) { weg = true; break; }
    if (!weg) return false; marke.assign(k.platz, 0); std::vector<i3> L, H;
    for (int i = 0; i < n; i++) { int r = w(i); if (r == f) continue; int t = -1; for (size_t j = 0; j < namen.size(); j++) if (namen[j] == r) t = (int)j; if (t < 0) { t = (int)namen.size(); namen.push_back(r); L.push_back({999, 999, 999}); H.push_back({-1, -1, -1}); }
        int c = b.kn[i].zelle, x = c % b.z.x * 4, y = c / b.z.x % b.z.y * 4, z = c / (b.z.x * b.z.y) * 4; L[t] = {std::min(L[t].x, x), std::min(L[t].y, y), std::min(L[t].z, z)}; H[t] = {std::max(H[t].x, x + 4), std::max(H[t].y, y + 4), std::max(H[t].z, z + 4)};
        for (uint64_t m = b.kn[i].maske; m; m &= m - 1) { int q = __builtin_ctzll(m); marke[(uint32_t)(x + (q & 3) + k.g.x * (y + ((q >> 2) & 3) + k.g.y * (z + (q >> 4))))] = t + 1; } }
    int nr = k.nr; for (size_t t = 0; t < namen.size(); t++) { int j = abspalten(K[nr], marke, (int)t + 1, L[t], H[t], true); lo = {std::min(lo.x, L[t].x), std::min(lo.y, L[t].y), std::min(lo.z, L[t].z)}; hi = {std::max(hi.x, H[t].x), std::max(hi.y, H[t].y), std::max(hi.z, H[t].z)}; if (j >= 0 && K[j].n > 500) ereignis(E_EINSTURZ, K[j].x, (float)K[j].n, j); }
    geaendert(nr, lo, hi); f3 a = welt(K[nr], F(lo)), e = welt(K[nr], F(hi)); wecke(simd_min(a, e) - 6, simd_max(a, e) + 6); return true;
}

void ruck(int i, f3 lp, f3 kraft, float dauer) { Koerper &k = K[i]; if (!k.burg) return; if (k.burg->schub.size() > 24) k.burg->schub.erase(k.burg->schub.begin()); k.burg->schub.push_back({lp, simd_act(simd_conjugate(k.q), kraft), dauer}); k.burg->geprueft = false; }

static inline f3 kr(f3 a, f3 b) { return simd_cross(a, b); }
static inline float dick(float A) { return A < 6 ? 6 : A; }                       // dünne Teile steifer rechnen: ihre Belastung bleibt gleich, die Lösung kommt viel schneller
static inline f3 steif(int a) { f3 s = F(.4f, .4f, .4f); s[a] = 1; return s; }

// Untere Dreiecksmatrix 6 x 6, zeilenweise. Unbekannte: Verschiebung und Drehung.
static inline void block(float *m, f3 s, f3 a, float kt) {          // S * d, d = t + r x a
    float C[3][3] = {{0, a.z, -a.y}, {-a.z, 0, a.x}, {a.y, -a.x, 0}};
    m[0] += s.x; m[2] += s.y; m[5] += s.z; for (int i = 0; i < 3; i++) { int z = i + 3; float *q = m + z * (z + 1) / 2; for (int j = 0; j < 3; j++) q[j] += C[j][i] * s[j]; for (int j = 0; j <= i; j++) { float w = 0; for (int e = 0; e < 3; e++) w += C[e][i] * s[e] * C[e][j]; q[3 + j] += w + (i == j ? kt : 0); } }
}
static inline void zerlegen(float *m) { for (int i = 0; i < 6; i++) { float *a = m + i * (i + 1) / 2; for (int j = 0; j <= i; j++) { float *b = m + j * (j + 1) / 2, s = a[j]; for (int e = 0; e < j; e++) s -= a[e] * b[e]; if (i == j) a[j] = 1 / sqrtf(std::max(s, 1e-6f)); else a[j] = s * b[j]; } } }
static inline void einsetzen(const float *m, f3 r0, f3 r1, f3 &x0, f3 &x1) {
    float y[6] = {r0.x, r0.y, r0.z, r1.x, r1.y, r1.z}; for (int i = 0; i < 6; i++) { const float *a = m + i * (i + 1) / 2; for (int e = 0; e < i; e++) y[i] -= a[e] * y[e]; y[i] *= a[i]; } for (int i = 5; i >= 0; i--) { for (int e = i + 1; e < 6; e++) y[i] -= m[e * (e + 1) / 2 + i] * y[e]; y[i] *= m[i * (i + 1) / 2 + i]; } x0 = F(y[0], y[1], y[2]); x1 = F(y[3], y[4], y[5]);
}
/// Erster Teil: Zellen und Verbindungen neu bestimmen, Loses abtrennen. Verändert die Welt, also nie gleichzeitig.
static void planen(int nr) {
    Koerper &k = K[nr]; Burg &b = *k.burg; b.mitKoenig = b.kn.empty(); b.erst = b.mitKoenig || b.anfang > 0;
    if (b.dreckig) { b.dreckig = false; graph(k); if (loesen(k)) { b.dreckig = false; graph(k); } b.geprueft = false; }
}
static bool zuTun(int nr) { Burg &b = *K[nr].burg; return !(b.geprueft && b.schub.empty()) && !b.kn.empty(); }
/// Zweiter Teil: Kräfte ausrechnen. Liest nur, schreibt nur in die eigene Burg, läuft für alle Burgen gleichzeitig. true = Ergebnis brauchbar.
static bool rechnen(int nr, float dt) {
    double anfang = jetzt(); Koerper &k = K[nr]; Burg &b = *k.burg; const bool erst = b.erst, mitKoenig = b.mitKoenig; int n = (int)b.kn.size(); size_t N = (size_t)n * 2;
    static std::vector<f3> f, r, z, p, q, x; static std::vector<f3> D; static std::vector<float> M; M.assign((size_t)n * 21, 0); for (int i = 0; i < n; i++) for (int e = 0; e < 6; e++) M[(size_t)i * 21 + (size_t)(e * (e + 3) / 2)] = 1e-3f; f.assign(N, F(0, 0, 0)); r.resize(N); z.resize(N); p.resize(N); q.resize(N); x.resize(N); D.assign(N, F(1e-3f, 1e-3f, 1e-3f));
    // Lasten: Gewicht, was darauf liegt, Stöße
    for (int i = 0; i < n; i++) { auto &kn = b.kn[i]; if (kn.anker) continue; f3 l = F(0, -kn.m * G, 0); int c = kn.zelle; int teil = b.erster[c + 1] - b.erster[c]; l += b.last[c] / (float)teil; f[i * 2] = l; }
    if (mitKoenig) for (f3 pl : k.plaetze) { b.anfang = 2; int cx = (int)(pl.x / 4), cy = (int)((pl.y - 1) / 4), cz = (int)(pl.z / 4); for (int e = 0; e < 16; e++) { int c = cx - 2 + (e & 3) + b.z.x * (cy + b.z.y * (cz - 2 + (e >> 2))); for (int i = b.erster[c]; i < b.erster[c + 1]; i++) f[i * 2].y -= 6000; } }     // der König samt Reserve
    for (auto &s : b.schub) { int cx = (int)(s.p.x / 4), cy = (int)(s.p.y / 4), cz = (int)(s.p.z / 4); int tr[64], nt = 0; for (int rr = 0; rr < 3 && !nt; rr++) for (int zz = cz - 1 - rr; zz <= cz + 1 + rr; zz++) for (int yy = cy - 1 - rr; yy <= cy + 1 + rr; yy++) for (int xx = cx - 1 - rr; xx <= cx + 1 + rr; xx++) { if (xx < 0 || yy < 0 || zz < 0 || xx >= b.z.x || yy >= b.z.y || zz >= b.z.z) continue; int c = xx + b.z.x * (yy + b.z.y * zz); for (int i = b.erster[c]; i < b.erster[c + 1]; i++) if (!b.kn[i].anker && nt < 64) tr[nt++] = i; }
        for (int i = 0; i < nt; i++) f[tr[i] * 2] += s.f / (float)nt; }
    for (auto &v : b.bd) { float A = dick(v.A); f3 s = steif(v.achse) * A; float kt = A * A / 12; for (int e = 0; e < 2; e++) { int i = e ? v.b : v.a; if (b.kn[i].anker) continue; f3 a = v.p - b.kn[i].c; D[i * 2] += s; D[i * 2 + 1] += F(s.y * a.z * a.z + s.z * a.y * a.y, s.x * a.z * a.z + s.z * a.x * a.x, s.x * a.y * a.y + s.y * a.x * a.x) + kt; block(&M[(size_t)i * 21], s, a, kt); } }
    for (int i = 0; i < n; i++) if (!b.kn[i].anker) zerlegen(&M[(size_t)i * 21]);
    auto vor = [&](const std::vector<f3> &in, std::vector<f3> &aus) { for (int i = 0; i < n; i++) if (b.kn[i].anker) aus[i * 2] = aus[i * 2 + 1] = F(0, 0, 0); else einsetzen(&M[(size_t)i * 21], in[i * 2], in[i * 2 + 1], aus[i * 2], aus[i * 2 + 1]); };
    auto mal = [&](const std::vector<f3> &in, std::vector<f3> &aus) { std::fill(aus.begin(), aus.end(), F(0, 0, 0));
        for (auto &v : b.bd) { f3 aa = v.p - b.kn[v.a].c, ab = v.p - b.kn[v.b].c; f3 s = steif(v.achse); f3 d = in[v.b * 2] + kr(in[v.b * 2 + 1], ab) - in[v.a * 2] - kr(in[v.a * 2 + 1], aa); float A = dick(v.A); f3 fo = d * s * A; f3 mo = (in[v.b * 2 + 1] - in[v.a * 2 + 1]) * (A * A / 12);
            aus[v.b * 2] += fo; aus[v.b * 2 + 1] += kr(ab, fo) + mo; aus[v.a * 2] -= fo; aus[v.a * 2 + 1] -= kr(aa, fo) + mo; }
        for (int i = 0; i < n; i++) if (b.kn[i].anker) aus[i * 2] = aus[i * 2 + 1] = F(0, 0, 0); };
    auto skal = [&](const std::vector<f3> &a, const std::vector<f3> &c) { double s = 0; for (size_t i = 0; i < N; i++) s += simd_dot(a[i], c[i]); return s; };
    for (int i = 0; i < n; i++) { bool an = b.kn[i].anker; x[i * 2] = an ? F(0, 0, 0) : F(b.u[i * 6], b.u[i * 6 + 1], b.u[i * 6 + 2]); x[i * 2 + 1] = an ? F(0, 0, 0) : F(b.u[i * 6 + 3], b.u[i * 6 + 4], b.u[i * 6 + 5]); }
    mal(x, q); double ff = 0; for (size_t i = 0; i < N; i++) { r[i] = f[i] - q[i]; ff += simd_dot(f[i], f[i] / D[i]); } for (int i = 0; i < n; i++) if (b.kn[i].anker) r[i * 2] = r[i * 2 + 1] = F(0, 0, 0);
    vor(r, z); p = z; double rz = skal(r, z); int maxi = erst ? 900 : 50, it = 0; double ziel = (erst ? 1e-7 : 3e-5) * (ff + 1e-9);
    for (; it < maxi && rz > ziel; it++) { if (!erst && (it & 7) == 7 && jetzt() - anfang > 4) break; mal(p, q); double pq = skal(p, q); if (pq <= 0) break; float al = (float)(rz / pq); for (size_t i = 0; i < N; i++) { x[i] += p[i] * al; r[i] -= q[i] * al; } vor(r, z); double neu = skal(r, z); float be = (float)(neu / rz); rz = neu; for (size_t i = 0; i < N; i++) p[i] = z[i] + p[i] * be; }
    for (int i = 0; i < n; i++) for (int j = 0; j < 3; j++) { b.u[i * 6 + j] = x[i * 2][j]; b.u[i * 6 + 3 + j] = x[i * 2 + 1][j]; }
    b.rest = (float)(rz / (ff + 1e-9)); for (auto &s : b.schub) s.t -= dt; b.schub.erase(std::remove_if(b.schub.begin(), b.schub.end(), [](const Schub &s) { return s.t <= 0; }), b.schub.end());
    if (b.rest > 2e-4f && b.warten++ < 16) return false; b.warten = 0; return true;      // sonst im nächsten Bild weiterrechnen
}
/// Dritter Teil: Was zu viel trägt, bricht. Verändert die Welt.
static void urteil(int nr, float dt) {
    Koerper &k = K[nr]; Burg &b = *k.burg; const bool erst = b.erst, mitKoenig = b.mitKoenig; auto x = [&](int i) { const float *u = &b.u[(size_t)(i / 2) * 6 + (i & 1) * 3]; return F(u[0], u[1], u[2]); };
    struct Z { float a; int i; }; static std::vector<Z> zu; zu.clear();
    for (int i = 0; i < (int)b.bd.size(); i++) { auto &v = b.bd[i]; auto &A = b.kn[v.a], &B = b.kn[v.b]; f3 d = x(v.b * 2) + kr(x(v.b * 2 + 1), v.p - B.c) - x(v.a * 2) - kr(x(v.a * 2 + 1), v.p - A.c); float dA = dick(v.A); f3 fo = d * steif(v.achse) * (dA / v.A); f3 mo = (x(v.b * 2 + 1) - x(v.a * 2 + 1)) * (dA * dA / 12);
        float s = fo[v.achse]; f3 t = fo; t[v.achse] = 0; float w3 = powf(v.A, 1.5f), dr = fabsf(mo[v.achse]) * 4.8f / w3; mo[v.achse] = 0; float bi = simd_length(mo) * 6 / w3, sch = simd_length(t) + dr;
        float hf = v.fest * Haerte * (K[nr].sorte >= 4 ? 1.8f : K[nr].sorte == 1 ? .55f : K[nr].sorte == 0 ? .7f : 1);   /* Pagode und Leuchtturm sind schlank, sonst fallen sie nach drei Treffern */
         float zug = std::min(A.zug, B.zug) * hf, druck = std::min(A.druck, B.druck) * hf, schub = std::min(A.schub, B.schub) * hf;
        float a = std::max(std::max((s + bi) / zug, (-s + bi * .5f) / druck), sch / (schub + .6f * std::max(0.f, -s))); if (erst) { if (a > .45f) { int c = A.zelle, e = B.zelle; b.fest[c] = std::max(b.fest[c], a / .45f); b.fest[e] = std::max(b.fest[e], a / .45f); } } else if (a > 1) zu.push_back({a, i}); }
    if (erst) { b.anfang--; b.dreckig = true; if (mitKoenig) tragwerk(nr, dt); return; }                                       // was von Anfang an stark belastet ist, wird verstärkt gebaut
    if (zu.empty()) { b.geprueft = true; return; }
    size_t m = std::min<size_t>(zu.size(), 9); std::partial_sort(zu.begin(), zu.begin() + (long)m, zu.end(), [](const Z &a, const Z &c) { return a.a > c.a; });
    i3 lo = {999, 999, 999}, hi = {-1, -1, -1}; const uint64_t vorn[3] = {X0, Y0, 0xffffull}; const int sh[3] = {3, 12, 48}; f3 mitte = F(0, 0, 0); float st = 0;
    for (size_t j = 0; j < m; j++) { auto &v = b.bd[zu[j].i]; uint64_t g = (b.kn[v.a].maske >> sh[v.achse]) & b.kn[v.b].maske & vorn[v.achse]; bool obere = b.kn[v.a].anker || (!b.kn[v.b].anker && zahl(Saat) < .5f); if (!obere) g <<= sh[v.achse]; int c = b.kn[obere ? v.b : v.a].zelle; int X = c % b.z.x * 4, Y = c / b.z.x % b.z.y * 4, ZZ = c / (b.z.x * b.z.y) * 4;
        for (; g; g &= g - 1) { int e = __builtin_ctzll(g); int vx = X + (e & 3), vy = Y + ((e >> 2) & 3), vz = ZZ + (e >> 4); uint8_t &w = Vox[idx(k, vx, vy, vz)]; if (!w || stoffe[w >> 3].anker) continue; if (zahl(Saat) < .5f) teilchen(welt(k, F(vx + .5f, vy + .5f, vz + .5f)), F(zahl(Saat) - .5f, zahl(Saat) * .4f - .3f, zahl(Saat) - .5f) * 9, .25f + .3f * zahl(Saat), 2 + 2 * zahl(Saat), w); w = 0;
            lo = {std::min(lo.x, vx), std::min(lo.y, vy), std::min(lo.z, vz)}; hi = {std::max(hi.x, vx + 1), std::max(hi.y, vy + 1), std::max(hi.z, vz + 1)}; }
        mitte += v.p; st += v.A; if (j < 3) quelle(welt(k, v.p), F(0, 1, 0), 2.2f, .22f, 0, 0); }
    if (hi.x < 0) { b.geprueft = true; return; }
    ereignis(E_KNACK, welt(k, mitte / (float)m), st, nr, k.wem, k.sorte); geaendert(nr, lo, hi);
}

void tragwerk(int nr, float dt) { planen(nr); if (zuTun(nr) && rechnen(nr, dt)) urteil(nr, dt); }
void tragwerke(const int *l, int n, float dt) {
    int a[16], m = 0; bool gut[16] = {}; for (int i = 0; i < n && m < 16; i++) { if (K[l[i]].burg->pause) continue; planen(l[i]); if (zuTun(l[i])) a[m++] = l[i]; } if (!m) return;
    for (int i = 0; i < m; i++) gut[i] = rechnen(a[i], dt);
    for (int i = 0; i < m; i++) if (gut[i]) urteil(a[i], dt);
}

// MARK: Löcher und Brüche
/// Loch mit Radius r: der Kern wird Staub, bis rb brechen ganze Steine heraus. arbeit = verbrauchte Energie.
int krater(int nr, f3 lp, float r, float rb, f3 stoss, float &arbeit, int wem) {
    Koerper *k = &K[nr]; int R = (int)ceilf(rb * 1.35f) + 2; i3 c = {(int)lp.x, (int)lp.y, (int)lp.z}, lo = {std::max(0, c.x - R), std::max(0, c.y - R), std::max(0, c.z - R)}, hi = {std::min(k->g.x, c.x + R + 1), std::min(k->g.y, c.y + R + 1), std::min(k->g.z, c.z + R + 1)}; if (lo.x >= hi.x || lo.y >= hi.y || lo.z >= hi.z) return 0;
    static std::vector<int32_t> marke; if (marke.size() < k->platz) marke.resize(k->platz); std::vector<uint64_t> namen; int n = 0; bool tot = false;
    for (int z = lo.z; z < hi.z; z++) for (int y = lo.y; y < hi.y; y++) for (int x = lo.x; x < hi.x; x++) { uint32_t o = (uint32_t)(x + k->g.x * (y + k->g.y * z)); marke[o] = 0; uint8_t m = Vox[k->ab + o]; if (!m) continue; int kl = m >> 3; f3 d = F(x + .5f, y + .5f, z + .5f) - lp; float e = simd_length(d);
        if (stoffe[kl].anker) { if (e < r && zahl(Saat) < .1f) teilchen(welt(*k, F(x + .5f, y + 1.f, z + .5f)), F(zahl(Saat) - .5f, zahl(Saat) * .9f, zahl(Saat) - .5f) * 16, .3f, 2, m); continue; }
        i3 zi = ziegel(kl, x, y, z, k->muster); float h = streuf(zi.x, zi.y, zi.z, 7); float g = r * (.82f + .3f * h); if (e < g) { marke[o] = 1; arbeit += stoffe[kl].zaeh; n++; tot = true; continue; }
        if (e < rb * (.55f + .75f * h)) { uint64_t key = (uint64_t)(uint16_t)zi.x | (uint64_t)(uint16_t)zi.y << 16 | (uint64_t)(uint16_t)zi.z << 32 | (uint64_t)kl << 48; int t = -1; for (size_t j = 0; j < namen.size(); j++) if (namen[j] == key) { t = (int)j; break; } if (t < 0) { t = (int)namen.size(); namen.push_back(key); } marke[o] = t + 2; arbeit += stoffe[kl].zaeh * .45f; n++; tot = true; } }
    if (!tot) return 0; f3 wp = welt(*k, lp); f3 vor = simd_length(stoss) > 1 ? simd_normalize(stoss) : F(0, 0, 0); float st = simd_length(stoss);
    for (int z = lo.z; z < hi.z; z++) for (int y = lo.y; y < hi.y; y++) for (int x = lo.x; x < hi.x; x++) { uint32_t o = (uint32_t)(x + k->g.x * (y + k->g.y * z)); if (marke[o] != 1) continue; uint8_t &m = Vox[k->ab + o]; if (zahl(Saat) < .55f) { f3 p = welt(*k, F(x + .5f, y + .5f, z + .5f)); f3 d = p - wp; teilchen(p, d * (2 + 3 * zahl(Saat)) + vor * st * (zahl(Saat) * .5f - .22f) + F(zahl(Saat) - .5f, zahl(Saat), zahl(Saat) - .5f) * 10, .22f + .4f * zahl(Saat), 1.5f + 3 * zahl(Saat), m); } m = 0; }
    for (size_t t = 0; t < namen.size(); t++) { int j = abspalten(K[nr], marke, (int)t + 2, lo, hi, true); k = &K[nr]; if (j >= 0) { f3 d = K[j].x - wp; float l = simd_length(d) + .1f; K[j].v += d / l * (4 + 9 * zahl(Saat)) * std::min(1.f, st / 40) + vor * st * (.1f + .22f * zahl(Saat)) + F(0, 3 * zahl(Saat), 0); K[j].w += F(zahl(Saat) - .5f, zahl(Saat) - .5f, zahl(Saat) - .5f) * 8; K[j].treffer = wem; } }
    geaendert(nr, lo, hi); wecke(wp - (float)R - 2, wp + (float)R + 2); return n;
}

/// Ein loser Körper zerbricht entlang der Fugen in mehrere Stücke.
void bruch(int nr, f3 lp, float energie, f3 richtung) {
    Koerper *k = &K[nr]; if (!k->da || k->fest || k->art != ART_BROCKEN || k->n < 8) return; (void)richtung;
    float fl = powf((float)k->n, 2.f / 3); int s = (int)klemm(1.6f + energie / (fl * 900), 2, k->n > 1200 ? 7 : k->n > 200 ? 5 : 3); f3 sam[8]; float nah = 2 + cbrtf((float)k->n) * .6f;
    if (k->rand.empty()) return;
    for (int i = 0; i < s; i++) { f3 b = F(0, 0, 0); for (int v = 0; v < 6; v++) { uint32_t o = k->rand[(size_t)(zahl(Saat) * (k->rand.size() - 1))]; b = F((o & 1023) + .5f, (o >> 10 & 1023) + .5f, (o >> 20) + .5f); if (i >= (s + 1) / 2 || simd_distance(b, lp) < nah) break; } sam[i] = b; }
    std::vector<int32_t> &marke = *new std::vector<int32_t>(k->platz, 0); std::vector<int32_t> &teil = *new std::vector<int32_t>(k->platz, 0);
    for (int z = 0; z < k->g.z; z++) for (int y = 0; y < k->g.y; y++) for (int x = 0; x < k->g.x; x++) { uint32_t o = (uint32_t)(x + k->g.x * (y + k->g.y * z)); uint8_t m = Vox[k->ab + o]; if (!m) continue; int kl = m >> 3; i3 zi = ziegel(kl, x, y, z, k->muster); f3 j = F(streuf(zi.x, zi.y, zi.z, 1) - .5f, streuf(zi.x, zi.y, zi.z, 2) - .5f, streuf(zi.x, zi.y, zi.z, 3) - .5f) * (kl == M_HOLZ ? 3.f : 5.f); f3 p = F(x + .5f, y + .5f, z + .5f) + j; int b = 0; float bd = 1e9f; for (int i = 0; i < s; i++) { float d = simd_distance_squared(p, sam[i]); if (d < bd) { bd = d; b = i; } } marke[o] = b + 1; }
    // zusammenhängende Teile suchen
    int n = 0; static std::vector<uint32_t> st; int dx[3] = {1, k->g.x, k->g.x * k->g.y}; std::vector<i3> L, H;
    for (uint32_t o = 0; o < (uint32_t)(k->g.x * k->g.y * k->g.z); o++) if (marke[o] && !teil[o]) { n++; st.clear(); st.push_back(o); teil[o] = n; int m = marke[o]; i3 lo = {999, 999, 999}, hi = {-1, -1, -1};
        while (!st.empty()) { uint32_t q = st.back(); st.pop_back(); int x = (int)q % k->g.x, y = (int)q / k->g.x % k->g.y, z = (int)q / (k->g.x * k->g.y); lo = {std::min(lo.x, x), std::min(lo.y, y), std::min(lo.z, z)}; hi = {std::max(hi.x, x + 1), std::max(hi.y, y + 1), std::max(hi.z, z + 1)}; for (int a = 0; a < 6; a++) { uint32_t w = a & 1 ? q - (uint32_t)dx[a >> 1] : q + (uint32_t)dx[a >> 1]; if (w < marke.size() && marke[w] == m && !teil[w]) { teil[w] = n; st.push_back(w); } } } L.push_back(lo); H.push_back(hi); }
    if (n > 1) { f3 mitte = k->x; float auf = std::min(7.f, sqrtf(energie / (k->m + 1)) * .35f); for (int i = 0; i < n; i++) { int j = abspalten(K[nr], teil, i + 1, L[i], H[i], false); if (j >= 0) { f3 d = K[j].x - mitte; K[j].v += d / (simd_length(d) + .5f) * auf * (.4f + .6f * zahl(Saat)); K[j].w += F(zahl(Saat) - .5f, zahl(Saat) - .5f, zahl(Saat) - .5f) * auf * .5f; } }
        quelle(welt(K[nr], lp), K[nr].v * .2f, 2 + cbrtf((float)K[nr].n) * .25f, .35f, 0, 0); ereignis(E_AUFPRALL, K[nr].x, energie, nr, -1, Vox[K[nr].ab + (K[nr].rand[0] & 1023) + (uint32_t)K[nr].g.x * ((K[nr].rand[0] >> 10 & 1023) + (uint32_t)K[nr].g.y * (K[nr].rand[0] >> 20))]); K[nr].wegdamit = true; }
    else k->bruchpause = .2f;
    delete &marke; delete &teil;
}

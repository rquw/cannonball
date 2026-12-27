// Berührungen zwischen Klotzkörpern finden und in vier Teilschritten lösen.
#include "Koerper.hpp"

float Schwere = 42; static const float G = 42; static const int TEIL = 4;
struct Alt { uint32_t paar; int np; uint32_t key[8]; f3 rel[8]; float jn[8], j1[8], j2[8]; };
static std::vector<Alt> alt; static std::vector<Beruehrung> B; static std::vector<int> aktiv, sorte;
int beruehrungen() { return (int)B.size(); }

static void finde(int ai, int bi, Beruehrung &c, float dt) {
    const Koerper &a = K[ai], &b = K[bi]; c.a = ai; c.b = bi; c.np = 0;
    qu qi = simd_conjugate(b.q); m3 M = simd_matrix3x3(simd_mul(qi, a.q)); f3 t = simd_act(qi, a.x - b.x) - simd_mul(M, a.com) + b.com, g = F(b.g) - .5f; f3 cx = M.columns[0], cy = M.columns[1], cz = M.columns[2]; f3 h = t + (cx + cy + cz) * .5f;
    float v = simd_length(a.v - b.v) + simd_length(a.w) * a.radius * .5f + simd_length(b.w) * std::min(b.radius, 12.f) * .5f, rand = std::min(1.f, .28f + v * dt); int sy = b.g.x, sz = b.g.x * b.g.y; const int8_t *S = Sdf + b.ab;
    struct Kand { f3 l, n; float s; uint32_t key; }; static std::vector<Kand> kd; kd.clear(); f3 mitteB = b.com;
    for (uint32_t r : a.rand) { f3 p = h + cx * (float)(r & 1023) + cy * (float)(r >> 10 & 1023) + cz * (float)(r >> 20); if (!(p.x > .5f && p.y > .5f && p.z > .5f && p.x < g.x && p.y < g.y && p.z < g.z)) continue;
        if (S[(int)p.x + sy * (int)p.y + sz * (int)p.z] > 78) continue; float s; f3 n; if (!tast(b, p, s, n)) continue; s -= .5f; if (s > rand) continue; float l = simd_length(n); if (l < .05f) { n = p - mitteB; l = simd_length(n) + 1e-4f; } kd.push_back({p, n / l, s, r}); }
    if (kd.empty()) return; int mx = a.n < 12 ? 4 : a.n < 60 ? 6 : 8; m3 R = simd_matrix3x3(b.q);
    static std::vector<float> nah; nah.assign(kd.size(), 1e9f); int w = 0; for (size_t i = 1; i < kd.size(); i++) if (kd[i].s < kd[w].s) w = (int)i;
    for (;;) { Kand &q = kd[w]; f3 n = simd_mul(R, q.n), p = b.x + simd_mul(R, q.l - b.com) - n * .5f; Punkt &u = c.p[c.np]; c.n[c.np] = n; u.ra = p - a.x; u.rb = p - b.x; u.rel = q.l; u.s0 = q.s; u.key = q.key; u.jn = u.j1 = u.j2 = 0; c.np++; if (c.np >= mx) break;
        float bd = 0; int bw = -1; for (size_t i = 0; i < kd.size(); i++) { float d = simd_distance_squared(kd[i].l, q.l) + 12 * simd_distance_squared(kd[i].n, q.n); nah[i] = std::min(nah[i], d); float g2 = nah[i] * (1 + std::max(0.f, -kd[i].s) * 2) * (kd[i].s > .3f ? .3f : 1.f); if (g2 > bd) { bd = g2; bw = (int)i; } } if (bw < 0 || nah[bw] < .8f) break; w = bw; }
}

void loese(float dt) {
    static std::vector<std::pair<int, int>> paare; paare.clear(); aktiv.clear(); sorte.clear();
    for (int i = 0; i < (int)K.size(); i++) { Koerper &k = K[i]; if (!k.da || k.art == ART_BALLON || k.gehalten) continue; if (!k.fest) grenzen(k); sorte.push_back(i); if (!k.fest && !k.schlaf) aktiv.push_back(i); }
    std::sort(sorte.begin(), sorte.end(), [](int a, int b) { return K[a].lo.x < K[b].lo.x; });
    for (size_t i = 0; i < sorte.size(); i++) { Koerper &a = K[sorte[i]]; for (size_t j = i + 1; j < sorte.size(); j++) { Koerper &b = K[sorte[j]]; if (b.lo.x > a.hi.x) break; bool ra = !a.fest && !a.schlaf, rb = !b.fest && !b.schlaf; if (!ra && !rb) continue; if (a.lo.y > b.hi.y || b.lo.y > a.hi.y || a.lo.z > b.hi.z || b.lo.z > a.hi.z) continue;
        int A = sorte[i], C = sorte[j]; if (a.fest || (!b.fest && b.rand.size() < a.rand.size())) std::swap(A, C); if (K[A].fest || K[A].scharf || K[C].scharf) continue; paare.push_back({A, C}); /* scharfe Kugeln behandelt kugeln() */ } }
    static std::vector<Beruehrung> roh; roh.resize(paare.size()); size_t np = paare.size();
    for (size_t i = 0; i < np; i++) finde(paare[i].first, paare[i].second, roh[i], dt);
    B.clear(); for (auto &c : roh) if (c.np) B.push_back(c);
    // Schlafende wecken, wenn etwas hart dagegen stößt
    for (auto &c : B) for (int s = 0; s < 2; s++) { Koerper &z = K[s ? c.a : c.b], &w = K[s ? c.b : c.a]; if (!z.schlaf || w.schlaf || w.fest) continue; float v = simd_length(w.v); if (v > 3.5f && w.m * v > z.m * 1.2f) { z.schlaf = false; z.ruhe = 0; aktiv.push_back(z.nr); } }
    for (int i : aktiv) { Koerper &k = K[i]; m3 R = simd_matrix3x3(k.q); k.Iw = simd_mul(simd_mul(R, k.Il), simd_transpose(R)); k.dp = F(0, 0, 0); k.dq = simd_quaternion(0.f, 0.f, 0.f, 1.f); }
    auto im = [](const Koerper &k) { return k.fest || k.schlaf ? 0.f : k.im; };
    for (auto &c : B) { Koerper &a = K[c.a], &b = K[c.b]; float ia = im(a), ib = im(b); uint32_t pk = (uint32_t)c.a << 16 | (uint32_t)c.b; auto it = std::lower_bound(alt.begin(), alt.end(), pk, [](const Alt &x, uint32_t y) { return x.paar < y; }); const Alt *al = it != alt.end() && it->paar == pk ? &*it : nullptr; uint32_t benutzt = 0;
        bool koenig = a.art == ART_KOENIG || b.art == ART_KOENIG, kugel = a.art == ART_KUGEL || b.art == ART_KUGEL; c.mu = koenig ? .9f : kugel ? .45f : .62f; c.hart = kugel ? .22f : koenig ? .1f : .08f;
        for (int i = 0; i < c.np; i++) { Punkt &p = c.p[i]; f3 n = c.n[i]; f3 t1 = simd_normalize(fabsf(n.x) > .6f ? F(n.y, -n.x, 0) : F(0, n.z, -n.y)), t2 = simd_cross(n, t1); c.t1[i] = t1; c.t2[i] = t2;
            auto k = [&](f3 d) { f3 x = simd_cross(p.ra, d), y = simd_cross(p.rb, d); return ia + ib + (ia > 0 ? simd_dot(x, simd_mul(a.Iw, x)) : 0) + (ib > 0 ? simd_dot(y, simd_mul(b.Iw, y)) : 0); }; float kn = k(n), kt = std::max(k(t1), k(t2)); p.mn = kn > 0 ? 1 / kn : 0; p.mt = kt > 0 ? 1 / kt : 0;
            p.vor = simd_dot(tempo(a, a.x + p.ra) - tempo(b, b.x + p.rb), n); p.s0 -= simd_dot(p.ra - p.rb, n);
            if (al) { int bj = -1; float bd = 1.3f; for (int j = 0; j < al->np; j++) { if (benutzt >> j & 1) continue; if (al->key[j] == p.key) { bj = j; break; } float d = simd_distance(al->rel[j], p.rel); if (d < bd) { bd = d; bj = j; } } if (bj >= 0) { benutzt |= 1u << bj; p.jn = al->jn[bj]; p.j1 = al->j1[bj]; p.j2 = al->j2[bj]; } } } }
    float h = dt / TEIL; if (h <= 0) return; float hz = std::min(30.f, .25f / h), ze = 10, om = 2 * (float)M_PI * hz, a1 = 2 * ze + h * om, a2 = h * om * a1, a3 = 1 / (1 + a2), br = om / a1, mc = a2 * a3, ic = a3;
    static std::vector<float> summe; summe.assign(B.size(), 0);
    auto stoss = [](Koerper &k, float m, f3 r, f3 j, float s) { k.v += j * (m * s); k.w += simd_mul(k.Iw, simd_cross(r, j)) * s; };
    auto runde = [&](bool weich) { for (auto &c : B) { Koerper &a = K[c.a], &b = K[c.b]; float ia = im(a), ib = im(b);
        for (int i = 0; i < c.np; i++) { Punkt &p = c.p[i]; f3 n = c.n[i], ra = ia > 0 ? simd_act(a.dq, p.ra) : p.ra, rb = ib > 0 ? simd_act(b.dq, p.rb) : p.rb; float s = p.s0 + simd_dot((ia > 0 ? a.dp : F(0, 0, 0)) + ra - (ib > 0 ? b.dp : F(0, 0, 0)) - rb, n); float bias = 0, m = 1, q = 0; if (s > 0) bias = s / h; else if (weich) { bias = std::max(br * s, -14.f); m = mc; q = ic; }
            f3 dv = a.v + simd_cross(a.w, ra) - b.v - simd_cross(b.w, rb); float vn = simd_dot(dv, n), j = -p.mn * m * (vn + bias) - q * p.jn, nj = std::max(p.jn + j, 0.f); j = nj - p.jn; p.jn = nj; f3 J = n * j; if (ia > 0) stoss(a, ia, ra, J, 1); if (ib > 0) stoss(b, ib, rb, J, -1);
            dv = a.v + simd_cross(a.w, ra) - b.v - simd_cross(b.w, rb); float v1 = simd_dot(dv, c.t1[i]), v2 = simd_dot(dv, c.t2[i]), n1 = p.j1 - p.mt * v1, n2 = p.j2 - p.mt * v2, l = sqrtf(n1 * n1 + n2 * n2), mx = c.mu * p.jn; if (l > mx) { float f = l > 0 ? mx / l : 0; n1 *= f; n2 *= f; } J = c.t1[i] * (n1 - p.j1) + c.t2[i] * (n2 - p.j2); p.j1 = n1; p.j2 = n2; if (ia > 0) stoss(a, ia, ra, J, 1); if (ib > 0) stoss(b, ib, rb, J, -1); } } };
    for (int t = 0; t < TEIL; t++) {
        for (int i : aktiv) { Koerper &k = K[i]; if (k.art != ART_BALLON && !k.geplant) k.v.y -= Schwere * h; float wl = simd_length(k.w); if (wl > 30) k.w *= 30 / wl; k.w *= 1 - .25f * h; k.v *= 1 - .02f * h; }
        for (auto &c : B) { Koerper &a = K[c.a], &b = K[c.b]; float ia = im(a), ib = im(b); for (int i = 0; i < c.np; i++) { Punkt &p = c.p[i]; if (p.jn == 0) { p.j1 = p.j2 = 0; continue; } f3 J = c.n[i] * p.jn + c.t1[i] * p.j1 + c.t2[i] * p.j2; if (ia > 0) stoss(a, ia, simd_act(a.dq, p.ra), J, 1); if (ib > 0) stoss(b, ib, simd_act(b.dq, p.rb), J, -1); } }
        runde(true);
        for (int i : aktiv) { Koerper &k = K[i]; k.dp += k.v * h; f3 w = k.w * h; qu d = simd_quaternion(w.x * .5f, w.y * .5f, w.z * .5f, 1.f); k.dq = simd_normalize(simd_mul(d, k.dq)); }
        runde(false); for (size_t i = 0; i < B.size(); i++) for (int j = 0; j < B[i].np; j++) summe[i] += B[i].p[j].jn;
    }
    for (auto &c : B) { Koerper &a = K[c.a], &b = K[c.b]; float ia = im(a), ib = im(b); for (int i = 0; i < c.np; i++) { Punkt &p = c.p[i]; if (p.vor > -7 || p.jn == 0) continue; f3 n = c.n[i], ra = simd_act(a.dq, p.ra), rb = ib > 0 ? simd_act(b.dq, p.rb) : p.rb; float vn = simd_dot(a.v + simd_cross(a.w, ra) - b.v - simd_cross(b.w, rb), n), j = -p.mn * (vn + c.hart * p.vor), nj = std::max(p.jn + j, 0.f); j = nj - p.jn; p.jn = nj; f3 J = n * j; if (ia > 0) stoss(a, ia, ra, J, 1); if (ib > 0) stoss(b, ib, rb, J, -1); } }
    for (int i : aktiv) { Koerper &k = K[i]; k.x += k.dp; k.q = simd_normalize(simd_mul(k.dq, k.q)); }
    // Lasten auf die Burgen, Aufprall
    for (auto &k : K) if (k.da && k.burg) { for (auto &l : k.burg->last) l *= .8f; }
    struct Schlag { int k; f3 l; float e; f3 r; }; static std::vector<Schlag> sl; sl.clear();
    for (size_t i = 0; i < B.size(); i++) { auto &c = B[i]; Koerper &a = K[c.a], &b = K[c.b]; float vor = 0; f3 ort = F(0, 0, 0); for (int j = 0; j < c.np; j++) { if (c.p[j].vor < vor) { vor = c.p[j].vor; ort = b.x + c.p[j].rb; }
            if (b.burg && c.p[j].jn > 0) { Punkt &p = c.p[j]; f3 f = simd_act(simd_conjugate(b.q), (c.n[j] * p.jn + c.t1[j] * p.j1 + c.t2[j] * p.j2) * (-1 / h)); f3 l = lokal(b, b.x + p.rb) - simd_act(simd_conjugate(b.q), c.n[j]) * .6f; int x = (int)(l.x / 4), y = (int)(l.y / 4), z = (int)(l.z / 4); Burg &u = *b.burg; if (x >= 0 && y >= 0 && z >= 0 && x < u.z.x && y < u.z.y && z < u.z.z && !u.last.empty()) u.last[(size_t)(x + u.z.x * (y + u.z.y * z))] += f * .2f; } }
        if (vor < -6 && summe[i] > 0) { float e = .5f * summe[i] * -vor; float ma = a.m, mb = b.fest ? 1e9f : b.m; if (e > 2500 || (a.art == ART_KOENIG && vor < -10)) { ereignis(a.art == ART_KOENIG ? E_KOENIG : E_AUFPRALL, ort, e, c.a, a.art == ART_KOENIG ? a.wem : -1, a.rand.empty() ? 0 : Vox[idx(a, (int)(a.rand[0] & 1023), (int)(a.rand[0] >> 10 & 1023), (int)(a.rand[0] >> 20))]); if (e > 9000) quelle(ort, F(0, 2, 0), std::min(6.f, 1.2f + cbrtf(e) * .035f), std::min(.55f, e * 6e-6f), 0, 0); }
            (void)ma; (void)mb; f3 r = c.n[0] * vor; if (a.art == ART_BROCKEN && a.bruchpause <= 0) sl.push_back({c.a, lokal(a, ort), e, r}); if (!b.fest && b.art == ART_BROCKEN && b.bruchpause <= 0) sl.push_back({c.b, lokal(b, ort), e, -r});
            if (b.fest && e > 60000 && a.art == ART_BROCKEN) sl.push_back({c.b, lokal(b, ort), e, r}); } }
    for (auto &k : K) if (k.da && k.burg) { Burg &u = *k.burg; float s = 0; for (auto &l : u.last) s += simd_length(l); if (fabsf(s - u.unruhe) > .02f * k.m * G * .1f + 4000) { u.unruhe = s; u.geprueft = false; } }
    std::sort(sl.begin(), sl.end(), [](const Schlag &x, const Schlag &y) { return x.e > y.e; }); int zu = 0;
    for (auto &s : sl) { Koerper &k = K[s.k]; if (!k.da || k.wegdamit) continue; if (k.fest) { float r = std::min(4.5f, cbrtf(s.e / 9000)); if (r > 1.6f) { float ar = 0; krater(s.k, s.l, r * .55f, r, F(0, 0, 0), ar, -1); } continue; }
        float fl = powf((float)k.n, 2.f / 3) * (k.holz > .5f ? 1500 : 620); if (s.e < fl || zu > 7) continue; if (k.n < 14) { if (s.e > fl * 3 && zahl(Saat) < .3f) { for (uint32_t r : k.rand) teilchen(welt(k, F((r & 1023) + .5f, (r >> 10 & 1023) + .5f, (r >> 20) + .5f)), k.v * .4f + F(zahl(Saat) - .5f, zahl(Saat), zahl(Saat) - .5f) * 8, .4f, 2, Vox[idx(k, (int)(r & 1023), (int)(r >> 10 & 1023), (int)(r >> 20))]); k.wegdamit = true; } continue; }
        zu++; bruch(s.k, s.l, s.e, s.r); }
    // Ruhe: Inseln aus Berührungen schlafen gemeinsam ein
    static std::vector<int> v; v.resize(K.size()); for (size_t i = 0; i < v.size(); i++) v[i] = (int)i; auto wz = [&](int i) { while (v[i] != i) { v[i] = v[v[i]]; i = v[i]; } return i; };
    for (auto &c : B) if (!K[c.a].fest && !K[c.b].fest && !K[c.a].schlaf && !K[c.b].schlaf) v[wz(c.a)] = wz(c.b);
    static std::vector<float> rz; rz.assign(K.size(), 1e9f); static std::vector<uint8_t> hat; hat.assign(K.size(), 0); for (auto &c : B) { hat[c.a] = 1; hat[c.b] = 1; }
    for (int i : aktiv) { Koerper &k = K[i]; if (!k.da) continue; bool still = hat[i] && simd_length_squared(k.v) < 2.2f && simd_length_squared(k.w) * std::min(k.radius * k.radius, 40.f) < 4.5f && k.nass < .05f && k.art != ART_KOENIG; k.ruhe = still ? k.ruhe + dt : 0; if (still) { k.v *= .97f; k.w *= .94f; } int r = wz(i); rz[r] = std::min(rz[r], k.ruhe); }
    for (int i : aktiv) { Koerper &k = K[i]; if (k.da && rz[wz(i)] > .5f) { k.schlaf = true; k.v = k.w = F(0, 0, 0); } }
    alt.clear(); for (auto &c : B) { Alt x; x.paar = (uint32_t)c.a << 16 | (uint32_t)c.b; x.np = c.np; for (int i = 0; i < c.np; i++) { x.key[i] = c.p[i].key; x.rel[i] = c.p[i].rel; x.jn[i] = c.p[i].jn; x.j1[i] = c.p[i].j1; x.j2[i] = c.p[i].j2; } alt.push_back(x); }
    std::sort(alt.begin(), alt.end(), [](const Alt &x, const Alt &y) { return x.paar < y.paar; });
}

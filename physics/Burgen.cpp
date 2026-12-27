// Baumeister: Inseln, sechs Arten von Burgen, der König, Kugeln und der Ballon.
#include "Koerper.hpp"

static const int GX = 72, GY = 96, GZ = 72, C = 36, MEER = 16, BODEN = 22;      // Meer bei y = 16, Boden der Burg bei y = 22

struct Bau {
    Koerper &k; int p; uint32_t s; bool moos = false;
    void setz(int x, int y, int z, int kl) {
        if (x < 1 || y < 1 || z < 1 || x >= k.g.x - 1 || y >= k.g.y - 1 || z >= k.g.z - 1) return; i3 b = ziegel(kl, x, y, z, k.muster); uint32_t h = streu(b.x, b.y, b.z, s + (uint32_t)kl); int sch = (int)(h % 6);
        if (moos && (kl == M_STEIN || kl == M_WEISS || kl == M_DUNKEL) && y < BODEN + 5 && streuf(x, y, z, 9) < .3f - (y - BODEN) * .06f) sch = 7; else if (streuf(x, y, z, 5) < .06f) sch = 6;
        Vox[idx(k, x, y, z)] = (uint8_t)(kl * 8 + sch);
    }
    void weg(int x, int y, int z) { if (drin(k, x, y, z) && !stoffe[Vox[idx(k, x, y, z)] >> 3].anker) Vox[idx(k, x, y, z)] = 0; }
    int hat(int x, int y, int z) { return drin(k, x, y, z) ? Vox[idx(k, x, y, z)] >> 3 : 0; }
    void kiste(int x0, int y0, int z0, int x1, int y1, int z1, int kl) { for (int z = z0; z <= z1; z++) for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) setz(x, y, z, kl); }
    void raus(int x0, int y0, int z0, int x1, int y1, int z1) { for (int z = z0; z <= z1; z++) for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) weg(x, y, z); }
    void hohl(int x0, int y0, int z0, int x1, int y1, int z1, int d, int kl) { for (int z = z0; z <= z1; z++) for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) if (x < x0 + d || x > x1 - d || z < z0 + d || z > z1 - d) setz(x, y, z, kl); }
    /// Rohr oder Scheibe um (cx, cz). Mitte liegt auf der Kante zwischen zwei Klötzen.
    void rund(float cx, float cz, float r, float innen, int y0, int y1, int kl) { for (int z = (int)(cz - r - 1); z <= cz + r + 1; z++) for (int x = (int)(cx - r - 1); x <= cx + r + 1; x++) { float d = hypotf(x + .5f - cx, z + .5f - cz); if (d < r && d >= innen) for (int y = y0; y <= y1; y++) setz(x, y, z, kl); } }
    void rundWeg(float cx, float cz, float r, int y0, int y1) { for (int z = (int)(cz - r - 1); z <= cz + r + 1; z++) for (int x = (int)(cx - r - 1); x <= cx + r + 1; x++) if (hypotf(x + .5f - cx, z + .5f - cz) < r) for (int y = y0; y <= y1; y++) weg(x, y, z); }
    void zinnen(int x0, int z0, int x1, int z1, int y, int kl, int h = 2) { for (int z = z0; z <= z1; z++) for (int x = x0; x <= x1; x++) if (x == x0 || x == x1 || z == z0 || z == z1) { int l = (x == x0 || x == x1) ? z - z0 : x - x0; setz(x, y, z, kl); if ((l + 1) % 4 < 2) for (int i = 1; i < h; i++) setz(x, y + i, z, kl); } }
    void rundzinnen(float cx, float cz, float r, int y, int kl, int h = 2) { int n = std::max(6, (int)(r * 6.3f / 4)); for (int z = (int)(cz - r - 1); z <= cz + r + 1; z++) for (int x = (int)(cx - r - 1); x <= cx + r + 1; x++) { float dx = x + .5f - cx, dz = z + .5f - cz, d = hypotf(dx, dz); if (d >= r || d < r - 1.2f) continue; setz(x, y, z, kl); float a = atan2f(dz, dx) / (2 * (float)M_PI) * n; if (a - floorf(a) < .55f) for (int i = 1; i < h; i++) setz(x, y + i, z, kl); } }
    void kegel(float cx, float cz, float r, int y0, int h, int kl) { for (int i = 0; i < h; i++) { float q = r * (1 - (float)i / h); rund(cx, cz, std::max(q, .8f), std::max(0.f, q - 2.2f), y0 + i, y0 + i, kl); } }
    void zelt(int x0, int z0, int x1, int z1, int y0, int kl) { for (int i = 0; x0 + i <= x1 - i && z0 + i <= z1 - i; i++) { int a = x0 + i, b = x1 - i, c = z0 + i, d = z1 - i; for (int z = c; z <= d; z++) for (int x = a; x <= b; x++) if (x < a + 2 || x > b - 2 || z < c + 2 || z > d - 2) { setz(x, y0 + i, z, kl); } } }
    void bogenX(int x0, int x1, int y0, int h, int z0, int z1) { float m = (x0 + x1 + 1) * .5f, r = (x1 - x0 + 1) * .5f; for (int x = x0; x <= x1; x++) { float d = (x + .5f - m) / r; int o = y0 + h + (int)(r * sqrtf(std::max(0.f, 1 - d * d))); for (int y = y0; y <= o; y++) for (int z = z0; z <= z1; z++) weg(x, y, z); } }
    void bogenZ(int z0, int z1, int y0, int h, int x0, int x1) { float m = (z0 + z1 + 1) * .5f, r = (z1 - z0 + 1) * .5f; for (int z = z0; z <= z1; z++) { float d = (z + .5f - m) / r; int o = y0 + h + (int)(r * sqrtf(std::max(0.f, 1 - d * d))); for (int y = y0; y <= o; y++) for (int x = x0; x <= x1; x++) weg(x, y, z); } }
    void fahne(int x, int y, int z, int h) { for (int i = 0; i < h; i++) setz(x, y + i, z, M_HOLZ); setz(x, y + h, z, M_GOLD); for (int i = 1; i <= 6; i++) for (int j = 0; j < 4; j++) if (i < 5 || j == 1 || j == 2) setz(x + i, y + h - 1 - j, z, M_FARBE0 + p); }
    void banner(int x, int y, int z, int dx, int dz, int l) { for (int i = 0; i < 4; i++) for (int j = 0; j < l; j++) if (j < l - 1 || i == 1 || i == 2) setz(x + (dx ? 0 : i), y - j, z + (dx ? i : 0), M_FARBE0 + p); (void)dz; }
    void licht(int x, int y, int z) { setz(x, y, z, M_LICHT); }

    // MARK: Insel
    void insel() {
        float ph[6]; for (auto &f : ph) f = zahl(s) * 6.28f;
        for (int z = 1; z < k.g.z - 1; z++) for (int x = 1; x < k.g.x - 1; x++) {
            float dx = x + .5f - C, dz = z + .5f - C, d = hypotf(dx, dz), a = atan2f(dz, dx); float rr = 26.5f + 1.9f * sinf(a * 2 + ph[0]) + 1.3f * sinf(a * 3 + ph[1]) + .8f * sinf(a * 7 + ph[2]);
            float t = d / rr, rau = 1.4f * sinf(x * .35f + ph[3]) * sinf(z * .31f + ph[4]) + .8f * streuf(x / 2, 0, z / 2, s); float h; if (t < .78f) h = BODEN; else h = BODEN - (t - .78f) / .22f * 6.5f + rau * std::min(1.f, (t - .78f) * 8); if (t > 1) h = MEER - 1 - (t - 1) * 46 + rau * 1.5f; int H = std::min(BODEN, (int)h); if (H < 1) continue;
            for (int y = std::max(1, H - 15); y <= H - 1; y++) setz(x, y, z, (y == H - 1 && t < .93f) ? M_GRAS : (y > MEER - 4 && y < MEER + 2 && t > .93f) ? M_SAND : M_FELS);
        }
    }
    void baum(int x, int z, int h) { int y = BODEN; while (y > MEER && !hat(x, y - 1, z)) y--; if (y <= MEER + 1 || hat(x, y, z)) return; for (int i = 0; i < h; i++) { setz(x, y + i, z, M_HOLZ); setz(x + 1, y + i, z, M_HOLZ); setz(x, y + i, z + 1, M_HOLZ); setz(x + 1, y + i, z + 1, M_HOLZ); } float r = 2.8f + zahl(s); for (int c = -4; c <= 4; c++) for (int b = -3; b <= 5; b++) for (int a = -4; a <= 4; a++) if (sqrtf((float)(a * a + c * c) + b * b * .8f) < r + streuf(a + x, b, c + z, s) * .9f) { if (!hat(x + a, y + h + b, z + c)) setz(x + a, y + h + b, z + c, M_LAUB); } }
    void gruen(int n, float r0) { for (int i = 0; i < n; i++) { float a = zahl(s) * 6.28f, r = r0 + zahl(s) * 3; int x = C + (int)(cosf(a) * r), z = C + (int)(sinf(a) * r); if (!hat(x, BODEN + 1, z) && !hat(x + 3, BODEN + 6, z) && !hat(x - 3, BODEN + 6, z)) baum(x, z, 3 + (int)(zahl(s) * 3)); } }

    // MARK: Burgen. Jede hat fünf Plätze für den König: 1 hinten links, 2 hinten rechts, 3 oben, 4 vorne links, 5 vorne rechts.
    void platz(float x, int y, float z) { k.plaetze.push_back(F(x, (float)y, z)); }
    /// Runder Turm mit offener Plattform. Oben ist innen genug Platz für einen König.
    void turm(float x, float z, float r, int h, int kl, int rand) {
        int B = BODEN; rund(x, z, r, r - 2.9f, B, B + h - 2, kl); rund(x, z, r + .9f, r - 3.4f, B + h - 2, B + h - 2, M_FARBE0 + p); rund(x, z, r + .9f, 0, B + h - 1, B + h - 1, rand); rundzinnen(x, z, r + .9f, B + h, kl);
        for (int y = B + 6; y < B + h - 6; y += 8) { rundWeg(x, z + r - 1, 1.1f, y, y + 3); rundWeg(x + (x < C ? -r + 1 : r - 1), z, 1.1f, y + 2, y + 5); }
        if (h > 12) { int zz = (int)(z + r); for (int i = 0; i < 4; i++) for (int j = 0; j < 6; j++) if (j < 5 || i == 1 || i == 2) setz((int)x - 2 + i, B + h - 3 - j, zz, M_FARBE0 + p); }
        platz(x, B + h, z);
    }
    void tuermchen(float x, float z, float r, int y, int h, int kl) { rund(x, z, r, 0, y, y + h - 1, kl); kegel(x, z, r + 1.1f, y + h, (int)(r * 2.6f), M_FARBE0 + p); setz((int)x, y + h + (int)(r * 2.6f), (int)z, M_GOLD); }
    void bergfried() {
        int B = BODEN; hohl(C - 18, B, C - 17, C + 17, B + 7, C + 16, 3, M_STEIN); zinnen(C - 18, C - 17, C + 17, C + 16, B + 8, M_STEIN); bogenX(C - 3, C + 2, B, 3, C + 14, C + 16); bogenX(C - 3, C + 2, B, 3, C - 17, C - 15);
        turm(C - 15, C - 14, 6.2f, 24, M_STEIN, M_DUNKEL); turm(C + 15, C - 14, 6.2f, 24, M_STEIN, M_DUNKEL);
        hohl(C - 8, B, C - 8, C + 7, B + 32, C + 7, 3, M_DUNKEL); for (int f = 1; f < 4; f++) kiste(C - 6, B + f * 9 - 1, C - 6, C + 5, B + f * 9, C + 5, M_HOLZ);
        bogenX(C - 2, C + 1, B, 3, C + 5, C + 7); for (int f = 0; f < 3; f++) { for (int e = -4; e <= 3; e += 7) { raus(C + e, B + 11 + f * 8, C - 8, C + e, B + 14 + f * 8, C + 7); raus(C - 8, B + 11 + f * 8, C + e, C + 7, B + 14 + f * 8, C + e); } }
        kiste(C - 10, B + 33, C - 10, C + 9, B + 34, C + 9, M_STEIN); zinnen(C - 10, C - 10, C + 9, C + 9, B + 35, M_STEIN, 3); banner(C - 2, B + 31, C + 8, 0, 1, 10); tuermchen(C - 8, C - 8, 2.6f, B + 35, 6, M_DUNKEL); tuermchen(C + 8, C - 8, 2.6f, B + 35, 6, M_DUNKEL); licht(C + 4, B + 6, C + 8); licht(C - 5, B + 6, C + 8);
        platz(C, B + 35, C + 1); turm(C - 15, C + 14, 6.2f, 14, M_STEIN, M_DUNKEL); turm(C + 15, C + 14, 6.2f, 14, M_STEIN, M_DUNKEL); fahne(C - 21, B + 24, C - 14, 11);
    }
    void zwillinge() {
        int B = BODEN; for (int i = -1; i < 2; i += 2) { float x = C + i * 14.5f, z = C - 8; rund(x, z, 7.6f, 4.6f, B, B + 36, M_STEIN); for (int f = 1; f < 4; f++) rund(x, z, 4.8f, 0, B + f * 9, B + f * 9 + 1, M_HOLZ); rund(x, z, 8.6f, 0, B + 37, B + 37, M_FARBE0 + p); rund(x, z, 8.6f, 0, B + 38, B + 38, M_DUNKEL); rundzinnen(x, z, 8.6f, B + 39, M_STEIN, 3); for (int f = 0; f < 3; f++) rundWeg(x, z + 7, 1.2f, B + 12 + f * 9, B + 15 + f * 9); tuermchen(x + i * 4.5f, z - 7.5f, 2.6f, B + 26, 19, M_STEIN); licht((int)x, B + 8, C); for (int a = 0; a < 4; a++) for (int j = 0; j < 9; j++) if (j < 8 || a == 1 || a == 2) setz((int)x - 2 + a, B + 35 - j, C, M_FARBE0 + p); }
        kiste(C - 8, B + 23, C - 14, C + 7, B + 25, C - 2, M_HOLZ); for (int z = -14; z <= -2; z += 12) kiste(C - 7, B + 26, C + z, C + 6, B + 27, C + z, M_HOLZ); for (int i = 0; i < 6; i++) for (int z = -13; z <= -3; z += 5) for (int d = 0; d < 2; d++) { setz(C - 8 + i, B + 17 + i + d, C + z, M_HOLZ); setz(C + 7 - i, B + 17 + i + d, C + z, M_HOLZ); }
        for (int i = 0; i < 6; i++) for (int j = 0; j < 7; j++) if (j < 6 || (i > 0 && i < 5)) setz(C - 3 + i, B + 25 - j, C - 1, M_FARBE0 + p);
        platz(C - 14.5f, B + 39, C - 8); platz(C + 14.5f, B + 39, C - 8); platz(C, B + 26, C - 8);
        turm(C - 14, C + 13, 6.4f, 12, M_DUNKEL, M_STEIN); turm(C + 14, C + 13, 6.4f, 12, M_DUNKEL, M_STEIN); kiste(C - 8, B, C + 10, C + 7, B + 9, C + 14, M_DUNKEL); bogenX(C - 3, C + 2, B, 3, C + 10, C + 14); zinnen(C - 7, C + 10, C + 6, C + 14, B + 10, M_STEIN); for (int s0 = -1; s0 < 2; s0 += 2) { int x = s0 < 0 ? C - 20 : C + 18; kiste(x, B, C, x + 1, B + 5, C + 8, M_DUNKEL); } licht(C - 4, B + 6, C + 15); licht(C + 3, B + 6, C + 15);
    }
    void gestell(int x, int z, int w, int h) {      // Holzplattform auf vier Pfählen
        int B = BODEN; for (int i = 0; i < 4; i++) { int a = i & 1 ? x + w - 3 : x - w, b = i & 2 ? z + w - 3 : z - w; kiste(a, B, b, a + 2, B + h - 3, b + 2, M_HOLZ); kiste(a - 1, B, b - 1, a + 3, B, b + 3, M_DUNKEL); }
        for (int y = B + 2; y + 7 < B + h; y += 9) for (int i = 0; i < 2 * w - 4 && i < 9; i++) for (int d = 0; d < 2; d++) { setz(x - w + 2 + i, y + i + d, z + w - 2, M_HOLZ); setz(x + w - 3 - i, y + i + d, z - w + 1, M_HOLZ); setz(x - w + 1, y + i + d, z + w - 3 - i, M_HOLZ); setz(x + w - 2, y + i + d, z - w + 2 + i, M_HOLZ); }
        kiste(x - w - 1, B + h - 2, z - w - 1, x + w, B + h - 1, z + w, M_HOLZ); for (int i = -w - 1; i <= w; i++) for (int e = 0; e < 2; e++) { int a = e ? w : -w - 1; for (int y = 0; y < 3; y++) if (y == 2 || (i + w + 1) % 4 == 0 || i == w) { int m = y == 2 ? M_FARBE0 + p : M_HOLZ; setz(x + i, B + h + y, z + a, m); setz(x + a, B + h + y, z + i, m); } }
        platz(x, B + h, z);
    }
    void pfahlburg() {
        int B = BODEN; gestell(C - 15, C - 14, 6, 25); gestell(C + 15, C - 14, 6, 25);
        for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { int x = C + i * 8 - 1, z = C - 1 + j * 8 - 1; kiste(x, B, z, x + 2, B + 15, z + 2, M_HOLZ); kiste(x - 1, B, z - 1, x + 3, B + 1, z + 3, M_DUNKEL); } for (int j = -1; j < 2; j++) for (int i = 0; i < 16; i++) { int h = i < 8 ? i : 15 - i; for (int d = 0; d < 2; d++) { setz(C - 8 + i, B + 6 + h + d, C - 1 + j * 8, M_HOLZ); setz(C + j * 8, B + 6 + h + d, C - 9 + i, M_HOLZ); } }
        kiste(C - 12, B + 16, C - 13, C + 11, B + 17, C + 10, M_HOLZ); for (int i = -12; i <= 11; i++) for (int y = 18; y < 21; y++) if (y == 20 || (i + 12) % 4 == 0 || i == 11) { setz(C + i, B + y, C + 10, M_HOLZ); setz(C - 12, B + y, C - 1 + i, M_HOLZ); setz(C + 11, B + y, C - 1 + i, M_HOLZ); }
        for (int i = 0; i < 4; i++) { int x = i & 1 ? C + 6 : C - 9, z = i & 2 ? C + 5 : C - 10; kiste(x, B + 18, z, x + 2, B + 30, z + 2, M_HOLZ); } hohl(C - 8, B + 18, C - 9, C + 7, B + 29, C + 6, 1, M_WEISS); raus(C - 3, B + 18, C + 6, C + 2, B + 25, C + 6); for (int e = -6; e < 6; e += 8) { raus(C + 7, B + 22, C + e, C + 7, B + 25, C + e + 2); raus(C - 8, B + 22, C + e, C - 8, B + 25, C + e + 2); }
        kiste(C - 10, B + 30, C - 11, C + 9, B + 31, C + 8, M_HOLZ); for (int i = 0; i < 4; i++) for (int z = C - 13 + i; z <= C + 10 - i; z++) for (int x = C - 12 + i; x <= C + 11 - i; x++) if (x < C - 9 + i || x > C + 8 - i || z < C - 10 + i || z > C + 7 - i) setz(x, B + 29 + i, z, M_FARBE0 + p);
        kiste(C - 8, B + 32, C - 9, C + 7, B + 33, C + 6, M_HOLZ); zinnen(C - 8, C - 9, C + 7, C + 6, B + 34, M_HOLZ, 3); fahne(C + 6, B + 34, C - 9, 12); licht(C - 10, B + 18, C + 9); licht(C + 9, B + 18, C + 9);
        platz(C, B + 34, C - 1); gestell(C - 15, C + 14, 6, 11); gestell(C + 15, C + 14, 6, 11);
    }
    void arkaden() {
        int B = BODEN; turm(C - 15.5f, C - 13, 6.2f, 27, M_WEISS, M_DUNKEL); turm(C + 15.5f, C - 13, 6.2f, 27, M_WEISS, M_DUNKEL);
        for (int e = 0; e < 3; e++) { int y = B + e * 13; float R = 17.5f - e * 3.9f, cz = C - 1; rund(C, cz, R, R - 3.4f, y, y + 10, e == 1 ? M_STEIN : M_WEISS); int n = 10 - e * 2; for (int i = 0; i < n; i++) { float a = (i + .5f) / n * 6.2832f; float b = 6.2832f * R / n * .29f; for (int z = 1; z < k.g.z - 1; z++) for (int x = 1; x < k.g.x - 1; x++) { float dx = x + .5f - C, dz = z + .5f - cz, d = hypotf(dx, dz); if (d > R + .5f || d < R - 5) continue; float w = atan2f(dz, dx) - a; w -= 6.2832f * roundf(w / 6.2832f); float q = fabsf(w * d); if (q < b) { int o = y + 4 + (int)(sqrtf(std::max(0.f, b * b - q * q))); for (int yy = y; yy <= o; yy++) weg(x, yy, z); } } }
            rund(C, cz, R + 1, e == 2 ? 0 : R - 6.2f, y + 11, y + 12, M_DUNKEL); if (e < 2) rundzinnen(C, cz, R + 1, y + 13, M_WEISS, 1); for (int i = 0; i < n; i++) { float a = i / (float)n * 6.2832f; int x = (int)(C + cosf(a) * (R + .4f)), z = (int)(cz + sinf(a) * (R + .4f)); for (int j = 0; j < 6; j++) setz(x, y + 9 - j, z, M_FARBE0 + p); } }
        rund(C, C - 1, 4.4f, 2.2f, B, B + 36, M_DUNKEL); rundzinnen(C, C - 1, 10.7f, B + 39, M_WEISS, 3); fahne(C + 5, B + 39, C - 9, 11); licht(C, B + 2, C + 6); licht(C, B + 2, C - 8);
        platz(C, B + 39, C - 1); turm(C - 14.5f, C + 14, 6.2f, 14, M_WEISS, M_DUNKEL); turm(C + 14.5f, C + 14, 6.2f, 14, M_WEISS, M_DUNKEL);
    }
    void dach(int cx, int cz, int w, int y) { for (int i = 0; i < 4; i++) { int o = w + 3 - i; for (int z = cz - o; z < cz + o; z++) for (int x = cx - o; x < cx + o; x++) { bool eck = (x < cx - o + 3 || x >= cx + o - 3) && (z < cz - o + 3 || z >= cz + o - 3) && i == 0; if (x < cx - o + 3 || x >= cx + o - 3 || z < cz - o + 3 || z >= cz + o - 3) { setz(x, y + i + (eck ? 1 : 0), z, M_FARBE0 + p); if (i == 1) setz(x, y, z, M_HOLZ); } } } }
    /// Stockwerke mit geschwungenen Dächern, gibt die Höhe der Terrasse zurück
    int stockwerke(int cx, int cz, int w0, int n, int y) {
        for (int e = 0; e < n; e++) { int w = w0 - e, h = 7; for (int i = -1; i < 2; i += 2) for (int j = -1; j < 2; j += 2) { int x = i < 0 ? cx - w : cx + w - 3, z = j < 0 ? cz - w : cz + w - 3; kiste(x, y, z, x + 2, y + h - 1, z + 2, M_HOLZ); }
            int b = w - 2; hohl(cx - b, y, cz - b, cx + b - 1, y + h - 1, cz + b - 1, 2, M_WEISS); raus(cx - 2, y, cz - b, cx + 1, y + 4, cz - b + 1); raus(cx - 2, y, cz + b - 2, cx + 1, y + 4, cz + b - 1); raus(cx - b, y, cz - 2, cx - b + 1, y + 4, cz + 1); raus(cx + b - 2, y, cz - 2, cx + b - 1, y + 4, cz + 1);
            dach(cx, cz, w, y + h); kiste(cx - w, y + h, cz - w, cx + w - 1, y + h + 1, cz + w - 1, M_HOLZ); licht(cx - w - 1, y + h - 1, cz + w); y += h + 2; }
        int w = w0 - n + 1; kiste(cx - w, y, cz - w, cx + w - 1, y + 1, cz + w - 1, M_HOLZ); zinnen(cx - w, cz - w, cx + w - 1, cz + w - 1, y + 2, M_HOLZ, 2); for (int i = 0; i < 4; i++) { int x = i & 1 ? cx + w - 1 : cx - w, z = i & 2 ? cz + w - 1 : cz - w; for (int j = 2; j < 5; j++) setz(x, y + j, z, M_GOLD); } return y + 2;
    }
    void pagode() {
        int B = BODEN; kiste(C - 20, B, C - 20, C + 19, B + 2, C + 19, M_DUNKEL); for (int i = 0; i < 3; i++) kiste(C - 3, B, C + 20 + i, C + 2, B + 2 - i, C + 20 + i, M_STEIN);
        platz(C - 15, stockwerke(C - 15, C - 13, 7, 2, B + 3), C - 13); platz(C + 15, stockwerke(C + 15, C - 13, 7, 2, B + 3), C - 13); int y = stockwerke(C, C - 1, 10, 4, B + 3); platz(C, y, C - 1); fahne(C + 5, y, C - 6, 10);
        platz(C - 15, stockwerke(C - 15, C + 13, 7, 1, B + 3), C + 13); platz(C + 15, stockwerke(C + 15, C + 13, 7, 1, B + 3), C + 13);
    }
    void leuchtturm() {
        int B = BODEN; int cz = C - 2; hohl(C - 21, B, C - 20, C - 9, B + 17, C - 8, 2, M_ZIEGEL); for (int e = 0; e < 2; e++) { raus(C - 17, B + 3 + e * 8, C - 9, C - 13, B + 6 + e * 8, C - 8); raus(C - 21, B + 3 + e * 8, C - 16, C - 20, B + 6 + e * 8, C - 12); } kiste(C - 19, B + 8, C - 18, C - 11, B + 8, C - 10, M_HOLZ); kiste(C - 22, B + 18, C - 21, C - 8, B + 18, C - 7, M_FARBE0 + p); kiste(C - 21, B + 19, C - 20, C - 9, B + 19, C - 8, M_DUNKEL); zinnen(C - 21, C - 20, C - 9, C - 8, B + 20, M_ZIEGEL); kiste(C - 21, B + 20, C - 20, C - 19, B + 26, C - 18, M_ZIEGEL); platz(C - 14.5f, B + 20, C - 13.5f);
        for (int i = 0; i < 4; i++) { int x = i & 1 ? C + 18 : C + 9, z = i & 2 ? C - 10 : C - 19; kiste(x, B, z, x + 2, B + 13, z + 2, M_HOLZ); } for (int i = 0; i < 9; i++) for (int d = 0; d < 2; d++) { setz(C + 11 + i, B + 3 + i + d, C - 8, M_HOLZ); setz(C + 20, B + 3 + i + d, C - 18 + i, M_HOLZ); } rund(C + 15, C - 13, 7.6f, 0, B + 14, B + 15, M_HOLZ); rund(C + 15, C - 13, 6.8f, 5.2f, B + 16, B + 25, M_HOLZ); rund(C + 15, C - 13, 7.2f, 5.2f, B + 18, B + 18, M_FARBE0 + p); rund(C + 15, C - 13, 7.2f, 5.2f, B + 23, B + 23, M_FARBE0 + p); rund(C + 15, C - 13, 7.4f, 0, B + 26, B + 27, M_HOLZ); rundzinnen(C + 15, C - 13, 7.4f, B + 28, M_HOLZ); platz(C + 15, B + 28, C - 13);
        for (int y = 0; y < 37; y++) { float r = 10.f - y * .085f - (y < 6 ? 0 : 1); rund(C, cz, r, r - 3.1f, B + y, B + y, y < 6 ? M_DUNKEL : (y - 6) / 7 & 1 ? M_FARBE0 + p : M_WEISS); } for (int f = 1; f < 4; f++) rund(C, cz, 6.f, 0, B + f * 9, B + f * 9 + 1, M_HOLZ);
        for (int f = 0; f < 4; f++) { float a = f * 2.2f; rundWeg(C + cosf(a) * 8, cz + sinf(a) * 8, 1.6f, B + 8 + f * 7, B + 11 + f * 7); } bogenX(C - 2, C + 1, B, 4, cz + 5, cz + 11); rund(C, cz, 9.6f, 0, B + 37, B + 38, M_DUNKEL); rundzinnen(C, cz, 9.6f, B + 39, M_DUNKEL, 2); for (int i = 0; i < 4; i++) { float a = (i + .5f) / 4.f * 6.2832f; for (int y = 32; y < 35; y++) setz((int)(C + cosf(a) * 7.2f), B + y, (int)(cz + sinf(a) * 7.2f), M_LICHT); } platz(C, B + 39, cz);
        for (int i = 0; i < 4; i++) { int x = i & 1 ? C - 11 : C - 21, z = i & 2 ? C + 18 : C + 8; kiste(x, B - 8, z, x + 2, B + 8, z + 2, M_HOLZ); } kiste(C - 22, B + 8, C + 7, C - 8, B + 9, C + 21, M_HOLZ); for (int i = 0; i < 15; i++) for (int y = 10; y < 13; y++) if (y == 12 || i % 4 == 0 || i == 14) { int m = y == 12 ? M_FARBE0 + p : M_HOLZ; setz(C - 22 + i, B + y, C + 21, m); setz(C - 22, B + y, C + 7 + i, m); setz(C - 8, B + y, C + 7 + i, m); setz(C - 22 + i, B + y, C + 7, m); } platz(C - 14.5f, B + 10, C + 14.5f);
        hohl(C + 8, B, C + 7, C + 21, B + 11, C + 20, 2, M_ZIEGEL); raus(C + 12, B, C + 19, C + 17, B + 7, C + 20); raus(C + 20, B + 4, C + 11, C + 21, B + 7, C + 15); kiste(C + 7, B + 12, C + 6, C + 22, B + 12, C + 21, M_FARBE0 + p); kiste(C + 8, B + 13, C + 7, C + 21, B + 13, C + 20, M_DUNKEL); zinnen(C + 8, C + 7, C + 21, C + 20, B + 14, M_ZIEGEL); licht(C + 11, B + 9, C + 21); licht(C + 18, B + 9, C + 21); platz(C + 15, B + 14, C + 14);
    }
};

static void lampenliste(Koerper &k) {
    for (int z = 0; z < k.g.z; z++) for (int y = 0; y < k.g.y; y++) for (int x = 0; x < k.g.x; x++) if (Vox[idx(k, x, y, z)] >> 3 == M_LICHT) { bool nah = false; for (uint32_t o : k.lampen) { int a = (int)o % k.g.x - x, b = (int)o / k.g.x % k.g.y - y, c = (int)o / (k.g.x * k.g.y) - z; if (a * a + b * b + c * c < 40) nah = true; } if (!nah && k.lampen.size() < 9) k.lampen.push_back(idx(k, x, y, z) - k.ab); }
}
int burgbau(int form, int farbe, uint32_t saat, f3 ort, float drehung) {
    int i = neu({GX, GY, GZ}, true); if (i < 0) return -1; Koerper &k = K[i]; k.art = ART_INSEL; k.wem = farbe; k.sorte = form; Bau b{k, farbe & 7, saat, true}; b.insel();
    switch (form) { case 0: b.bergfried(); break; case 1: b.zwillinge(); break; case 2: b.pfahlburg(); break; case 3: b.arkaden(); break; case 4: b.pagode(); break; default: b.leuchtturm(); }
    for (int z = 1; z < GZ - 1; z++) for (int x = 1; x < GX - 1; x++) if (int kl = b.hat(x, BODEN, z)) for (int y = BODEN - 1; y > 1 && !b.hat(x, y, z); y--) b.setz(x, y, z, kl == M_HOLZ ? M_HOLZ : M_DUNKEL);      // Fundament bis zum Fels
    b.gruen(form == 0 || form == 3 ? 3 : 5, 21.5f); k.com = F(C, MEER, C); k.x = k.x0 = ort; k.q = k.q0 = simd_quaternion(drehung, F(0, 1, 0)); k.thron = k.plaetze[2]; k.burg = new Burg(); fertig(i); lampenliste(k); tragwerk(i, 0); k.urform.assign(Vox + k.ab, Vox + k.ab + k.platz); return i;
}

// MARK: Figuren
template <class Bauen> static int figur(i3 g, int art, int wem, f3 ort, Bauen bau) {
    int i = neu({g.x + 2, g.y + 2, g.z + 2}, false); if (i < 0) return -1; Koerper &k = K[i]; k.art = art; k.wem = wem; Bau b{k, wem & 7, 1}; bau(b); k.com = F(k.g) * .5f; k.x = k.x0 = ort; fertig(i); k.x = k.x0 = ort; grenzen(k); return i;
}
extern "C" {
int k_burg(int form, int farbe, uint32_t saat, f3 ort, float dreh) { return burgbau(form, farbe, saat, ort, dreh); }
f3 k_thron(int i) { return welt(K[i], K[i].thron); }
/// Der König, o = Versatz in x und z
static void koenigBauen(Bau &b, int o) {
    float c = o + 5.5f; for (int y = 1; y <= 8; y++) { float r = y < 2 ? 4.4f : 4.2f - (y - 2) * .22f; b.rund(c, c, r, 0, y, y, y <= 1 ? M_WEISS : M_FARBE0 + b.p); } for (int z = 1; z < 10; z++) for (int x = 1; x < 10; x++) if (b.hat(o + x, 1, o + z) && (x * 2 + z * 3) % 5 == 0) b.setz(o + x, 1, o + z, M_SCHWARZ);
    b.kiste(o + 5, 1, o + 9, o + 5, 6, o + 9, M_WEISS); b.rund(c, c, 3.7f, 0, 7, 7, M_WEISS); b.rund(c, c, 3.6f, 0, 8, 11, M_HAUT); b.setz(o + 4, 10, o + 8, M_SCHWARZ); b.setz(o + 6, 10, o + 8, M_SCHWARZ); b.setz(o + 5, 9, o + 9, M_HAUT); b.kiste(o + 3, 7, o + 8, o + 7, 8, o + 8, M_WEISS); b.kiste(o + 4, 6, o + 9, o + 6, 8, o + 9, M_WEISS); b.setz(o + 3, 9, o + 8, M_WEISS); b.setz(o + 7, 9, o + 8, M_WEISS);
    b.rund(c, c, 3.7f, 0, 12, 12, M_GOLD); b.rund(c, c, 3.7f, 2.6f, 13, 13, M_GOLD); b.setz(o + 5, 12, o + 9, M_FARBE0 + b.p); for (int q = 0; q < 8; q += 2) { float a = q / 8.f * 6.2832f; b.setz((int)(c + cosf(a) * 3.2f), 14, (int)(c + sinf(a) * 3.2f), M_GOLD); b.setz((int)(c + cosf(a) * 3.2f), 13, (int)(c + sinf(a) * 3.2f), M_GOLD); }
}
int k_koenig(int farbe, f3 ort, float dreh) {
    int i = figur({9, 14, 9}, ART_KOENIG, farbe, ort + F(0, 7.2f, 0), [&](Bau &b) { koenigBauen(b, 0); });
    if (i >= 0) { Koerper &k = K[i]; k.q = k.q0 = simd_quaternion(dreh, F(0, 1, 0)); k.blick = dreh; grenzen(k); } return i;
}
/// Rausgeflogen: derselbe König im Schwimmreifen
int k_schwimmer(int farbe, f3 ort, float dreh) {
    int i = figur({19, 14, 19}, ART_KOENIG, farbe, ort, [&](Bau &b) { const float c = 10.5f; for (int z = 1; z <= 19; z++) for (int y = 1; y <= 9; y++) for (int x = 1; x <= 19; x++) { float dx = x + .5f - c, dz = z + .5f - c, d = hypotf(dx, dz) - 6.3f, h = y + .5f - 5.2f; if (d * d + h * h < 2.7f * 2.7f) b.setz(x, y, z, (int)floorf((atan2f(dz, dx) / 6.2832f + 1) * 8 + .5f) & 1 ? M_WEISS : M_FARBE0 + b.p); } koenigBauen(b, 5); });
    if (i >= 0) { Koerper &k = K[i]; k.dichteplus = (k.n * .40f - k.m) / k.n; masse(k); k.sorte = 1; k.q = k.q0 = simd_quaternion(dreh, F(0, 1, 0)); k.blick = dreh; grenzen(k); } return i;
}
int k_kugel(int art, int wem, f3 ort, f3 v) {
    float r = art == KUGEL_RIESE ? 4.6f : art == KUGEL_METEOR ? 4.1f : art == KUGEL_BOMBE ? 2.9f : 2.3f; int g = (int)ceilf(r * 2); if (!(g & 1)) g++; int kl = art == KUGEL_BOMBE ? M_BOMBE : art == KUGEL_FEUER ? M_GLUT : art == KUGEL_METEOR ? M_KOHLE : M_EISEN;
    int i = figur({g, g, g}, ART_KUGEL, wem, ort, [&](Bau &b) { float c = g * .5f + 1; for (int z = 1; z <= g; z++) for (int y = 1; y <= g; y++) for (int x = 1; x <= g; x++) { float d = simd_length(F(x + .5f - c, y + .5f - c, z + .5f - c)); if (d < r + .15f) b.setz(x, y, z, art == KUGEL_METEOR && streuf(x, y, z, 3) < .35f ? M_GLUT : (art == KUGEL_NORMAL || art == KUGEL_RIESE) && fabsf(y + .5f - c) > .8f ? M_FARBE0 + b.p : kl); } if (art == KUGEL_BOMBE) { b.setz((int)c, g, (int)c, M_GOLD); b.rund(c, c, r, r - 1, (int)c, (int)c, M_FARBE0 + b.p); } });
    if (i >= 0) { Koerper &k = K[i]; k.v = v; k.sorte = art; k.scharf = true; k.glut.clear(); float soll = art == KUGEL_RIESE ? 1900.f : art == KUGEL_METEOR ? 2100.f : art == KUGEL_BOMBE ? 420.f : art == KUGEL_FEUER ? 260.f : 430.f; k.dichteplus = (soll - k.m) / k.n; masse(k); k.radius = r; k.w = F(zahl(Saat) - .5f, zahl(Saat) - .5f, zahl(Saat) - .5f) * 6; } return i;
}
/// Boot mit Lafette. Das Rohr ist ein eigener Körper, damit es zielen kann.
int k_boot(int farbe, f3 ort) {
    int i = figur({15, 15, 27}, ART_BOOT, farbe, ort, [&](Bau &b) {
        for (int z = 1; z <= 27; z++) { float t = (z - 14) / 13.5f, w = 7.2f * sqrtf(std::max(0.f, 1 - powf(fabsf(t), 3.2f))); for (int y = 1; y <= 6; y++) { float q = w * (.62f + .38f * std::min(1.f, y / 4.f)); int tief = fabsf(t) > .8f ? 2 : 1; for (int x = 1; x <= 15; x++) { float d = fabsf(x + .5f - 8.5f); if (d > q || y < tief) continue; bool rand = d > q - 1.3f || z < 3 || z > 25; if (y <= 3 || rand) b.setz(x, y, z, y == 5 ? M_FARBE0 + b.p : M_HOLZ); } } }
        b.kiste(6, 4, 14, 10, 6, 20, M_DUNKEL); for (int s = 0; s < 2; s++) { int x = s ? 12 : 4; for (int z = -2; z <= 2; z++) for (int y = -2; y <= 2; y++) if (y * y + z * z <= 5) b.setz(x, 6 + y, 17 + z, y == 0 && z == 0 ? M_GOLD : M_HOLZ); }
        for (int y = 4; y <= 14; y++) b.setz(8, y, 3, M_HOLZ); b.setz(8, 15, 3, M_GOLD); for (int y = 10; y <= 13; y++) for (int x = 9; x <= 14; x++) if (x < 13 || y == 11 || y == 12) b.setz(x, y, 3, M_FARBE0 + b.p); }); if (i >= 0) K[i].gehalten = true; return i;
}
int k_rohr(int farbe, f3 ort) {
    int i = figur({7, 7, 17}, ART_BOOT, farbe, ort, [&](Bau &b) { for (int z = 1; z <= 17; z++) { float r = z < 3 ? 1.6f + z * .5f : z < 6 ? 3.3f : z > 15 ? 3.1f : 2.7f; b.rund(4.5f, 4.5f, 0, 0, 1, 1, M_EISEN); for (int y = 1; y <= 7; y++) for (int x = 1; x <= 7; x++) { float d = hypotf(x + .5f - 4.5f, y + .5f - 4.5f); if (d < r && !(z > 8 && d < 1.5f)) b.setz(x, y, z, z == 5 || z == 16 ? M_GOLD : z == 9 ? M_FARBE0 + b.p : M_EISEN); } } }); if (i >= 0) K[i].gehalten = true; return i;
}
int k_ballon(int farbe, f3 ort) {
    return figur({15, 26, 15}, ART_BALLON, farbe, ort, [&](Bau &b) { float c = 8.5f; for (int y = 9; y <= 26; y++) { float t = (y - 9) / 17.f, r = y < 13 ? 2.2f + (y - 9) * 1.1f : 7.4f * sqrtf(std::max(.02f, 1 - powf((t - .52f) / .5f, 2))); for (int z = 1; z <= 15; z++) for (int x = 1; x <= 15; x++) { float dx = x + .5f - c, dz = z + .5f - c, d = hypotf(dx, dz); if (d < r && d > r - 1.6f) { int st = (int)floorf((atan2f(dz, dx) / 6.2832f + 1) * 8); b.setz(x, y, z, st & 1 ? M_WEISS : M_ZIEGEL); } } }
        b.hohl(6, 1, 6, 10, 4, 10, 1, M_HOLZ); b.kiste(6, 1, 6, 10, 1, 10, M_HOLZ); b.kiste(7, 2, 7, 9, 5, 9, M_GOLD); for (int e = 0; e < 4; e++) b.kiste(e & 1 ? 10 : 6, 5, e & 2 ? 10 : 6, e & 1 ? 10 : 6, 9, e & 2 ? 10 : 6, M_HOLZ); });
}
}

// Gemeinsame Grundlagen der Physik.
#pragma once
#include "Kern.h"
#include <vector>
#include <map>
#include <algorithm>
#include <cmath>
#include <cstring>
#include <chrono>

typedef simd_float3 f3;
typedef simd_float3x3 m3;
typedef simd_quatf qu;
struct i3 { int x, y, z; };

static inline f3 F(float x, float y, float z) { return simd_make_float3(x, y, z); }
static inline f3 F(i3 a) { return F((float)a.x, (float)a.y, (float)a.z); }
static inline float zahl(uint32_t &s) { s = s * 1664525u + 1013904223u; return (float)((s >> 8) & 0xffff) / 65536.f; }      // 0 bis 1
static inline uint32_t streu(int x, int y, int z, uint32_t s = 0) {
    uint32_t h = (uint32_t)x * 374761393u + (uint32_t)y * 668265263u + (uint32_t)z * 2147483647u + s * 1274126177u;
    h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16);
}
static inline float streuf(int x, int y, int z, uint32_t s = 0) { return (float)(streu(x, y, z, s) & 0xffffff) / 16777216.f; }
static inline float klemm(float a, float b, float c) { return a < b ? b : (a > c ? c : a); }

struct Stoff { float dichte, zaeh, zug, druck, schub; bool brennt, anker; };
extern const Stoff stoffe[32];

/// Verwaltet Stücke eines großen Speichers. Freigegebenes wird erst nach ein paar Bildern wieder benutzt, die Grafik liest vielleicht noch.
struct Lager {
    std::map<uint32_t, uint32_t> frei; std::vector<std::pair<uint32_t, uint32_t>> bald[4]; uint32_t runde = 0;
    void start(uint32_t n) { frei.clear(); for (auto &b : bald) b.clear(); frei[0] = n; }
    uint32_t hol(uint32_t n) {
        n = (n + 63) & ~63u; auto best = frei.end();
        for (auto i = frei.begin(); i != frei.end(); ++i) if (i->second >= n && (best == frei.end() || i->second < best->second)) { best = i; if (i->second == n) break; }
        if (best == frei.end()) return UINT32_MAX;
        uint32_t o = best->first, l = best->second; frei.erase(best); if (l > n) frei[o + n] = l - n; return o;
    }
    void gib(uint32_t o, uint32_t n) { bald[runde & 3].push_back({o, (n + 63) & ~63u}); }
    void takt() {
        runde++;
        for (auto &p : bald[runde & 3]) {
            uint32_t o = p.first, l = p.second; auto n = frei.lower_bound(o);
            if (n != frei.end() && o + l == n->first) { l += n->second; n = frei.erase(n); }
            if (n != frei.begin()) { auto v = std::prev(n); if (v->first + v->second == o) { v->second += l; continue; } }
            frei[o] = l;
        }
        bald[runde & 3].clear();
    }
};

struct Netzstueck { bool da = false, neu = false; int koerper = -1; i3 lo, hi; uint32_t ab = 0, platz = 0, flaechen = 0; };

struct Knoten { int zelle; uint64_t maske; f3 c; float m, zug, druck, schub; bool anker; };
struct Band { int a, b; f3 p; int achse; float A, fest; };
struct Schub { f3 p, f; float t; };

struct Burg {                                   // Tragwerk einer Insel
    i3 z; bool dreckig = true, geprueft = false; int warten = 0;
    std::vector<Knoten> kn; std::vector<Band> bd; std::vector<float> u; std::vector<int> erster;      // erster Knoten je Zelle
    std::vector<f3> last; std::vector<float> fest; std::vector<Schub> schub; float rest = 1, unruhe = 0; int anfang = 0; bool erst = false, mitKoenig = false, pause = false;
};

struct Koerper {
    bool da = false, fest = false, schlaf = false; int art = 0, wem = -1, sorte = 0; int nr = 0;
    i3 g{0, 0, 0}; uint32_t ab = 0, platz = 0; int n = 0; float m = 0, im = 0; f3 com{}; m3 Il{}, Iw{};
    f3 x{}, v{}, w{}, x0{}; qu q{}, q0{}; f3 dp{}; qu dq{}; f3 lo{}, hi{};
    float ruhe = 0, alter = 0, nass = 0, radius = 0, blick = 0, bruchpause = 0, holz = 0, dichteplus = 0; i3 muster{0, 0, 0};
    std::vector<uint32_t> rand; std::vector<int> stuecke; std::vector<std::pair<uint32_t, float>> glut; Burg *burg = nullptr;
    int treffer = -1; bool scharf = false, platsch = false; bool wegdamit = false; f3 thron{}; std::vector<uint32_t> lampen;
    bool gehalten = false;                      // wird vom Spiel geführt, nicht von der Schwerkraft
    bool geplant = false; f3 p0{}, v0{}, ba{}; float flug = 0, dauer = 0;      // Kugel auf berechneter Bahn: p0 + v0 t + ba t²/2
    std::vector<f3> plaetze; std::vector<uint8_t> urform;                     // Verstecke des Königs, Burg im Neuzustand
};

struct Punkt { f3 ra, rb, rel; float s0, jn, j1, j2, mn, mt, vor; uint32_t key; };
struct Beruehrung { int a, b, np; f3 n[8]; f3 t1[8], t2[8]; Punkt p[8]; float mu, hart; };

extern float Haerte, Wucht, Loch;                // Stellschrauben: Festigkeit, Stoßkraft, Lochgröße
extern uint8_t *Vox; extern int8_t *Sdf; extern std::vector<Koerper> K; extern float Wasser; extern uint32_t Saat;
extern std::vector<KTeilchen> Teile; extern std::vector<KEreignis> Ereignisse; extern std::vector<KQuelle> Quellen; extern std::vector<KWelle> Wellen;

static inline uint32_t idx(const Koerper &k, int x, int y, int z) { return k.ab + (uint32_t)(x + k.g.x * (y + k.g.y * z)); }
static inline bool drin(const Koerper &k, int x, int y, int z) { return x >= 0 && y >= 0 && z >= 0 && x < k.g.x && y < k.g.y && z < k.g.z; }
static inline f3 welt(const Koerper &k, f3 l) { return k.x + simd_act(k.q, l - k.com); }
static inline f3 lokal(const Koerper &k, f3 p) { return simd_act(simd_conjugate(k.q), p - k.x) + k.com; }
static inline f3 tempo(const Koerper &k, f3 p) { return k.v + simd_cross(k.w, p - k.x); }

int neu(i3 g, bool fest);                       // leerer Körper mit Klotzspeicher
void loesche(int k);
void fertig(int k, bool ganz = true);           // Masse, Abstandsfeld, Rand, Netzstücke
void geaendert(int k, i3 lo, i3 hi);            // Klötze in diesem Bereich haben sich geändert
void masse(Koerper &k);
void grenzen(Koerper &k);
void teilchen(f3 p, f3 v, float r, float t, int mat);
void ereignis(int art, f3 p, float s, int k = -1, int wem = -1, int mat = 0, f3 r = F(0, 0, 0));
void quelle(f3 p, f3 v, float r, float staub, float rauch, float hitze);
void welle(f3 p, float r, float s);
void wecke(f3 lo, f3 hi);
int  abspalten(Koerper &src, const std::vector<int32_t> &marke, int welche, i3 lo, i3 hi, bool leeren);
bool tast(const Koerper &k, f3 l, float &s, f3 &n);

void tragwerke(const int *l, int n, float dt);  // Statik mehrerer Burgen gleichzeitig weiterrechnen
void tragwerk(int k, float dt);                 // Statik einer Burg weiterrechnen
void ruck(int k, f3 ort, f3 kraft, float dauer);
void bruch(int k, f3 lp, float energie, f3 richtung);
int  krater(int k, f3 lp, float r, float rb, f3 stoss, float &arbeit, int wem);    // Loch schlagen
i3   ziegel(int klasse, int x, int y, int z, i3 muster);
void loese(float dt);                           // Berührungen finden und lösen
int  burgbau(int form, int farbe, uint32_t saat, f3 ort, float drehung);
double jetzt();
void schmutz(uint32_t ab, uint32_t n);          // dieser Teil des Klotzspeichers muss neu auf die Grafikkarte

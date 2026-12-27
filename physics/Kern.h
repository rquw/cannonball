// Schnittstelle der Physik. Einheit: 1 = ein Klotz.
#pragma once
#include "simd.h"
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

// Ein Material ist Klasse * 8 + Schattierung.
enum {
    M_LUFT = 0, M_FELS, M_GRAS, M_STEIN, M_DUNKEL, M_HOLZ, M_SAND, M_GOLD, M_EISEN, M_GLUT, M_KOHLE, M_HAUT,
    M_SCHWARZ, M_WEISS, M_LICHT, M_ZIEGEL, M_FARBE0 = 16, M_BOMBE = 24, M_LAUB = 25, M_WASSER = 26, M_FUNKE = 27, M_GLAS = 28
};
enum { ART_BROCKEN = 0, ART_KOENIG, ART_KUGEL, ART_BALLON, ART_INSEL, ART_BOOT };
enum { KUGEL_NORMAL = 0, KUGEL_BOMBE, KUGEL_RIESE, KUGEL_FEUER, KUGEL_METEOR };
enum { E_TREFFER = 1, E_KNACK, E_AUFPRALL, E_PLATSCH, E_EXPLOSION, E_FEUER, E_KOENIG, E_BALLON, E_EINSTURZ };

typedef struct { simd_float3 p; simd_float3 v; float r; float t; uint32_t mat; uint32_t dreh; } KTeilchen;
typedef struct { simd_float3 p; simd_float3 r; float s; int art; int wem; int mat; } KEreignis;
typedef struct { simd_float3 p; simd_float3 v; float r, staub, rauch, hitze; } KQuelle;
typedef struct { float x, z, r, s; } KWelle;
typedef struct { uint8_t x, y, z, seite, b, h; uint16_t koerper; } KFlaeche;      // Rechteck auf einem Klotzkörper: Ecke, Richtung, Breite, Höhe
typedef struct { simd_float3 p, v, oben, vorn; int da; float ruhe; float nass; } KStand;

void k_start(uint32_t voxGroesse, uint32_t netzFlaechen);
void k_leeren(void);
void k_zufall(uint32_t s);
void k_wasser(float hoehe);
float k_wasserhoehe(void);

int  k_burg(int form, int farbe, uint32_t saat, simd_float3 ort, float drehung);     // Insel samt Burg, gibt den Körper zurück
simd_float3 k_thron(int burg);                                                       // wo der König steht
int  k_koenig(int farbe, simd_float3 ort, float drehung);
int  k_schwimmer(int farbe, simd_float3 ort, float drehung);                           // König im Schwimmreifen
int  k_kugel(int kugel, int wem, simd_float3 ort, simd_float3 tempo);
int  k_ballon(int farbe, simd_float3 ort);
int  k_boot(int farbe, simd_float3 ort);
int  k_rohr(int farbe, simd_float3 ort);
KFlaeche *k_netzspeicher(void);
void k_explosion(simd_float3 ort, float radius, float kraft, int wem);
void k_stoss(int koerper, simd_float3 dv);
void k_blick(int koenig, float winkel);
void k_weg(int koerper);
void k_heben(int burg, float dy);                                                    // Insel samt allem darauf verschieben (Auftauchen)
void k_setzen(int koerper, simd_float3 ort, simd_float3 tempo);
void k_dehnung(float f);
void k_spritz(simd_float3 ort, float r, float kraft, int zahl);                       // Wasser
void k_konfetti(simd_float3 ort, int farbe, int zahl);
KStand k_stand(int koerper);
int  k_treffer_von(int koerper);                                                     // wer hat zuletzt getroffen

void k_schritt(float dt);

void k_netze(void);                                // geänderte Netzstücke neu bauen
int k_teilchen(KTeilchen *aus, int max);
int k_ereignisse(KEreignis *aus, int max);
int k_quellen(KQuelle *aus, int max);
int k_wellen(KWelle *aus, int max);
int k_feuer(simd_float4 *aus, int max);            // Feuerstellen als Lichter: Ort, Stärke
int k_lampen(simd_float4 *aus, int max);           // Laternen, die noch hängen
int k_zahl(int was);                               // 0 Körper, 1 wach, 2 Berührungen, 3 Teilchen, 4 Klötze der Burgen
int k_kloetze(int koerper);
float k_dauer(int was);                            // Millisekunden je Teil, zum Messen
float k_hoehe(simd_float3 ort);                    // oberster Klotz an dieser Stelle (nur Inseln)
int k_frei(simd_float3 a, simd_float3 b);          // freie Sicht zwischen zwei Punkten (Inseln und größere Brocken)

#ifdef __cplusplus
}
#endif

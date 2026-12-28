/* Voz (SVOX Pico, español) y sonido (AAC) para la mini pantalla. PCM a 16 kHz, un canal. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "picoapi.h"
#include "voAAC.h"
#include "cmnMemory.h"
#define SALE(n) __attribute__((export_name(#n)))
static void *ta, *sg; static size_t nta, nsg;
FILE *voz_fopen(const char *n, const char *m) { return n[0] == 't' ? fmemopen(ta, nta, "rb") : n[0] == 's' ? fmemopen(sg, nsg, "rb") : NULL; }
static pico_System sis; static pico_Resource rta, rsg; static pico_Engine motor; static char *memoria;
SALE(pedir) void *pedir(size_t n) { return malloc(n); }
SALE(soltar) void soltar(void *p) { free(p); }
SALE(voz_abrir) int voz_abrir(void *a, size_t na, void *b, size_t nb) {
  ta = a; nta = na; sg = b; nsg = nb; char x[200], y[200]; int r;
  if (!(memoria = malloc(2500000))) return -1; if ((r = pico_initialize(memoria, 2500000, &sis))) return r;
  if ((r = pico_loadResource(sis, (pico_Char *)"ta.bin", &rta))) return r;
  if ((r = pico_loadResource(sis, (pico_Char *)"sg.bin", &rsg))) return r;
  pico_createVoiceDefinition(sis, (pico_Char *)"V"); pico_getResourceName(sis, rta, x); pico_getResourceName(sis, rsg, y);
  pico_addResourceToVoiceDefinition(sis, (pico_Char *)"V", (pico_Char *)x); pico_addResourceToVoiceDefinition(sis, (pico_Char *)"V", (pico_Char *)y);
  return pico_newEngine(sis, (pico_Char *)"V", &motor);
}
/* Escribe hasta «tope» muestras y devuelve cuántas. */
SALE(voz_decir) int voz_decir(char *t, short *sale, int tope) {
  int falta = strlen(t) + 1, n = 0; pico_Int16 metio, dio, tipo; short b[64]; int r = PICO_STEP_BUSY;
  while (falta > 0) {
    if (pico_putTextUtf8(motor, (pico_Char *)t, falta > 30000 ? 30000 : falta, &metio)) break; t += metio; falta -= metio;
    do { r = pico_getData(motor, b, sizeof b, &dio, &tipo); int k = dio / 2; if (k > tope - n) k = tope - n; memcpy(sale + n, b, k * 2); n += k; } while (r == PICO_STEP_BUSY && n < tope);
    if (n >= tope || r != PICO_STEP_IDLE) break;
  }
  if (r != PICO_STEP_IDLE) pico_resetEngine(motor, PICO_RESET_SOFT);
  return n;
}
static VO_AUDIO_CODECAPI api; static VO_MEM_OPERATOR mem; static VO_CODEC_INIT_USERDATA dato; static VO_HANDLE aac; static unsigned char aacs[8192];
SALE(son_abrir) int son_abrir(int hz, int bits) {
  if (aac) api.Uninit(aac); aac = 0; voGetAACEncAPI(&api);
  mem = (VO_MEM_OPERATOR){ cmnMemAlloc, cmnMemFree, cmnMemSet, cmnMemCopy, cmnMemCheck }; dato = (VO_CODEC_INIT_USERDATA){ VO_IMF_USERMEMOPERATOR, &mem };
  if (api.Init(&aac, VO_AUDIO_CodingAAC, &dato)) return -1; AACENC_PARAM p = { hz, bits, 1, 1 }; return api.SetParam(aac, VO_PID_AAC_ENCPARAM, &p);
}
SALE(son_salida) unsigned char *son_salida(void) { return aacs; }
/* 1024 muestras entran, un cuadro ADTS sale. */
SALE(son_cuadro) int son_cuadro(short *pcm) {
  VO_CODECBUFFER e = { 0 }, s = { 0 }; VO_AUDIO_OUTPUTINFO i; e.Buffer = (unsigned char *)pcm; e.Length = 2048; api.SetInputData(aac, &e);
  s.Buffer = aacs; s.Length = sizeof aacs; return api.GetOutputData(aac, &s, &i) ? -1 : (int)s.Length;
}

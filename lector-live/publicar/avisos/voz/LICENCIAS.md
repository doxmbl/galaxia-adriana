# De dónde sale cada archivo

La voz (`voz.wasm`, `ta.bin`, `sg.bin`) está en `web/motor`.

| Archivo | Qué es | Licencia |
| --- | --- | --- |
| `voz.wasm` | SVOX Pico (voz) y vo-aacenc 0.1.3 (sonido AAC), compilados con `compilar.sh`. Único cambio: Pico lee sus datos de la memoria | Apache 2.0 |
| `ta.bin`, `sg.bin` | Voz en español de SVOX Pico (`es-ES`), © 2008-2009 SVOX AG | Apache 2.0 |
| `imagen.wasm` | `dist/scalar.wasm` de h264-mp4-encoder 2.0.0, © 2020 Trevor Sundberg, con minih264 | MIT y CC0 |
| `letras.json`, `letras.bin`, `dibujos.bin` | Hechos con `dibujar.py` desde `web/letra` y `web/img` | Los de la página |

Apache 2.0: https://www.apache.org/licenses/LICENSE-2.0

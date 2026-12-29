#!/bin/bash
# Junta las reglas del lector en un solo módulo para el servidor de avisos. Uso: armar.sh carpeta
set -euo pipefail
# También trae la voz, que es la misma de la página.
W="$(cd "$(dirname "$0")/../../web" && pwd)"
{ cat "$W/datos.js"; echo; grep -v '^if (typeof module' "$W/nucleo.js"; grep -v '^if (typeof module' "$W/motor/hablador.js"; echo 'export { Nucleo, Hablador };'; } > "$1/nucleo.js"
cp "$W"/motor/voz.wasm "$W"/motor/*.bin "$1/voz/"

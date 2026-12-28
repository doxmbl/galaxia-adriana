#!/bin/bash
# Junta las reglas del lector en un solo módulo para el servidor de avisos. Uso: armar.sh carpeta
set -euo pipefail
W="$(cd "$(dirname "$0")/../../web" && pwd)"
{ cat "$W/datos.js"; echo; grep -v '^if (typeof module' "$W/nucleo.js"; echo 'export { Nucleo };'; } > "$1/nucleo.js"

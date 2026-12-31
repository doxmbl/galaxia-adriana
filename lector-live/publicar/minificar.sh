#!/bin/bash
# Minifica (y ofusca ligero) el JS y CSS de una COPIA de web/, para que al servirlo
# no se lea con "ver código fuente". No toca los archivos del repositorio: trabaja
# sobre la carpeta temporal que se sube. Uso: minificar.sh CARPETA
#
# Necesita esbuild. Si no está, la publicación sigue sin minificar (no falla),
# para que un entorno limpio pueda publicar igual. Para forzar una ruta: ESBUILD=...
set -euo pipefail
DIR="$1"
ESBUILD="${ESBUILD:-$(command -v esbuild || true)}"
if [ -z "$ESBUILD" ] || [ ! -x "$ESBUILD" ]; then
  echo "minificar: esbuild no encontrado; se sube el código sin minificar" >&2
  exit 0
fi
n=0
while IFS= read -r -d '' f; do
  if "$ESBUILD" "$f" --minify --legal-comments=none --charset=utf8 --log-level=error > "$f.min" 2>/dev/null; then
    mv "$f.min" "$f"; n=$((n + 1))
  else
    rm -f "$f.min"; echo "minificar: no se pudo con ${f#$DIR/}, se deja igual" >&2
  fi
done < <(find "$DIR" -type f \( -name '*.js' -o -name '*.css' \) -print0)
echo "minificar: $n archivos" >&2

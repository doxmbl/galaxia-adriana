#!/bin/bash
# Publica web/ en Cloudflare (R2 + Pages). Uso: publicar.sh [app.apk app-32.apk]
# Necesita CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID y wrangler en el PATH.
set -euo pipefail
cd "$(dirname "$0")/.."
API=https://api.cloudflare.com/client/v4/accounts/$CLOUDFLARE_ACCOUNT_ID
CUBO=doxeombl-apps PROYECTO=doxeombl-live
NOMBRE=$(sed -n 's/.*versionName = "\(.*\)"/\1/p' app/build.gradle.kts)
VERSION=$(find web -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -c1-12)
APP=doxeombl-$NOMBRE
export API CUBO VERSION

subir() {
  curl -sS -m 100 --retry 3 -o /dev/null -w '%{http_code}\n' -X PUT -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
    -H 'content-type: application/octet-stream' --data-binary @"$1" "$API/r2/buckets/$CUBO/objects/$2"
}
export -f subir
[ $# -eq 0 ] || { [ "$(subir "$1" "apk/$APP.apk")" = 200 ]; [ "$(subir "$2" "apk/$APP-32.apk")" = 200 ]; }
# La voz de España cambia de nombre si cambia, así que solo se sube una vez.
[ ! -f .voces/espana-1.onnx ] || [ "$(curl -sS -o /dev/null -w '%{http_code}' https://$PROYECTO.pages.dev/voz-espana-1 -I)" = 200 ] || [ "$(subir .voces/espana-1.onnx voces/espana-1.onnx)" = 200 ]
# Se cuentan los confirmados: un envío que muere sin responder también es un fallo.
TOTAL=$(find web -type f | wc -l)
# En las páginas, cada programa y cada estilo lleva la versión: el teléfono los guarda y la web abre sin preguntar por ellos.
P=$(mktemp -d); trap 'rm -rf "$P"' EXIT; cp -r web "$P/web"
# Se minifica la COPIA que se sube, no el repositorio: quien haga "ver código" en el
# navegador ve un amasijo, no el código limpio. Sin esbuild, se sube sin minificar.
bash publicar/minificar.sh "$P/web"
sed -i -E "s#(src|href)=\"([a-z/-]+\.(js|css))\"#\1=\"\2?v=$VERSION\"#g" "$P"/web/{index,lector,mini,manual,juegos/index}.html
cd "$P"
BIEN=$(find web -type f -printf '%P\n' | xargs -P 8 -I{} bash -c 'subir "web/$1" "web/$VERSION/$1"' _ {} | grep -c '^200$' || true)
[ "$BIEN" = "$TOTAL" ] || { echo "Subieron $BIEN de $TOTAL archivos; la página publicada no cambió"; exit 1; }
cd - >/dev/null

bash publicar/avisos/armar.sh "$PWD/publicar/avisos"
(cd publicar/avisos && wrangler deploy) >/dev/null
T=$(mktemp -d); trap 'rm -rf "$T" "$P"' EXIT
mkdir "$T/sitio"
sed "s/__VERSION__/$VERSION/; s/__APP__/$APP/" publicar/_worker.js > "$T/sitio/_worker.js"
cat > "$T/wrangler.toml" <<F
name = "$PROYECTO"
pages_build_output_dir = "sitio"
compatibility_date = "2026-12-01"
[[r2_buckets]]
binding = "APPS"
bucket_name = "$CUBO"
[ai]
binding = "AI"
[[durable_objects.bindings]]
name = "AVISOS"
class_name = "Avisos"
script_name = "doxeombl-avisos"
F
cd "$T" && wrangler pages deploy --branch main --commit-dirty=true --skip-caching
echo "Publicada $VERSION"

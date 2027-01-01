#!/usr/bin/env bash
# Firma fija del APK. El secreto DOCS_FIRMA tiene la forma «contraseña:almacén PKCS12 en base64».
#   firma.sh preparar  <carpeta>   deja el almacén en la carpeta y exporta las variables para Gradle (GITHUB_ENV)
#   firma.sh comprobar <apk>       falla si el APK no está firmado con la clave de android/firma.sha256
set -euo pipefail
cd "$(dirname "$0")/.."
case "${1:-}" in
  preparar)
    if [ -z "${DOCS_FIRMA:-}" ]; then
      echo "::warning::Falta el secreto DOCS_FIRMA: este APK lleva una firma de prueba y no podrá actualizar a otro ya instalado."
      exit 0
    fi
    secreto=$(printf %s "$DOCS_FIRMA" | tr -d '[:space:]')
    clave=${secreto%%:*}
    echo "::add-mask::$clave"
    umask 077
    if [ "$clave" = "$secreto" ] || ! printf %s "${secreto#*:}" | base64 -d > "$2/docs-firma.p12" 2>/dev/null \
      || ! keytool -list -keystore "$2/docs-firma.p12" -storetype PKCS12 -storepass "$clave" -alias docspropio > /dev/null 2>&1; then
      rm -f "$2/docs-firma.p12"
      echo "::error::El secreto DOCS_FIRMA está incompleto o mal copiado. Vuelve a pegar el contenido completo del archivo."
      exit 1
    fi
    { echo "DOCS_FIRMA_ARCHIVO=$2/docs-firma.p12"; echo "DOCS_FIRMA_CLAVE=$clave"; } >> "$GITHUB_ENV"
    echo "Firma fija lista." ;;
  comprobar)
    herramientas=$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)
    huella=$("$herramientas/apksigner" verify --print-certs "$2" | sed -n 's/.*certificate SHA-256 digest: //p' | head -1)
    if [ "$huella" != "$(cat android/firma.sha256)" ]; then
      echo "::error::El APK no está firmado con la clave de Docs Propio (huella: ${huella:-ninguna})."
      exit 1
    fi
    echo "Firmado con la clave fija de Docs Propio." ;;
  *) echo "uso: firma.sh preparar|comprobar <ruta>" >&2; exit 2 ;;
esac

# Docs Propio

App para el celular que **abre, edita, firma, traduce y convierte** documentos: PDF, Word, Excel, PowerPoint, CSV, imágenes y texto.
Todo se procesa dentro del teléfono: los archivos no se suben a ningún servidor y la app funciona sin conexión.

Hay dos formas de usarla (el mismo código):

- **App Android (APK)**, compilada con Capacitor.
- **Web instalable (PWA)**: se abre en el navegador y se añade a la pantalla de inicio (Android y iPhone).

## Qué hace

### Ver
| Formato | Visor |
|---|---|
| PDF | Páginas nítidas, búsqueda, índice, miniaturas, marcadores, modo noche, modo lectura, lectura en voz alta (web), PDF con contraseña; recuerda la última página |
| Word (.docx) | Diseño fiel de las páginas (fuentes, tablas, imágenes, encabezados), búsqueda |
| Excel (.xlsx, .xls, .ods), CSV, TSV | Cuadrícula con varias hojas, celdas combinadas, barra de fórmulas, búsqueda, suma y promedio de la columna |
| PowerPoint (.pptx) | Diapositivas con texto, formas, imágenes y tablas; notas del orador, presentación a pantalla completa |
| Imágenes, Markdown, HTML, JSON, TXT | Vista directa (el HTML se muestra aislado, sin scripts) |

**Zoom en todas partes:** pellizca, toca dos veces, usa los botones − y + o elige un nivel exacto. También funciona en los editores.

### Firmar
- Dibuja la firma con el dedo, escríbela (cinco letras manuscritas) o saca la tinta de una **foto** de tu firma en papel.
- Guarda hasta 12 firmas e iniciales en el teléfono.
- Colócala en el PDF, cámbiale el tamaño, gírala y cópiala en más páginas. También se puede insertar en un documento de Word.
- Sellos (Aprobado, Pagado, texto propio…), fecha de hoy y relleno de formularios PDF.

### Traducir sin internet
- **Español e inglés vienen dentro de la app Android**: funcionan sin conexión desde el primer uso. En la versión web se guardan la primera vez que traduces (unos 50 MB) y después tampoco hace falta internet.
- En Android se pueden descargar otros 19 idiomas (portugués, francés, italiano, alemán, catalán, gallego, euskera, chino, árabe, ruso…). Se descargan una sola vez, entre 30 y 75 MB cada uno.
- Traduce texto suelto o **documentos completos** (Word, PDF, PowerPoint, TXT, Markdown, HTML) y crea un Word o un PDF que conserva títulos, negritas, listas, tablas e imágenes.
- En Android, selecciona texto en cualquier app y elige **«Traducir sin internet»**.

### Escanear
Haz una foto de una hoja: la app busca los bordes, la endereza, quita las sombras y crea un PDF de varias páginas.

### Atajos
- **Inicio**: tus herramientas favoritas y búsqueda rápida de herramientas y archivos.
- **Android**: mantén pulsado el icono para Firmar, Escanear, Traducir o Unir. También aparece en **Compartir**.
- **Teclado**: pulsa `?` en cualquier pantalla para ver los suyos (Ctrl+K busca, F firma, Ctrl+S guarda…).

### Editar
- **Word**: editor con títulos, negrita/cursiva/subrayado, colores, listas, alineación, tablas, imágenes, enlaces, saltos de página, buscar y reemplazar. Guarda en .docx, PDF, HTML, Markdown o TXT.
- **Excel**: editar celdas, **fórmulas en español o inglés** (`=SUMA(A1:A5)`, `=SI(A1>10;"sí";"no")`, `=BUSCARV(...)`… unas 70 funciones), insertar y borrar filas o columnas, ordenar, varias hojas, deshacer. Guarda en .xlsx, .ods, CSV o PDF.
- **PDF**:
  - Firmar y anotar: texto, lápiz, resaltador, formas, flechas, sellos, fecha, tapar, imágenes, borrador, deshacer y rehacer.
  - Proteger con contraseña (AES de 256 bits) y quitarla si la sabes.
  - Recortar márgenes, varias páginas por hoja o folleto, invertir el orden y extraer las imágenes.
  - Organizar páginas: girar, borrar, mover, duplicar, insertar otro PDF, imágenes o páginas en blanco, y extraer páginas.
  - Unir y dividir.
  - Marca de agua y números de página.
  - Comprimir y editar las propiedades.
- **Texto, Markdown y JSON**: editor de texto con validación de JSON y vista previa de Markdown.

- **Plantillas**: carta, currículum, acta, informe, autorización, recibo, presupuesto, factura, gastos, tareas, horario y notas.

### Convertir (53 combinaciones)
| Desde | A |
|---|---|
| PDF | Word, Excel, PowerPoint, JPG, PNG, TXT, HTML |
| Word | PDF, Excel (tablas), JPG, PNG, TXT, HTML, Markdown |
| Excel | PDF, Word, CSV, JSON, HTML, TXT, XLSX, ODS |
| CSV | Excel, PDF, Word, JSON, HTML, ODS |
| PowerPoint | PDF, Word, JPG, PNG, TXT |
| Imágenes | PDF (varias en uno), Word, PowerPoint, JPG, PNG, WebP |
| TXT / Markdown / HTML | PDF, Word y entre ellos |
| JSON | Excel, CSV |

**PDF → Word** tiene dos modos:
- **Texto editable**: reconstruye párrafos, títulos, listas y tablas.
- **Diseño exacto**: cada página va como imagen, así que el aspecto es idéntico pero el texto no se puede editar.

**Word → PDF** también tiene dos:
- **Diseño original**: copia el aspecto de cada página.
- **Texto seleccionable**: un PDF liviano con texto real.

## Instalar en el celular

> Los botones **Run workflow** de GitHub (Release del APK y publicación web) aparecen cuando estos archivos están en la rama principal (`main`). Mientras tanto, el APK se compila solo con cada cambio y queda como artefacto.

### Android: APK
1. En GitHub, entra en **Actions → «Docs Propio · APK Android»**.
2. Abre la última ejecución con ✅ y descarga el artefacto **DocsPropio-apk**. Es un .zip que contiene `DocsPropio.apk`.
3. Para descargarlo directamente desde el celular, usa **Run workflow** y marca **«Publicar el APK en una Release»**. El APK aparecerá en **Releases**.
4. En el teléfono, abre `DocsPropio.apk` y permite «instalar apps de esta fuente».

La app aparece en **«Abrir con…»** para PDF, Word, Excel, PowerPoint, CSV, TXT y JSON. Los archivos guardados van a **Documentos/Docs Propio**. Desde la app también se puede **Compartir** el archivo con WhatsApp, el correo, etc.

### Web (Android o iPhone)
1. Activa una vez **Settings → Pages → Source: GitHub Actions**.
2. Ejecuta **Actions → «Docs Propio · Web (GitHub Pages)» → Run workflow**.
3. Abre la dirección que aparece y elige **«Añadir a pantalla de inicio»** («Instalar app» en Chrome). Después funciona sin conexión.

## Desarrollo

```bash
cd galaxia-docs
npm install
npm run dev        # servidor de desarrollo (http://localhost:5173)
npm run build      # versión final en dist/
npm run preview    # probar dist/
```

Android (requiere **Node 24** para la CLI de Capacitor, y Android Studio o el SDK de Android con Java 21):

```bash
npm run android:sync     # compila la web y la copia a android/
npx cap open android     # abrir en Android Studio
npm run android:apk      # o compilar el APK de depuración por consola
```

### Firma del APK
Android solo actualiza una app si la versión nueva lleva la misma firma. La clave **no está en el repositorio**: GitHub la recibe del secreto `DOCS_FIRMA` (**Settings → Secrets and variables → Actions**), con la forma `contraseña:almacén PKCS12 en base64` y el alias `docspropio`.

- `scripts/firma.sh` la prepara antes de compilar y comprueba después que el APK lleva la huella de `android/firma.sha256`, que es pública.
- Guarda una copia de la clave fuera de GitHub: los secretos no se pueden volver a leer, y sin ella no se puede actualizar la app instalada.

### Estructura
```
src/
  main.js            pestañas Inicio / Convertir / Herramientas, abrir archivos, recientes
  nav.js             pantallas apiladas y botón «atrás» (navegador y Android)
  save.js            guardar, descargar y compartir (web, Android y dentro de Claude)
  native-open.js     «Abrir con…» en Android
  formats.js         detección de formatos
  viewers/           visores (PDF, Word, Excel, PowerPoint, otros)
  editors/           editores (Word, Excel, texto, anotar PDF, organizar páginas)
  convert/           motor de conversión (matriz de rutas, PDF↔Word, raster, hojas)
  screens/           firmas, traductor, ajustes, búsqueda rápida, lectura
  tools/             herramientas (catálogo, PDF, escáner, formularios, plantillas)
  lib/               pdf.js, pdf-lib, fórmulas, hojas, render de .docx y .pptx
android/             proyecto nativo (Capacitor)
```

Librerías principales:

- **PDF:** pdf.js (ver y extraer), pdf-lib (editar), jsPDF y jspdf-autotable (crear).
- **Word:** docx-preview (ver), mammoth (leer para editar), docx (crear).
- **Excel:** SheetJS.
- **Ilustraciones** (`src/assets/`): generadas con ElevenLabs Creative; el icono es un dibujo vectorial propio.
- **Otras:** pptxgenjs, html2canvas, JSZip y marked.

**Traductor.** `scripts/traductor.mjs` se ejecuta antes de compilar: copia el motor [Bergamot](https://github.com/browsermt/bergamot-translator) (MPL-2.0) y descarga los modelos abiertos de Mozilla (unos 50 MB) comprobando su suma. Los modelos no están en el repositorio. Para incluir más idiomas dentro de la app: `TRADUCTOR_IDIOMAS=es,pt,fr npm run build`.

## Limitaciones conocidas
- La firma es la **imagen** de tu firma, como firmar un papel y escanearlo. No es una firma electrónica con certificado digital.
- La traducción es automática: revisa los textos importantes. El PDF traducido solo admite alfabeto latino; para chino, árabe, ruso, etc. crea un Word.
- «Tapar» y «Recortar márgenes» ocultan, no borran: el contenido sigue dentro del archivo. No los uses para esconder datos.
- La lectura en voz alta depende del navegador y no está disponible en la app Android.
- Sin el secreto `DOCS_FIRMA`, cada APK lleva una firma de prueba distinta y para actualizar hay que desinstalar la versión anterior, lo que borra las firmas y los recientes guardados en la app.
- Los formatos antiguos **.doc y .ppt** (Office 97-2003) no se pueden abrir. Los .xls sí.
- Al editar un .docx, algunos estilos complejos se simplifican: cuadros de texto, columnas, encabezados y pies.
- La vista de PowerPoint es simplificada: no hay animaciones, los gráficos se muestran como un marcador y algunas formas se ven distintas.
- No hay OCR: un PDF escaneado se puede convertir a imágenes o a Word en modo «Diseño exacto», pero su texto no se reconoce.
- Para modificar un PDF protegido hay que escribir su contraseña. La copia modificada queda sin ella.
- El paquete `xlsx` de npm (0.18.5) tiene avisos de seguridad conocidos al leer archivos maliciosos. La compilación de GitHub Actions instala la versión corregida (0.20.3) desde el CDN oficial de SheetJS. Para hacerlo en local: `npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.

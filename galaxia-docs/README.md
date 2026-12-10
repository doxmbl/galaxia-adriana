# Galaxia Docs

App para el celular que **abre, edita y convierte** documentos: PDF, Word, Excel, PowerPoint, CSV, imágenes y texto.
Todo se procesa dentro del teléfono: los archivos no se suben a ningún servidor y la app funciona sin conexión.

Hay dos formas de usarla (el mismo código):

- **App Android (APK)**, compilada con Capacitor.
- **Web instalable (PWA)**: se abre en el navegador y se añade a la pantalla de inicio (Android y iPhone).

## Qué hace

### Ver
| Formato | Visor |
|---|---|
| PDF | Páginas nítidas, zoom con dos dedos o doble toque, búsqueda de texto, ir a página, texto seleccionable, PDF con contraseña |
| Word (.docx) | Diseño fiel de las páginas (fuentes, tablas, imágenes, encabezados), zoom |
| Excel (.xlsx, .xls, .ods), CSV, TSV | Cuadrícula con varias hojas, celdas combinadas, barra de fórmulas |
| PowerPoint (.pptx) | Diapositivas con texto, formas, imágenes y tablas; notas del orador |
| Imágenes, Markdown, HTML, JSON, TXT | Vista directa (el HTML se muestra aislado, sin scripts) |

### Editar
- **Word**: editor con títulos, negrita/cursiva/subrayado, colores, listas, alineación, tablas, imágenes, enlaces, saltos de página, buscar y reemplazar. Guarda en .docx, PDF, HTML, Markdown o TXT.
- **Excel**: editar celdas, **fórmulas en español o inglés** (`=SUMA(A1:A5)`, `=SI(A1>10;"sí";"no")`, `=BUSCARV(...)`… unas 70 funciones), insertar y borrar filas o columnas, ordenar, varias hojas, deshacer. Guarda en .xlsx, .ods, CSV o PDF.
- **PDF**:
  - Firmar y anotar: texto, lápiz, resaltador, rectángulos, tapar, imágenes y firma (la firma queda guardada para la próxima vez).
  - Organizar páginas: girar, borrar, mover, duplicar, insertar otro PDF, imágenes o páginas en blanco, y extraer páginas.
  - Unir y dividir.
  - Marca de agua y números de página.
  - Comprimir y editar las propiedades.
- **Texto, Markdown y JSON**: editor de texto con validación de JSON y vista previa de Markdown.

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
1. En GitHub, entra en **Actions → «Galaxia Docs · APK Android»**.
2. Abre la última ejecución con ✅ y descarga el artefacto **GalaxiaDocs-apk**. Es un .zip que contiene `GalaxiaDocs.apk`.
3. Para descargarlo directamente desde el celular, usa **Run workflow** y marca **«Publicar el APK en una Release»**. El APK aparecerá en **Releases**.
4. En el teléfono, abre `GalaxiaDocs.apk` y permite «instalar apps de esta fuente».

La app aparece en **«Abrir con…»** para PDF, Word, Excel, PowerPoint, CSV, TXT y JSON. Los archivos guardados van a **Documentos/Galaxia Docs**. Desde la app también se puede **Compartir** el archivo con WhatsApp, el correo, etc.

### Web (Android o iPhone)
1. Activa una vez **Settings → Pages → Source: GitHub Actions**.
2. Ejecuta **Actions → «Galaxia Docs · Web (GitHub Pages)» → Run workflow**.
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
  tools/             herramientas PDF (unir, dividir, marca de agua, numerar, comprimir…)
  lib/               pdf.js, pdf-lib, fórmulas, hojas, render de .docx y .pptx
android/             proyecto nativo (Capacitor)
```

Librerías principales:

- **PDF:** pdf.js (ver y extraer), pdf-lib (editar), jsPDF y jspdf-autotable (crear).
- **Word:** docx-preview (ver), mammoth (leer para editar), docx (crear).
- **Excel:** SheetJS.
- **Otras:** pptxgenjs, html2canvas, JSZip y marked.

## Limitaciones conocidas
- Los formatos antiguos **.doc y .ppt** (Office 97-2003) no se pueden abrir. Los .xls sí.
- Al editar un .docx, algunos estilos complejos se simplifican: cuadros de texto, columnas, encabezados y pies.
- La vista de PowerPoint es simplificada: no hay animaciones, los gráficos se muestran como un marcador y algunas formas se ven distintas.
- No hay OCR: un PDF escaneado se puede convertir a imágenes o a Word en modo «Diseño exacto», pero su texto no se reconoce.
- Los PDF protegidos con contraseña se pueden ver, pero no modificar.
- El paquete `xlsx` de npm (0.18.5) tiene avisos de seguridad conocidos al leer archivos maliciosos. La compilación de GitHub Actions instala la versión corregida (0.20.3) desde el CDN oficial de SheetJS. Para hacerlo en local: `npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.

// Catálogo de herramientas: lo usan Inicio (atajos), Herramientas y la búsqueda rápida.
const C = { pdf: 'var(--c-pdf)', word: 'var(--c-word)', excel: 'var(--c-excel)', ppt: 'var(--c-ppt)', img: 'var(--c-img)', txt: 'var(--c-txt)', conv: 'var(--c-conv)' };

// [id, título, nombre corto, descripción, icono, color, palabras para buscar]
const T = (id, title, short, sub, icon, color, words = '') => ({ id, title, short, sub, icon, color, words, dark: color === C.ppt });

export const GROUPS = [
  { title: 'Firmar y rellenar', items: [
    T('pdf-sign', 'Firmar PDF', 'Firmar', 'Con el dedo, escrita o desde una foto', 'signature', C.word, 'firma rubrica iniciales contrato'),
    T('pdf-annotate', 'Anotar PDF', 'Anotar', 'Texto, lápiz, resaltador, formas y sellos', 'pen', C.pdf, 'subrayar dibujar comentar editar tapar'),
    T('pdf-form', 'Rellenar formulario', 'Formulario', 'Escribe en los campos de un PDF', 'form', C.excel, 'campos casillas solicitud'),
    T('signatures', 'Mis firmas', 'Mis firmas', 'Crea y guarda varias firmas e iniciales', 'user', C.conv, 'rubrica iniciales guardar'),
  ] },
  { title: 'Páginas', items: [
    T('scan', 'Escanear a PDF', 'Escanear', 'Foto con recorte y filtro de documento', 'camera', C.img, 'camara foto escaner documento enderezar'),
    T('pdf-merge', 'Unir PDF', 'Unir', 'Combina varios PDF e imágenes', 'merge', C.pdf, 'juntar combinar'),
    T('pdf-split', 'Dividir PDF', 'Dividir', 'Por rangos, cada N páginas o por página', 'split', C.ppt, 'separar extraer cortar'),
    T('pdf-organize', 'Organizar páginas', 'Páginas', 'Girar, borrar, mover, duplicar e insertar', 'pages', C.excel, 'rotar ordenar eliminar'),
    T('pdf-crop', 'Recortar márgenes', 'Recortar', 'Quita bordes para leer mejor en el teléfono', 'crop', C.conv, 'bordes blanco margen'),
    T('pdf-nup', 'Varias páginas por hoja', '2 por hoja', '2, 4 o 6 páginas en cada hoja', 'nup', C.word, 'imprimir ahorrar papel folleto'),
    T('pdf-reverse', 'Invertir el orden', 'Invertir', 'La última página pasa a ser la primera', 'swap', C.txt, 'orden reves'),
  ] },
  { title: 'Acabado y seguridad', items: [
    T('pdf-protect', 'Proteger con contraseña', 'Proteger', 'Cifrado AES de 256 bits', 'lock', C.pdf, 'clave cifrar seguridad bloquear'),
    T('pdf-unlock', 'Quitar contraseña', 'Desbloquear', 'Guarda una copia sin clave (hay que saberla)', 'unlock', C.excel, 'clave desproteger abrir'),
    T('pdf-compress', 'Comprimir PDF', 'Comprimir', 'Reduce el tamaño para enviarlo', 'compress', C.word, 'reducir peso correo whatsapp'),
    T('pdf-watermark', 'Marca de agua', 'Marca', 'Texto en diagonal, centro o pie', 'droplet', C.img, 'sello confidencial'),
    T('pdf-numbers', 'Numerar páginas', 'Numerar', 'Página 1 de N, en la posición que elijas', 'hash', C.conv, 'numeros pie'),
    T('pdf-props', 'Propiedades del PDF', 'Propiedades', 'Título, autor y palabras clave', 'info', C.txt, 'metadatos'),
  ] },
  { title: 'Traducir', items: [
    T('translate', 'Traductor', 'Traducir', 'Texto entre español, inglés y más, sin internet', 'translate', C.excel, 'idioma ingles español frances portugues traduccion'),
    T('translate-doc', 'Traducir documento', 'Traducir doc', 'Word, PDF o PowerPoint completos', 'book', C.word, 'idioma ingles español pdf word'),
  ] },
  { title: 'Convertir', items: [
    T('convert', 'Convertir', 'Convertir', 'Todas las combinaciones de formatos', 'convert', C.conv, 'cambiar formato'),
    T('pdf-to-word', 'PDF a Word', 'PDF a Word', 'Texto editable o diseño exacto', 'doc', C.word, 'docx'),
    T('word-to-pdf', 'Word a PDF', 'Word a PDF', 'Conserva el diseño de las páginas', 'file', C.pdf, 'docx'),
    T('pdf-to-excel', 'PDF a Excel', 'PDF a Excel', 'Reconstruye tablas', 'sheet', C.excel, 'xlsx tabla'),
    T('excel-to-pdf', 'Excel a PDF', 'Excel a PDF', 'Tablas listas para imprimir', 'file', C.pdf, 'xlsx'),
    T('images-to-pdf', 'Imágenes a PDF', 'Fotos a PDF', 'Fotos, escaneos y capturas', 'image', C.img, 'jpg png foto'),
    T('pdf-to-images', 'PDF a imágenes', 'PDF a fotos', 'JPG o PNG por página', 'image', C.img, 'jpg png'),
    T('pdf-extract-images', 'Extraer imágenes', 'Extraer fotos', 'Saca las fotos que hay dentro de un PDF', 'download', C.ppt, 'fotos sacar'),
    T('ppt-to-pdf', 'PowerPoint a PDF', 'PPT a PDF', 'Una página por diapositiva', 'slides', C.ppt, 'pptx diapositivas'),
  ] },
  { title: 'Crear', items: [
    T('new-docx', 'Documento nuevo', 'Documento', 'Editor con formato, tablas e imágenes', 'doc', C.word, 'word escribir blanco'),
    T('new-xlsx', 'Hoja de cálculo nueva', 'Hoja', 'Celdas, fórmulas y varias hojas', 'sheet', C.excel, 'excel blanco tabla'),
    T('templates', 'Plantillas', 'Plantillas', 'Carta, currículum, factura, presupuesto y más', 'template', C.ppt, 'modelo ejemplo cv recibo'),
  ] },
];
export const TOOLS = GROUPS.flatMap((g) => g.items.map((t) => ({ ...t, group: g.title })));
export const toolById = (id) => TOOLS.find((t) => t.id === id);

export const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function searchTools(q) {
  const words = plain(q).split(/\s+/).filter(Boolean);
  if (!words.length) return TOOLS;
  return TOOLS.map((t) => {
    const title = plain(t.title), all = `${title} ${plain(t.short)} ${plain(t.sub)} ${t.words}`;
    if (!words.every((w) => all.includes(w))) return null;
    return { t, score: words.every((w) => title.includes(w)) ? 0 : 1 };
  }).filter(Boolean).sort((a, b) => a.score - b.score).map((x) => x.t);
}

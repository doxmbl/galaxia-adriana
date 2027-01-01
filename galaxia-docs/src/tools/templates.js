// Plantillas de documentos y hojas de cálculo.
import { h, escapeHtml } from '../ui.js';
import { openScreen } from '../nav.js';

const today = () => new Date().toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' });
const DOCS = [
  ['Carta formal', 'Presentaciones, reclamos, solicitudes', () => `<p>Nombre y apellidos<br>Dirección<br>Teléfono · correo</p><p style="text-align:right">Ciudad, ${today()}</p><p><b>Nombre del destinatario</b><br>Cargo<br>Empresa</p><p><b>Asunto:</b> motivo de la carta</p><p>Estimado/a señor/a:</p><p>Me dirijo a usted para…</p><p>Explique aquí los detalles: fechas, números de referencia y qué espera recibir como respuesta.</p><p>Agradezco su atención y quedo pendiente de su respuesta.</p><p>Atentamente,</p><p><br></p><p>Nombre y apellidos<br>Documento de identidad</p>`],
  ['Currículum', 'Una página, listo para rellenar', () => '<h1>Nombre y apellidos</h1><p>Profesión · Ciudad · Teléfono · correo@ejemplo.com</p><h2>Perfil</h2><p>Dos o tres frases con tu experiencia, lo que mejor haces y lo que buscas.</p><h2>Experiencia</h2><p><b>Puesto, Empresa</b><br><i>Mes año a actualidad</i></p><ul><li>Logro concreto, con un número si es posible.</li><li>Responsabilidad principal.</li></ul><p><b>Puesto anterior, Empresa</b><br><i>Mes año a mes año</i></p><ul><li>Logro o responsabilidad.</li></ul><h2>Formación</h2><p><b>Título, Centro de estudios</b><br><i>Año</i></p><h2>Idiomas y herramientas</h2><ul><li>Español: nativo</li><li>Inglés: nivel</li><li>Programas que dominas</li></ul>'],
  ['Acta de reunión', 'Asistentes, acuerdos y tareas', () => `<h1>Acta de reunión</h1><table><tbody><tr><td><b>Fecha</b></td><td>${today()}</td></tr><tr><td><b>Lugar</b></td><td></td></tr><tr><td><b>Asistentes</b></td><td></td></tr></tbody></table><h2>Temas tratados</h2><ol><li>Primer tema</li><li>Segundo tema</li></ol><h2>Acuerdos</h2><ul><li>Acuerdo</li></ul><h2>Tareas</h2><table><tbody><tr><th>Tarea</th><th>Responsable</th><th>Fecha límite</th></tr><tr><td></td><td></td><td></td></tr><tr><td></td><td></td><td></td></tr></tbody></table><p>Próxima reunión:</p>`],
  ['Informe', 'Resumen, desarrollo y conclusiones', () => `<h1>Título del informe</h1><p>Autor · ${today()}</p><h2>Resumen</h2><p>En un párrafo: qué se analizó, qué se encontró y qué se recomienda.</p><h2>Antecedentes</h2><p>Por qué se hace este informe.</p><h2>Desarrollo</h2><p>Hechos y datos, ordenados por importancia.</p><h3>Primer punto</h3><p></p><h2>Conclusiones</h2><ul><li>Conclusión principal</li></ul><h2>Recomendaciones</h2><ol><li>Qué hacer, quién y cuándo</li></ol>`],
  ['Autorización', 'Para que otra persona haga un trámite', () => `<h1 style="text-align:center">Autorización</h1><p style="text-align:right">Ciudad, ${today()}</p><p>Yo, <b>nombre y apellidos</b>, con documento de identidad n.º <b>número</b>, autorizo a <b>nombre y apellidos</b>, con documento de identidad n.º <b>número</b>, para que en mi nombre realice el siguiente trámite:</p><p>Describa el trámite.</p><p>Esta autorización es válida hasta el <b>fecha</b>.</p><p><br></p><table><tbody><tr><td>Firma de quien autoriza<br><br><br></td><td>Firma de la persona autorizada<br><br><br></td></tr></tbody></table>`],
  ['Recibo', 'Comprobante de un pago', () => `<h1>Recibo n.º 001</h1><p style="text-align:right">${today()}</p><table><tbody><tr><td><b>Recibí de</b></td><td></td></tr><tr><td><b>La cantidad de</b></td><td></td></tr><tr><td><b>Por concepto de</b></td><td></td></tr><tr><td><b>Forma de pago</b></td><td>Efectivo / transferencia</td></tr></tbody></table><p><br></p><p>Firma: ____________________________</p>`],
];
const M = '#,##0.00';
// Cada celda: texto, número, o [fórmula o valor, formato]
const SHEETS = [
  ['Presupuesto', 'Partidas con subtotal e impuesto', [34, 10, 12, 14], () => [['Presupuesto', '', 'Fecha', hoy()], ['Cliente'], [], ['Descripción', 'Cantidad', 'Precio', 'Importe'], ...[['Mano de obra', 8, 25], ['Materiales', 1, 120], ['Transporte', 1, 30], [], []].map((r, i) => [r[0], r[1], r[2] == null ? null : [r[2], M], [`=B${i + 5}*C${i + 5}`, M]]), [], ['', '', 'Subtotal', ['=SUM(D5:D9)', M]], ['Impuesto', [0.16, '0%'], '', ['=D11*B12', M]], ['', '', 'Total', ['=D11+D12', M]]]],
  ['Factura', 'Datos, líneas y total', [34, 10, 12, 14], () => [['Factura n.º', '001', 'Fecha', hoy()], ['Emisor'], ['Cliente'], [], ['Concepto', 'Cantidad', 'Precio', 'Importe'], ...[['Servicio', 1, 100], [], [], [], []].map((r, i) => [r[0], r[1], r[2] == null ? null : [r[2], M], [`=B${i + 6}*C${i + 6}`, M]]), [], ['', '', 'Base', ['=SUM(D6:D10)', M]], ['Impuesto', [0.16, '0%'], '', ['=D12*B13', M]], ['', '', 'Total a pagar', ['=D12+D13', M]]]],
  ['Gastos del mes', 'Ingresos, gastos y lo que queda', [14, 28, 18, 14], () => [['Ingresos', [1500, M], 'Gastos', ['=SUM(D5:D40)', M]], ['Queda', ['=B1-D1', M]], [], ['Fecha', 'Concepto', 'Categoría', 'Importe'], [hoy(), 'Supermercado', 'Comida', [64.5, M]], [hoy(), 'Alquiler', 'Casa', [520, M]], [hoy(), 'Autobús', 'Transporte', [18, M]]]],
  ['Lista de tareas', 'Con responsable y avance', [34, 18, 14, 12], () => [['Tarea', 'Responsable', 'Fecha', 'Avance'], ['Primera tarea', '', hoy(), [0.5, '0%']], ['Segunda tarea', '', hoy(), [0, '0%']], ['Tercera tarea', '', hoy(), [1, '0%']], [], ['Avance medio', '', '', ['=AVERAGE(D2:D4)', '0%']]]],
  ['Horario semanal', 'De lunes a viernes, por horas', [10, 16, 16, 16, 16, 16], () => [['Hora', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'], ...Array.from({ length: 11 }, (_, i) => [`${String(i + 8).padStart(2, '0')}:00`])]],
  ['Notas de clase', 'Promedio de cada estudiante', [26, 10, 10, 10, 12], () => [['Estudiante', 'Nota 1', 'Nota 2', 'Nota 3', 'Promedio'], ...[['Estudiante 1', 8, 9, 7], ['Estudiante 2', 6, 7, 9], ['Estudiante 3', 10, 9, 10]].map((r, i) => [...r, [`=AVERAGE(B${i + 2}:D${i + 2})`, '0.0']])]],
];
function hoy() { const d = new Date(); return [Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(1899, 11, 30)) / 864e5), 'dd/mm/yyyy']; }

export function openTemplates({ openFile }) {
  const screen = openScreen({ title: 'Plantillas', subtitle: 'Elige una y cámbiala a tu gusto', build: () => {} });
  const card = (title, sub, color, prev, run) => h('button', { type: 'button', class: 'tpl', onclick: run }, h('span', { class: 'tpl-prev', style: { '--c': color }, 'aria-hidden': 'true' }, h('span', { html: prev })), title, h('small', {}, sub));
  const cell = (v) => { const [x, z] = Array.isArray(v) ? v : [v, '']; if (x == null || (typeof x === 'string' && x[0] === '=')) return ''; return escapeHtml(z === 'dd/mm/yyyy' ? new Date().toLocaleDateString('es') : z === '0%' ? x * 100 + ' %' : typeof x === 'number' && z ? x.toFixed(2) : x); };
  const table = (rows, n) => `<table>${rows.slice(0, 14).map((r) => `<tr>${Array.from({ length: Math.min(n, 4) }, (_, i) => `<td>${cell(r[i]) || '&nbsp;'}</td>`).join('')}</tr>`).join('')}</table>`;
  screen.body.append(h('div', { class: 'wrap' },
    h('section', {}, h('h2', { style: { marginBottom: '12px' } }, 'Documentos'), h('div', { class: 'tpl-grid' }, DOCS.map(([t, s, html]) => card(t, s, 'var(--c-word)', html(), async () => (await import('../editors/word.js')).openWordEditor({ html: html(), name: t, openFile }))))),
    h('section', { class: 'section' }, h('h2', { style: { marginBottom: '12px' } }, 'Hojas de cálculo'), h('div', { class: 'tpl-grid' }, SHEETS.map(([t, s, cols, rows]) => card(t, s, 'var(--c-excel)', table(rows(), cols.length), async () => {
      const { newWorkbook, setCell, parseInput, recalc } = await import('../lib/sheet.js');
      const wb = await newWorkbook(), ws = wb.Sheets[wb.SheetNames[0]];
      rows().forEach((r, i) => r.forEach((v, j) => {
        if (v == null || v === '') return;
        const [x, z] = Array.isArray(v) ? v : [v];
        const c = typeof x === 'number' ? { t: 'n', v: x } : x[0] === '=' ? parseInput(x) : { t: 's', v: x };
        if (z) c.z = z;
        setCell(ws, i, j, c);
      }));
      ws['!cols'] = cols.map((wch) => ({ wch }));
      recalc(wb);
      (await import('../editors/sheet.js')).openSheetEditor({ book: wb, name: t, openFile });
    }))))));
  return screen;
}

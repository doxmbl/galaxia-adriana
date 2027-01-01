// Motor de fórmulas sencillo para la hoja de cálculo (acepta nombres en español e inglés).
// Soporta referencias (A1, $B$2, Hoja1!C3, rangos A1:B9), operadores y ~60 funciones comunes.

export class FErr { constructor(code) { this.code = code; } toString() { return this.code; } }
const E = { DIV0: new FErr('#DIV/0!'), VALUE: new FErr('#VALUE!'), REF: new FErr('#REF!'), NAME: new FErr('#NAME?'), NA: new FErr('#N/A'), NUM: new FErr('#NUM!'), CIRC: new FErr('#CIRC!') };
export const UNSUPPORTED = Symbol('unsupported');

const ES = {
  SUMA: 'SUM', PROMEDIO: 'AVERAGE', CONTAR: 'COUNT', CONTARA: 'COUNTA', 'CONTAR.SI': 'COUNTIF', 'SUMAR.SI': 'SUMIF',
  'PROMEDIO.SI': 'AVERAGEIF', SI: 'IF', 'SI.ERROR': 'IFERROR', Y: 'AND', O: 'OR', NO: 'NOT', REDONDEAR: 'ROUND',
  'REDONDEAR.MAS': 'ROUNDUP', 'REDONDEAR.MENOS': 'ROUNDDOWN', ENTERO: 'INT', RAIZ: 'SQRT', POTENCIA: 'POWER', RESIDUO: 'MOD',
  PRODUCTO: 'PRODUCT', MEDIANA: 'MEDIAN', CONCATENAR: 'CONCATENATE', LARGO: 'LEN', MAYUSC: 'UPPER', MINUSC: 'LOWER',
  ESPACIOS: 'TRIM', IZQUIERDA: 'LEFT', DERECHA: 'RIGHT', EXTRAE: 'MID', HOY: 'TODAY', AHORA: 'NOW', 'AÑO': 'YEAR', ANO: 'YEAR',
  MES: 'MONTH', DIA: 'DAY', 'DÍA': 'DAY', BUSCARV: 'VLOOKUP', BUSCARH: 'HLOOKUP', INDICE: 'INDEX', 'ÍNDICE': 'INDEX', COINCIDIR: 'MATCH',
  ALEATORIO: 'RAND', TEXTO: 'TEXT', VALOR: 'VALUE', DESVEST: 'STDEV', 'DESVEST.M': 'STDEV', ESBLANCO: 'ISBLANK', ESNUMERO: 'ISNUMBER',
  'ESNÚMERO': 'ISNUMBER', ESTEXTO: 'ISTEXT', 'CONTAR.BLANCO': 'COUNTBLANK', 'MAX.SI.CONJUNTO': 'MAXIFS', 'MIN.SI.CONJUNTO': 'MINIFS',
  'SUMAR.SI.CONJUNTO': 'SUMIFS', 'CONTAR.SI.CONJUNTO': 'COUNTIFS', VERDADERO: 'TRUE', FALSO: 'FALSE', 'K.ESIMO.MAYOR': 'LARGE',
  'K.ESIMO.MENOR': 'SMALL', JERARQUIA: 'RANK', SIGNO: 'SIGN', LN: 'LN', LOG: 'LOG', EXP: 'EXP', 'FECHA': 'DATE', SUSTITUIR: 'SUBSTITUTE',
  ENCONTRAR: 'FIND', HALLAR: 'SEARCH', REPETIR: 'REPT', 'NOMPROPIO': 'PROPER', 'DIAS': 'DAYS', 'PI': 'PI', 'TRUNCAR': 'TRUNC', 'ABS': 'ABS',
};

/* ---------- Utilidades de direcciones ---------- */
export function colToNum(s) { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }
export function numToCol(n) { let s = ''; n += 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
export const addrOf = (r, c) => numToCol(c) + (r + 1);

/* ---------- Analizador léxico ---------- */
const REF_RE = /^(?:('(?:[^']|'')+'|[A-Za-z_À-ɏ][\w.À-ɏ]*)!)?(\$?[A-Za-z]{1,3}\$?\d+)(?::(\$?[A-Za-z]{1,3}\$?\d+))?/;
const COLRANGE_RE = /^(?:('(?:[^']|'')+'|[A-Za-z_À-ɏ][\w.À-ɏ]*)!)?(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})(?![\w(])/;

export function tokenize(src) {
  const t = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') {
      let j = i + 1, s = '';
      for (;;) {
        if (j >= src.length) throw E.VALUE;
        if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; }
        s += src[j++];
      }
      t.push({ type: 'str', value: s }); i = j + 1; continue;
    }
    const num = /^(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
    if (num && !/^[A-Za-z]/.test(src.slice(i + num[0].length))) { t.push({ type: 'num', value: parseFloat(num[0]) }); i += num[0].length; continue; }
    const rest = src.slice(i);
    const col = COLRANGE_RE.exec(rest);
    if (col) { t.push({ type: 'colrange', sheet: unq(col[1]), a: col[2], b: col[3], raw: col[0] }); i += col[0].length; continue; }
    const ref = REF_RE.exec(rest);
    if (ref && !/^[\w(]/.test(rest.slice(ref[0].length)) ) {
      t.push({ type: 'ref', sheet: unq(ref[1]), a: ref[2], b: ref[3], raw: ref[0] }); i += ref[0].length; continue;
    }
    const name = /^[A-Za-z_À-ɏ][\w.À-ɏ]*/.exec(rest);
    if (name) {
      const after = rest.slice(name[0].length).trimStart();
      if (after[0] === '(') t.push({ type: 'fn', value: name[0].toUpperCase() });
      else t.push({ type: 'name', value: name[0].toUpperCase() });
      i += name[0].length; continue;
    }
    const two = src.slice(i, i + 2);
    if (['<>', '<=', '>='].includes(two)) { t.push({ type: 'op', value: two }); i += 2; continue; }
    if ('+-*/^&=<>%'.includes(ch)) { t.push({ type: 'op', value: ch }); i++; continue; }
    if (ch === '(' || ch === ')') { t.push({ type: ch }); i++; continue; }
    if (ch === ',' || ch === ';') { t.push({ type: ',' }); i++; continue; }
    throw E.NAME;
  }
  return t;
}
function unq(s) { if (!s) return null; return s.startsWith("'") ? s.slice(1, -1).replace(/''/g, "'") : s; }

/* ---------- Analizador sintáctico ---------- */
export function parse(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  const isOp = (v) => peek() && peek().type === 'op' && peek().value === v;
  function expr() { return comparison(); }
  function comparison() {
    let l = concat();
    while (peek() && peek().type === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().value)) { const op = next().value; l = { k: 'bin', op, l, r: concat() }; }
    return l;
  }
  function concat() { let l = additive(); while (isOp('&')) { next(); l = { k: 'bin', op: '&', l, r: additive() }; } return l; }
  function additive() { let l = mult(); while (isOp('+') || isOp('-')) { const op = next().value; l = { k: 'bin', op, l, r: mult() }; } return l; }
  function mult() { let l = power(); while (isOp('*') || isOp('/')) { const op = next().value; l = { k: 'bin', op, l, r: power() }; } return l; }
  function power() { let l = unary(); while (isOp('^')) { next(); l = { k: 'bin', op: '^', l, r: unary() }; } return l; }
  function unary() {
    if (isOp('-')) { next(); return { k: 'neg', e: unary() }; }
    if (isOp('+')) { next(); return unary(); }
    return postfix();
  }
  function postfix() { let e = primary(); while (isOp('%')) { next(); e = { k: 'pct', e }; } return e; }
  function primary() {
    const t = next();
    if (!t) throw E.VALUE;
    if (t.type === 'num') return { k: 'lit', v: t.value };
    if (t.type === 'str') return { k: 'lit', v: t.value };
    if (t.type === 'ref') return { k: 'ref', sheet: t.sheet, a: t.a, b: t.b };
    if (t.type === 'colrange') return { k: 'col', sheet: t.sheet, a: t.a, b: t.b };
    if (t.type === 'name') {
      if (t.value === 'TRUE' || t.value === 'VERDADERO') return { k: 'lit', v: true };
      if (t.value === 'FALSE' || t.value === 'FALSO') return { k: 'lit', v: false };
      return { k: 'err', e: E.NAME };
    }
    if (t.type === 'fn') {
      if (!peek() || peek().type !== '(') throw E.VALUE;
      next();
      const args = [];
      if (peek() && peek().type === ')') { next(); }
      else {
        for (;;) {
          if (peek() && (peek().type === ',' || peek().type === ')')) args.push({ k: 'lit', v: null });
          else args.push(expr());
          const s = next();
          if (!s) throw E.VALUE;
          if (s.type === ')') break;
          if (s.type !== ',') throw E.VALUE;
        }
      }
      return { k: 'fn', name: ES[t.value] || t.value, args };
    }
    if (t.type === '(') { const e = expr(); if (!next() || toks[p - 1].type !== ')') throw E.VALUE; return e; }
    throw E.VALUE;
  }
  const ast = expr();
  if (p < toks.length) throw E.VALUE;
  return ast;
}

/** Reescribe una fórmula con nombres de función en inglés y comas (formato que guarda Excel). */
export function toCanonical(src) {
  try {
    const toks = tokenize(src);
    return toks.map((t) => {
      if (t.type === 'fn') return (ES[t.value] || t.value);
      if (t.type === 'name') return t.value === 'VERDADERO' ? 'TRUE' : t.value === 'FALSO' ? 'FALSE' : t.value;
      if (t.type === 'str') return '"' + t.value.replace(/"/g, '""') + '"';
      if (t.type === 'num') return String(t.value);
      if (t.type === 'ref' || t.type === 'colrange') return t.raw;
      if (t.type === ',') return ',';
      if (t.type === 'op') return t.value;
      return t.type;
    }).join('');
  } catch { return src; }
}

/** Desplaza referencias sin hoja al insertar/borrar filas o columnas. */
export function shiftFormula(src, { row = null, col = null, delta }) {
  try {
    const toks = tokenize(src);
    const shiftRef = (ref) => {
      const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(ref);
      if (!m) return ref;
      let c = colToNum(m[2]), r = parseInt(m[4], 10) - 1;
      if (row != null && r >= row) r += delta;
      if (col != null && c >= col) c += delta;
      if (r < 0 || c < 0) return '#REF!';
      return m[1] + numToCol(c) + m[3] + (r + 1);
    };
    return toks.map((t) => {
      if (t.type === 'ref' && !t.sheet) return shiftRef(t.a) + (t.b ? ':' + shiftRef(t.b) : '');
      if (t.type === 'fn') return t.value;
      if (t.type === 'name') return t.value;
      if (t.type === 'str') return '"' + t.value.replace(/"/g, '""') + '"';
      if (t.type === 'num') return String(t.value);
      if (t.type === 'ref' || t.type === 'colrange') return t.raw;
      if (t.type === ',') return ',';
      if (t.type === 'op') return t.value;
      return t.type;
    }).join('');
  } catch { return src; }
}

/** Mueve las referencias relativas al copiar una fórmula a otra celda (las que llevan $ no cambian). */
export function moveRefs(src, dr, dc) {
  const eq = src.startsWith('=');
  const body = toCanonical(eq ? src.slice(1) : src);
  const one = (ref) => {
    const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(ref);
    if (!m) return ref;
    const c = colToNum(m[2]) + (m[1] ? 0 : dc), r = +m[4] - 1 + (m[3] ? 0 : dr);
    return r < 0 || c < 0 ? '#REF!' : m[1] + numToCol(c) + m[3] + (r + 1);
  };
  const out = body.split(/("(?:[^"]|"")*")/).map((part, i) => (i % 2 ? part : part.replace(/(?<![\w.$])\$?[A-Za-z]{1,3}\$?\d+(?![\w(.])/g, one))).join('');
  return (eq ? '=' : '') + out;
}

/* ---------- Evaluación ---------- */
const DAY_MS = 86400000;
const EPOCH = Date.UTC(1899, 11, 30);
export const dateToSerial = (d) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) - EPOCH) / DAY_MS;
export const serialToDate = (n) => { const d = new Date(EPOCH + Math.round(n * DAY_MS)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()); };

/**
 * getCell(sheetName, r, c) → valor (number|string|boolean|null|FErr)
 * resolveSheet(name) → nombre real o null
 */
export function evaluate(ast, ctx) {
  const flat = (v) => (Array.isArray(v) ? v.flat(Infinity) : [v]);
  const toNum = (v) => {
    if (v instanceof FErr) throw v;
    if (v == null || v === '') return 0;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') return v;
    if (v instanceof Date) return dateToSerial(v);
    const n = Number(String(v).replace(',', '.'));
    if (Number.isNaN(n)) throw E.VALUE;
    return n;
  };
  const toStr = (v) => { if (v instanceof FErr) throw v; if (v == null) return ''; if (typeof v === 'boolean') return v ? 'VERDADERO' : 'FALSO'; if (typeof v === 'number') return fmtNum(v); return String(v); };
  const toBool = (v) => { if (v instanceof FErr) throw v; if (typeof v === 'string') { const u = v.toUpperCase(); if (u === 'TRUE' || u === 'VERDADERO') return true; if (u === 'FALSE' || u === 'FALSO') return false; throw E.VALUE; } return !!toNum(v); };
  const nums = (args) => args.flatMap((a) => flat(a)).filter((v) => typeof v === 'number' || typeof v === 'boolean' && false).map(Number);
  const numsStrict = (args, raw) => { const out = []; args.forEach((a, i) => { if (Array.isArray(a)) { for (const v of a.flat(Infinity)) { if (v instanceof FErr) throw v; if (typeof v === 'number') out.push(v); } } else out.push(toNum(raw ? raw[i] : a)); }); return out; };
  const scalar = (v) => (Array.isArray(v) ? scalar(v[0]?.[0] ?? v[0]) : v);

  function criteria(crit) {
    if (typeof crit === 'number' || typeof crit === 'boolean') return (v) => v === crit;
    const s = String(crit ?? '');
    const m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(s);
    const op = m[1] || '=';
    const rhsRaw = m[2];
    const rhsNum = rhsRaw !== '' && !Number.isNaN(Number(rhsRaw)) ? Number(rhsRaw) : null;
    const wild = rhsNum == null && /[*?]/.test(rhsRaw) ? new RegExp('^' + rhsRaw.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i') : null;
    return (v) => {
      if (rhsNum != null && typeof v === 'number') {
        return { '=': v === rhsNum, '<>': v !== rhsNum, '<': v < rhsNum, '>': v > rhsNum, '<=': v <= rhsNum, '>=': v >= rhsNum }[op];
      }
      const a = String(v ?? '').toLowerCase(), b = rhsRaw.toLowerCase();
      if (op === '=') return wild ? wild.test(String(v ?? '')) : a === b;
      if (op === '<>') return wild ? !wild.test(String(v ?? '')) : a !== b;
      return { '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b }[op];
    };
  }

  const F = {
    SUM: (a) => numsStrict(a).reduce((s, x) => s + x, 0),
    AVERAGE: (a) => { const n = numsStrict(a); if (!n.length) throw E.DIV0; return n.reduce((s, x) => s + x, 0) / n.length; },
    MIN: (a) => { const n = numsStrict(a); return n.length ? Math.min(...n) : 0; },
    MAX: (a) => { const n = numsStrict(a); return n.length ? Math.max(...n) : 0; },
    COUNT: (a) => a.flatMap((x) => flat(x)).filter((v) => typeof v === 'number').length,
    COUNTA: (a) => a.flatMap((x) => flat(x)).filter((v) => v != null && v !== '').length,
    COUNTBLANK: (a) => a.flatMap((x) => flat(x)).filter((v) => v == null || v === '').length,
    PRODUCT: (a) => numsStrict(a).reduce((s, x) => s * x, 1),
    MEDIAN: (a) => { const n = numsStrict(a).sort((x, y) => x - y); if (!n.length) throw E.NUM; const m = n.length >> 1; return n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2; },
    STDEV: (a) => { const n = numsStrict(a); if (n.length < 2) throw E.DIV0; const mu = n.reduce((s, x) => s + x, 0) / n.length; return Math.sqrt(n.reduce((s, x) => s + (x - mu) ** 2, 0) / (n.length - 1)); },
    LARGE: ([r, k]) => { const n = flat(r).filter((v) => typeof v === 'number').sort((x, y) => y - x); const i = toNum(k) - 1; if (i < 0 || i >= n.length) throw E.NUM; return n[i]; },
    SMALL: ([r, k]) => { const n = flat(r).filter((v) => typeof v === 'number').sort((x, y) => x - y); const i = toNum(k) - 1; if (i < 0 || i >= n.length) throw E.NUM; return n[i]; },
    RANK: ([v, r, ord]) => { const n = flat(r).filter((x) => typeof x === 'number'); const x = toNum(v); const sorted = [...n].sort((p, q) => (toNum(ord ?? 0) ? p - q : q - p)); const i = sorted.indexOf(x); if (i < 0) throw E.NA; return i + 1; },
    COUNTIF: ([r, c]) => { const f = criteria(scalar(c)); return flat(r).filter((v) => f(v)).length; },
    SUMIF: ([r, c, s]) => { const f = criteria(scalar(c)); const rv = flat(r), sv = s ? flat(s) : rv; let t = 0; rv.forEach((v, i) => { if (f(v) && typeof sv[i] === 'number') t += sv[i]; }); return t; },
    AVERAGEIF: ([r, c, s]) => { const f = criteria(scalar(c)); const rv = flat(r), sv = s ? flat(s) : rv; let t = 0, k = 0; rv.forEach((v, i) => { if (f(v) && typeof sv[i] === 'number') { t += sv[i]; k++; } }); if (!k) throw E.DIV0; return t / k; },
    SUMIFS: ([s, ...pairs]) => { const sv = flat(s); let t = 0; sv.forEach((v, i) => { for (let j = 0; j < pairs.length; j += 2) if (!criteria(scalar(pairs[j + 1]))(flat(pairs[j])[i])) return; if (typeof v === 'number') t += v; }); return t; },
    COUNTIFS: (pairs) => { const n = flat(pairs[0]).length; let k = 0; for (let i = 0; i < n; i++) { let ok = true; for (let j = 0; j < pairs.length; j += 2) if (!criteria(scalar(pairs[j + 1]))(flat(pairs[j])[i])) { ok = false; break; } if (ok) k++; } return k; },
    MAXIFS: ([s, ...pairs]) => { const sv = flat(s); const out = sv.filter((v, i) => typeof v === 'number' && pairs.every((_, j) => j % 2 || criteria(scalar(pairs[j + 1]))(flat(pairs[j])[i]))); return out.length ? Math.max(...out) : 0; },
    MINIFS: ([s, ...pairs]) => { const sv = flat(s); const out = sv.filter((v, i) => typeof v === 'number' && pairs.every((_, j) => j % 2 || criteria(scalar(pairs[j + 1]))(flat(pairs[j])[i]))); return out.length ? Math.min(...out) : 0; },
    ROUND: ([v, d]) => { const k = 10 ** toNum(d ?? 0); return Math.round(toNum(v) * k + Math.sign(toNum(v)) * 1e-9) / k; },
    ROUNDUP: ([v, d]) => { const k = 10 ** toNum(d ?? 0); const x = toNum(v); return Math.sign(x) * Math.ceil(Math.abs(x) * k - 1e-9) / k; },
    ROUNDDOWN: ([v, d]) => { const k = 10 ** toNum(d ?? 0); const x = toNum(v); return Math.sign(x) * Math.floor(Math.abs(x) * k + 1e-9) / k; },
    TRUNC: ([v, d]) => F.ROUNDDOWN([v, d]),
    INT: ([v]) => Math.floor(toNum(v)),
    ABS: ([v]) => Math.abs(toNum(v)),
    SIGN: ([v]) => Math.sign(toNum(v)),
    SQRT: ([v]) => { const x = toNum(v); if (x < 0) throw E.NUM; return Math.sqrt(x); },
    POWER: ([a, b]) => toNum(a) ** toNum(b),
    EXP: ([v]) => Math.exp(toNum(v)),
    LN: ([v]) => { const x = toNum(v); if (x <= 0) throw E.NUM; return Math.log(x); },
    LOG: ([v, b]) => { const x = toNum(v); if (x <= 0) throw E.NUM; return Math.log(x) / Math.log(toNum(b ?? 10)); },
    LOG10: ([v]) => Math.log10(toNum(v)),
    MOD: ([a, b]) => { const d = toNum(b); if (d === 0) throw E.DIV0; const x = toNum(a); return x - d * Math.floor(x / d); },
    PI: () => Math.PI,
    RAND: () => Math.random(),
    IF: ([c, a, b]) => (toBool(scalar(c)) ? (a === undefined ? true : a) : (b === undefined ? false : b)),
    IFERROR: ([v, alt]) => (v instanceof FErr ? alt : v),
    AND: (a) => a.flatMap((x) => flat(x)).filter((v) => v != null && v !== '').every((v) => toBool(v)),
    OR: (a) => a.flatMap((x) => flat(x)).filter((v) => v != null && v !== '').some((v) => toBool(v)),
    NOT: ([v]) => !toBool(scalar(v)),
    TRUE: () => true, FALSE: () => false,
    CONCATENATE: (a) => a.map((v) => flat(v).map(toStr).join('')).join(''),
    CONCAT: (a) => a.map((v) => flat(v).map(toStr).join('')).join(''),
    TEXTJOIN: ([sep, skip, ...rest]) => rest.flatMap((v) => flat(v)).filter((v) => !(toBool(skip) && (v == null || v === ''))).map(toStr).join(toStr(sep)),
    LEN: ([v]) => toStr(scalar(v)).length,
    UPPER: ([v]) => toStr(scalar(v)).toUpperCase(),
    LOWER: ([v]) => toStr(scalar(v)).toLowerCase(),
    PROPER: ([v]) => toStr(scalar(v)).toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase()),
    TRIM: ([v]) => toStr(scalar(v)).trim().replace(/\s+/g, ' '),
    LEFT: ([v, n]) => toStr(scalar(v)).slice(0, n == null ? 1 : toNum(n)),
    RIGHT: ([v, n]) => { const s = toStr(scalar(v)); const k = n == null ? 1 : toNum(n); return k ? s.slice(-k) : ''; },
    MID: ([v, s, n]) => toStr(scalar(v)).substr(toNum(s) - 1, toNum(n)),
    REPT: ([v, n]) => toStr(v).repeat(Math.max(0, toNum(n))),
    SUBSTITUTE: ([v, a, b]) => toStr(v).split(toStr(a)).join(toStr(b)),
    FIND: ([a, v, s]) => { const i = toStr(v).indexOf(toStr(a), (s ? toNum(s) : 1) - 1); if (i < 0) throw E.VALUE; return i + 1; },
    SEARCH: ([a, v, s]) => { const i = toStr(v).toLowerCase().indexOf(toStr(a).toLowerCase(), (s ? toNum(s) : 1) - 1); if (i < 0) throw E.VALUE; return i + 1; },
    VALUE: ([v]) => toNum(scalar(v)),
    TEXT: ([v, f]) => ctx.formatText ? ctx.formatText(toNum(scalar(v)), toStr(f)) : toStr(v),
    ISBLANK: ([v]) => scalar(v) == null || scalar(v) === '',
    ISNUMBER: ([v]) => typeof scalar(v) === 'number',
    ISTEXT: ([v]) => typeof scalar(v) === 'string',
    TODAY: () => Math.floor(dateToSerial(new Date())),
    NOW: () => dateToSerial(new Date()),
    DATE: ([y, m, d]) => dateToSerial(new Date(toNum(y), toNum(m) - 1, toNum(d))),
    YEAR: ([v]) => serialToDate(toNum(scalar(v))).getFullYear(),
    MONTH: ([v]) => serialToDate(toNum(scalar(v))).getMonth() + 1,
    DAY: ([v]) => serialToDate(toNum(scalar(v))).getDate(),
    DAYS: ([a, b]) => Math.round(toNum(a) - toNum(b)),
    VLOOKUP: ([key, table, idx, approx]) => lookup(key, table, toNum(idx), approx, false),
    HLOOKUP: ([key, table, idx, approx]) => lookup(key, table, toNum(idx), approx, true),
    INDEX: ([t, r, c]) => {
      const rows = Array.isArray(t) ? t : [[t]];
      let ri = toNum(r ?? 1), ci = toNum(c ?? 1);
      if (rows.length === 1 && c == null) { ci = ri; ri = 1; }
      const row = rows[ri - 1]; if (!row) throw E.REF; const v = row[ci - 1]; if (v === undefined) throw E.REF; return v;
    },
    MATCH: ([key, range, type]) => {
      const arr = flat(range); const k = scalar(key); const tp = type == null ? 1 : toNum(type);
      if (tp === 0) { const f = criteria(typeof k === 'string' ? k : k); const i = arr.findIndex((v) => (typeof k === 'number' ? v === k : f(v))); if (i < 0) throw E.NA; return i + 1; }
      let best = -1; for (let i = 0; i < arr.length; i++) { if (typeof arr[i] !== typeof k) continue; if (tp > 0 ? arr[i] <= k : arr[i] >= k) best = i; }
      if (best < 0) throw E.NA; return best + 1;
    },
  };
  function lookup(key, table, idx, approx, horizontal) {
    let rows = Array.isArray(table) ? table : [[table]];
    if (horizontal) rows = rows[0].map((_, c) => rows.map((r) => r[c]));
    const k = scalar(key);
    const exact = approx !== undefined && !toBool(scalar(approx) ?? true) || approx === false;
    let found = -1;
    for (let i = 0; i < rows.length; i++) {
      const v = rows[i][0];
      if (exact || typeof k === 'string') {
        if (typeof k === 'string' ? String(v ?? '').toLowerCase() === k.toLowerCase() : v === k) { found = i; break; }
      } else if (typeof v === 'number' && v <= k) found = i;
    }
    if (found < 0) throw E.NA;
    const v = rows[found][idx - 1];
    if (v === undefined) throw E.REF;
    return v;
  }

  function rangeValues(sheet, a, b) {
    const s = ctx.resolveSheet(sheet);
    if (s == null) throw E.REF;
    const pa = parseRef(a), pb = parseRef(b);
    const r0 = Math.min(pa.r, pb.r), r1 = Math.max(pa.r, pb.r), c0 = Math.min(pa.c, pb.c), c1 = Math.max(pa.c, pb.c);
    if ((r1 - r0 + 1) * (c1 - c0 + 1) > 2e6) throw E.REF;
    const out = [];
    for (let r = r0; r <= r1; r++) { const row = []; for (let c = c0; c <= c1; c++) row.push(ctx.getCell(s, r, c)); out.push(row); }
    return out;
  }

  function ev(n) {
    switch (n.k) {
      case 'lit': return n.v;
      case 'err': throw n.e;
      case 'ref': {
        if (n.b) return rangeValues(n.sheet, n.a, n.b);
        const s = ctx.resolveSheet(n.sheet);
        if (s == null) throw E.REF;
        const { r, c } = parseRef(n.a);
        const v = ctx.getCell(s, r, c);
        if (v instanceof FErr) throw v;
        return v;
      }
      case 'col': {
        const s = ctx.resolveSheet(n.sheet); if (s == null) throw E.REF;
        const last = ctx.lastRow(s);
        return rangeValues(n.sheet, n.a.replace('$', '') + '1', n.b.replace('$', '') + (last + 1));
      }
      case 'neg': return -toNum(scalar(ev(n.e)));
      case 'pct': return toNum(scalar(ev(n.e))) / 100;
      case 'bin': {
        const l = scalar(ev(n.l)), r = scalar(ev(n.r));
        if (l instanceof FErr) throw l; if (r instanceof FErr) throw r;
        switch (n.op) {
          case '+': return toNum(l) + toNum(r);
          case '-': return toNum(l) - toNum(r);
          case '*': return toNum(l) * toNum(r);
          case '/': { const d = toNum(r); if (d === 0) throw E.DIV0; return toNum(l) / d; }
          case '^': return toNum(l) ** toNum(r);
          case '&': return toStr(l) + toStr(r);
          default: return compare(l, r, n.op);
        }
      }
      case 'fn': {
        const fn = F[n.name];
        if (!fn) throw UNSUPPORTED;
        const lazy = n.name === 'IF' || n.name === 'IFERROR';
        if (lazy) {
          if (n.name === 'IF') {
            const c = toBool(scalar(ev(n.args[0])));
            const pick = c ? n.args[1] : n.args[2];
            return pick ? ev(pick) : c;
          }
          let v; try { v = ev(n.args[0]); } catch (e) { if (e instanceof FErr) return n.args[1] ? ev(n.args[1]) : ''; throw e; }
          return v;
        }
        const args = n.args.map((a) => { try { return ev(a); } catch (e) { if (e instanceof FErr) return e; throw e; } });
        if (!['IFERROR', 'COUNT', 'COUNTA', 'ISBLANK', 'ISNUMBER', 'ISTEXT'].includes(n.name)) {
          for (const a of args) if (a instanceof FErr) throw a;
        }
        return fn(args);
      }
      default: throw E.VALUE;
    }
  }
  function compare(l, r, op) {
    let a = l ?? '', b = r ?? '';
    if (typeof a === 'string' && typeof b === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); }
    else if (typeof a !== typeof b) {
      if (a === '' ) a = typeof b === 'number' ? 0 : a;
      if (b === '') b = typeof a === 'number' ? 0 : b;
    }
    switch (op) { case '=': return a === b; case '<>': return a !== b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b; }
    return false;
  }
  try {
    const v = ev(ast);
    if (Array.isArray(v)) return scalar(v);
    if (typeof v === 'number' && !Number.isFinite(v)) return E.NUM;
    return v;
  } catch (e) {
    if (e === UNSUPPORTED) return UNSUPPORTED;
    if (e instanceof FErr) return e;
    console.warn('Error de fórmula', e);
    return E.VALUE;
  }
}

function parseRef(s) {
  const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(s);
  if (!m) throw E.REF;
  return { c: colToNum(m[1]), r: parseInt(m[2], 10) - 1 };
}

export function fmtNum(v) {
  if (Number.isInteger(v)) return String(v);
  return String(Math.round(v * 1e10) / 1e10);
}

export const ERRORS = E;

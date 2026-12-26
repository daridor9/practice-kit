// Core rules shared by the practice page, the builder page and the command-line checker.
// No DOM here, so everything in this file can be tested with `npm test`.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const NUMBER = /^-?(\d{1,3}(,\d{3})+(\.\d+)?|\d+(\.\d+)?|\.\d+)$/;
export const toNumber = v => {
  const s = String(v ?? '').trim();
  return s.length < 20 && NUMBER.test(s) ? Number(s.replace(/,/g, '')) : NaN;
};
const NIQQUD = /[\u0591-\u05c7]/g;
export const cleanText = v => String(v ?? '').replace(NIQQUD, '').replace(/[\s-]+/g, ' ').replace(/[\s.,!;:"']+$/, '').trim().toLowerCase();
export const isEmpty = v => v == null || (Array.isArray(v) ? !v.length : !String(v).trim());

const BLANK = /\[\[([a-z][a-z0-9]*)\]\]/g;
export const blanksIn = text => [...String(text ?? '').matchAll(BLANK)].map(m => m[1]);
export const mathSpans = text => [...String(text ?? '').matchAll(/`([^`]*)`/g)].map(m => m[1]);

/* Every place in a question where the pupil answers, in reading order. */
export function inputsOf(q) {
  const out = [];
  for (const b of q.body || []) {
    if (b.type === 'line') for (const id of blanksIn(b.text)) out.push({ id, ...(q.blanks?.[id] || {}), kind: q.blanks?.[id]?.kind || 'number' });
    else if (b.type === 'choice') out.push({ ...b, kind: b.multiple ? 'multiple' : 'choice' });
    else if (b.type === 'explain') out.push({ ...b, kind: 'explain' });
    else if (b.type === 'draw-rectangle') out.push({ ...b, kind: 'rectangle' });
  }
  return out;
}
export const optionValue = o => typeof o === 'string' ? o : o.value;

/* ---- a small, safe calculator: + - × : ( ) and comparisons, never eval() ----
   It works with exact fractions, so 1/3 × 3 = 1 is true and 1 = 1.0000000001 is not. */
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a < 0n ? -a : a; };
const frac = (n, d = 1n) => { if (!d) throw new Error('division by zero'); const g = gcd(n, d) || 1n; return d < 0n ? [-n / g, -d / g] : [n / g, d / g]; };
const parseNumber = t => { const [w, f = ''] = t.replace(/,/g, '').split('.'); if (w.length + f.length > 15) throw new Error('number too long'); return frac(BigInt(w + f), 10n ** BigInt(f.length)); };
export function evaluate(src) {
  if (String(src).length > 300) throw new Error('too long');
  const tokens = [];
  let rest = String(src).replace(/−|–/g, '-').replace(/×/g, '*').replace(/÷/g, ':').trim();
  while (rest) {
    const m = /^(\d+\/\d+(?![\d\/.])|\d{1,3}(?:,\d{3})+(?:\.\d+)?(?![\d,]\d)|\d+(?:\.\d+)?|&&|!=|<=|>=|[-+*/:()<>=])\s*/.exec(rest);
    if (!m) throw new Error('not an expression');
    tokens.push(m[1] === ':' ? '/' : m[1]);
    rest = rest.slice(m[0].length);
  }
  let i = 0;
  const atom = () => {
    const t = tokens[i++];
    if (t === '(') { const v = sum(); if (tokens[i++] !== ')') throw new Error('missing )'); return v; }
    if (t === '-') { const [a, b] = atom(); return [-a, b]; }
    if (t === undefined || !/^\d/.test(t)) throw new Error('not an expression');
    if (t.includes('/')) { const [a, b] = t.split('/').map(parseNumber); return frac(a[0], b[0]); } // 3/8 written tightly is one number, so 3/4 : 1/8 = 6
    return parseNumber(t);
  };
  const product = () => { let v = atom(); while (tokens[i] === '*' || tokens[i] === '/') { const op = tokens[i++], w = atom(); v = op === '*' ? frac(v[0] * w[0], v[1] * w[1]) : frac(v[0] * w[1], v[1] * w[0]); } return v; };
  const sum = () => { let v = product(); while (tokens[i] === '+' || tokens[i] === '-') { const op = tokens[i++], w = product(); v = frac(op === '+' ? v[0] * w[1] + w[0] * v[1] : v[0] * w[1] - w[0] * v[1], v[1] * w[1]); } return v; };
  const OPS = { '=': d => d === 0n, '!=': d => d !== 0n, '<': d => d < 0n, '>': d => d > 0n, '<=': d => d <= 0n, '>=': d => d >= 0n };
  const isOp = t => t !== undefined && Object.hasOwn(OPS, t);
  let result = true, compared = true; // compared: every clause has at least one comparison
  do {
    if (tokens[i] === '&&') i++;
    let left = sum(), clause = false;
    while (isOp(tokens[i])) { const op = OPS[tokens[i++]], right = sum(); result = op(left[0] * right[1] - right[0] * left[1]) && result; left = right; clause = true; }
    compared = compared && clause;
  } while (tokens[i] === '&&');
  if (i < tokens.length) throw new Error('not an expression');
  return { compared, result };
}
// Boxes go in as text. Anything that is not a plain number or a comparison sign becomes "?", which never evaluates.
const fill = (text, answers) => String(text).replace(BLANK, (_, id) => { const v = String(answers[id] ?? '').trim(); return /^[<>=]$/.test(v) ? v : Number.isNaN(toNumber(v)) ? '?' : v.replace(/,/g, '').replace(/^(-?)\./, '$10.'); });

/* ---- checking answers ---- */
const list = v => Array.isArray(v) ? v : [v];
const sameSet = (a, b) => [...list(a)].sort().join('\n') === [...list(b)].sort().join('\n');
export function matches(kind, rule, v) {
  if (kind === 'number') {
    const n = toNumber(v);
    if (rule && typeof rule === 'object') return n > rule.between[0] && n < rule.between[1] && !(rule.not || []).includes(n);
    return n === toNumber(rule);
  }
  if (kind === 'text') return list(rule).some(r => cleanText(r) === cleanText(v));
  if (kind === 'multiple') return sameSet(v || [], rule);
  if (kind === 'rectangle') {
    const { w, h } = v || {};
    return (w === rule.width && h === rule.height) || (w === rule.height && h === rule.width);
  }
  return list(rule).includes(v);
}
export function checkAnswers(q, answers) {
  const inputs = inputsOf(q), wrong = new Set();
  const missing = inputs.filter(x => (x.kind !== 'explain' || x.required) && isEmpty(answers[x.id])).map(x => x.id);
  if (missing.length) return { missing, wrong: [] };
  for (const x of inputs) if (q.answers && x.id in q.answers && !matches(x.kind, q.answers[x.id], answers[x.id])) wrong.add(x.id);
  for (const c of q.conditions || []) {
    let ok = false;
    try { const e = evaluate(fill(c, answers)); ok = e.compared && e.result; } catch { /* not a number, so not correct */ }
    if (!ok) blanksIn(c.split('&&')[0]).forEach(id => wrong.add(id)); // only the boxes of the first clause turn red
  }
  return { missing: [], wrong: inputs.map(x => x.id).filter(id => wrong.has(id)) };
}
/* One full set of correct answers: taken from the rules, plus the question's own `example`. */
export function sampleAnswers(q) {
  const out = {};
  for (const x of inputsOf(q)) {
    const r = q.answers?.[x.id];
    if (x.kind === 'explain') out[x.id] = 'x';
    else if (r == null || r.between) continue;
    else if (x.kind === 'multiple') out[x.id] = list(r);
    else if (x.kind === 'rectangle') out[x.id] = { w: r.width, h: r.height };
    else out[x.id] = String(list(r)[0]);
  }
  return { ...out, ...(q.example || {}) };
}
export const allQuestions = t => (t.parts || []).flatMap(p => p.questions || []);
export const figuresOf = q => (q.body || []).flatMap(b => b.type === 'picture' ? [b.figure] : b.type === 'choice' ? b.options.filter(o => o?.figure).map(o => ({ ...o.figure, label: o.value })) : []);

/* ---- validation: returns a list of plain-language problems ----
   Tests can come from an AI chat, so nothing about their shape or size is taken for granted.
   A test that passes must be safe to draw: every size below also protects the page from freezing. */
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v, max = 2000) => typeof v === 'string' && v.trim() !== '' && v.length <= max;
const isNum = (v, lo = -1e9, hi = 1e9) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const isList = (v, lo, hi, ok = () => true) => Array.isArray(v) && v.length >= lo && v.length <= hi && v.every(ok);
const isPoint = p => isList(p, 2, 2, v => isNum(v, -5000, 5000));
const isShape = pts => isList(pts, 3, 20, isPoint) && [0, 1].every(k => new Set(pts.map(p => p[k])).size > 1);
const FIGURES = {
  'number-line': f => isNum(f.from) && isNum(f.to) && f.from < f.to && isList(f.marks, 1, 12, v => isNum(v, f.from, f.to)) && (f.highlight === undefined || (isList(f.highlight, 2, 2, v => isNum(v, f.from, f.to)) && f.highlight[0] < f.highlight[1])),
  pie: f => isInt(f.parts, 2, 24) && isInt(f.shaded, 0, f.parts),
  'shaded-grid': f => isInt(f.rows, 1, 12) && isInt(f.cols, 1, 12) && isList(f.shaded, 0, 144, v => isInt(v, 1, f.rows * f.cols)) && new Set(f.shaded).size === f.shaded.length,
  'circle-strips': f => isInt(f.strips, 2, 12) && isInt(f.shaded, 0, f.strips),
  'triangle-fan': f => isInt(f.parts, 2, 12) && isInt(f.shaded, 0, f.parts),
  polygon: f => isShape(f.points) && (f.dashed === undefined || isList(f.dashed, 2, 2, isPoint)),
  'rectangles-on-grid': f => isInt(f.cols, 1, 30) && isInt(f.rows, 1, 20) && isList(f.rectangles, 1, 10, r => isObj(r) && isText(r.label, 20) && isInt(r.width, 1, 30) && isInt(r.height, 1, 20) && isInt(r.x, 0, f.cols - r.width) && isInt(r.y, 0, f.rows - r.height)),
  shapes: f => isList(f.items, 1, 9, it => isObj(it) && isText(it.label, 20) && isShape(it.points)),
  'bar-chart': f => isNum(f.max, 0.001) && isNum(f.step, 0.001) && f.max / f.step <= 20 && isList(f.bars, 1, 10, b => isObj(b) && isText(b.label, 40) && isNum(b.value, 0, f.max))
};
const QUESTION_KEYS = ['skill', 'text', 'scratchpad', 'body', 'blanks', 'answers', 'conditions', 'example', 'hint', 'solution'];
export function validateTest(t) {
  const errors = [], warnings = [];
  if (!isObj(t)) return { errors: ['The file is not a test.'], warnings };
  if (typeof t.id !== 'string' || !/^[a-z0-9][a-z0-9-]{2,60}$/.test(t.id)) errors.push('"id" must be 3 to 61 lowercase letters, digits or hyphens.');
  if (typeof t.language !== 'string' || !/^[a-z]{2,3}$/.test(t.language)) errors.push('"language" must be a two or three letter code, such as "he".');
  for (const k of ['title', 'license']) if (!isText(t[k], 200)) errors.push(`"${k}" is missing or too long.`);
  for (const k of ['grade', 'credit']) if (t[k] !== undefined && !isText(t[k], 300)) errors.push(`"${k}" must be text.`);
  if (t.level !== undefined && !['warmup', 'regular', 'challenge'].includes(t.level)) errors.push('"level" must be warmup, regular or challenge.');
  if (t.picture !== undefined) {
    const { rows, colors } = isObj(t.picture) ? t.picture : {};
    if (!isList(rows, 4, 20, r => typeof r === 'string' && r.length === rows[0].length && r.length >= 4 && r.length <= 24)) errors.push('"picture": "rows" must be 4 to 20 strings of the same length, 4 to 24 characters.');
    else for (const c of new Set(rows.join(''))) if (!isObj(colors) || !Object.hasOwn(colors, c) || !/^#[0-9a-f]{6}$/i.test(colors[c])) errors.push(`"picture": no #rrggbb color for "${c}".`);
  }
  if (!isList(t.parts, 1, 12, isObj)) return { errors: [...errors, '"parts" must be a list of 1 to 12 topics.'], warnings };
  let n = 0;
  for (const p of t.parts) {
    if (!isText(p.title, 100)) errors.push('A part has no "title".');
    if (!isList(p.questions, 1, 60)) { errors.push('Every part needs a list of 1 to 60 "questions".'); continue; }
    for (const q of p.questions) {
      const at = `Question ${++n}: `, bad = m => errors.push(at + m);
      if (!isObj(q)) { bad('is not a question.'); continue; }
      try { if (shapeOk(q, bad)) meaningOk(q, bad, m => warnings.push(at + m)); } catch (e) { bad(`could not be read (${e.message}).`); }
    }
  }
  return { errors, warnings };
}
/* First the shape: types and sizes. Only if that is fine do we look at the answers. */
function shapeOk(q, report) {
  let fine = true;
  const bad = m => { fine = false; report(m); };
  for (const k of Object.keys(q)) if (!QUESTION_KEYS.includes(k)) bad(`unknown field "${k.slice(0, 30)}".`);
  for (const k of ['text', 'solution']) if (!isText(q[k])) bad(`"${k}" is missing.`);
  if (q.skill !== undefined && !isText(q.skill, 200)) bad('"skill" must be a short text.');
  if (q.scratchpad !== undefined && typeof q.scratchpad !== 'boolean') bad('"scratchpad" must be true or false.');
  if (!isText(q.hint) && !(isObj(q.hint) && Object.values(q.hint).every(h => isText(h)))) bad('"hint" is missing.');
  for (const k of ['blanks', 'answers', 'example']) if (q[k] !== undefined && !isObj(q[k])) bad(`"${k}" must be an object.`);
  if (q.conditions !== undefined && !isList(q.conditions, 1, 10, c => isText(c, 200))) bad('"conditions" must be a list of texts.');
  if (!isList(q.body, 1, 20, isObj)) { bad('"body" must be a list of 1 to 20 blocks.'); return false; }
  const figure = f => {
    if (!isObj(f) || typeof f.kind !== 'string' || !Object.hasOwn(FIGURES, f.kind)) return bad('unknown figure.');
    if (!FIGURES[f.kind](f)) bad(`the "${f.kind}" figure has a missing, wrong or too large value. See docs/FORMAT.md.`);
    if (!isText(f.alt)) bad(`a "${f.kind}" figure has no "alt" description. The AI tutor and blind pupils need it.`);
  };
  const id = v => { if (typeof v !== 'string' || !/^[a-z][a-z0-9]{0,7}$/.test(v)) bad('an id must be 1 to 8 lowercase letters or digits, starting with a letter.'); };
  for (const b of q.body) {
    if (b.type === 'line') { if (!isText(b.text)) bad('a "line" has no text.'); else blanksIn(b.text).forEach(id); }
    else if (b.type === 'choice') {
      id(b.id);
      if (b.label !== undefined && !isText(b.label)) bad('a "label" must be text.');
      if (b.multiple !== undefined && typeof b.multiple !== 'boolean') bad('"multiple" must be true or false.');
      if (!isList(b.options, 2, 12, o => isText(o, 300) || (isObj(o) && isText(o.value, 300) && (o.note === undefined || isText(o.note, 200))))) bad('"options" must be a list of 2 to 12 options.');
      else b.options.forEach(o => { if (o.figure !== undefined) figure(o.figure); });
    } else if (b.type === 'explain') { id(b.id); if (!isText(b.label)) bad('an "explain" block needs a label.'); if (b.required !== undefined && typeof b.required !== 'boolean') bad('"required" must be true or false.'); }
    else if (b.type === 'picture') figure(b.figure);
    else if (b.type === 'draw-rectangle') { id(b.id); if (!isInt(b.cols, 2, 20) || !isInt(b.rows, 2, 15)) bad('"draw-rectangle" needs 2 to 20 "cols" and 2 to 15 "rows".'); if (b.label !== undefined && !isText(b.label)) bad('a "label" must be text.'); }
    else bad('unknown block type. Use line, choice, explain, picture or draw-rectangle.');
  }
  for (const [k, b] of Object.entries(isObj(q.blanks) ? q.blanks : {})) {
    id(k);
    if (!isObj(b)) { bad(`"blanks" for "${k}" must be an object.`); continue; }
    if (b.kind !== undefined && !['number', 'text', 'select'].includes(b.kind)) bad(`"${k}" has an unknown kind.`);
    if (b.width !== undefined && !isInt(b.width, 1, 12)) bad(`the width of "${k}" must be 1 to 12.`);
    if (b.label !== undefined && !isText(b.label, 200)) bad(`the label of "${k}" must be text.`);
    if (b.kind === 'select' && !isList(b.options, 2, 12, o => isText(o, 200))) bad(`"${k}" needs a list of 2 to 12 options.`);
  }
  return fine;
}
const ruleOk = {
  number: r => isObj(r) ? isList(r.between, 2, 2, v => isNum(v)) && r.between[0] < r.between[1] && (r.not === undefined || isList(r.not, 0, 20, v => isNum(v))) : ['number', 'string'].includes(typeof r) && Number.isFinite(toNumber(r)),
  text: r => isList(list(r), 1, 20, v => isText(v, 200)),
  choice: r => isList(list(r), 1, 12, v => isText(v, 300)),
  select: r => isList(list(r), 1, 12, v => isText(v, 200)),
  multiple: r => isList(r, 1, 12, v => isText(v, 300)),
  rectangle: (r, x) => isObj(r) && isInt(r.width, 1, 20) && isInt(r.height, 1, 20) && Math.max(r.width, r.height) <= Math.max(x.cols, x.rows) && Math.min(r.width, r.height) <= Math.min(x.cols, x.rows)
};
const PROBES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '97', '1234', '0.5', '99999'];
function meaningOk(q, bad, warn) {
  const inputs = inputsOf(q), ids = inputs.map(x => x.id), before = [];
  const fail = m => { before.push(m); bad(m); };
  if (!inputs.some(x => x.kind !== 'explain')) return bad('there is nothing the page can check.');
  if (new Set(ids).size !== ids.length) return bad('two answers share the same id.');
  const conditions = q.conditions || [], inCondition = new Set(conditions.flatMap(blanksIn));
  for (const id of inCondition) if (!ids.includes(id)) fail(`a condition uses "${id}", but there is no such box.`);
  for (const id of Object.keys(q.blanks || {})) if (!ids.includes(id)) fail(`"blanks" describes "${id}", but there is no such box.`);
  for (const id of Object.keys(q.answers || {})) if (!ids.includes(id)) fail(`there is an answer for "${id}", but no such place to fill in.`);
  for (const x of inputs) {
    if (x.kind === 'explain') continue;
    const r = q.answers && Object.hasOwn(q.answers, x.id) ? q.answers[x.id] : null;
    if (r === null) { if (!inCondition.has(x.id)) fail(`no correct answer for "${x.id}".`); }
    else if (!ruleOk[x.kind](r, x)) fail(`the answer for "${x.id}" has the wrong form.`);
    else {
      const opts = x.kind === 'select' ? x.options : x.kind === 'choice' || x.kind === 'multiple' ? x.options.map(optionValue) : null;
      if (opts) for (const v of list(r)) if (!opts.includes(v)) fail(`the answer "${v}" is not one of the options of "${x.id}".`);
      if (opts && new Set(opts).size !== opts.length) fail(`"${x.id}" has the same option twice.`);
      if (opts && x.kind !== 'multiple' && list(r).length >= opts.length) fail(`every option of "${x.id}" is marked correct.`);
    }
    if (isObj(q.hint) && !isText(q.hint[x.id])) fail(`no hint for "${x.id}".`);
  }
  if (before.length) return;
  // Solve the question with its own answers.
  const s = sampleAnswers(q), done = checkAnswers(q, s);
  if (done.missing.length) return bad(`add an "example" with correct values for: ${done.missing.join(', ')}.`);
  for (const c of conditions) { let e; try { e = evaluate(fill(c, s)); } catch { return bad(`this condition cannot be calculated: ${c}`); } if (!e.compared || !blanksIn(c.split('&&')[0]).length) return bad(`every part of a condition needs a comparison, and the first part needs a box: ${c}`); }
  if (done.wrong.length) return bad(`the example answers are marked wrong: ${done.wrong.join(', ')}.`);
  // Every number box must refuse something. Otherwise the rule accepts any answer.
  for (const x of inputs) if (x.kind === 'number' && PROBES.every(v => !checkAnswers(q, { ...s, [x.id]: v }).wrong.length)) bad(`"${x.id}" accepts any number.`);
  // Recalculate every equation between backticks.
  const hints = isObj(q.hint) ? Object.values(q.hint) : [q.hint];
  let sums = 0;
  for (const span of [q.text, q.solution, ...hints, ...q.body.map(b => b.text)].flatMap(mathSpans)) {
    const filled = fill(span, s);
    let e;
    try { e = evaluate(filled); } catch (x) {
      if (!/[<>=]/.test(filled)) continue; // not an equation: a time, a list, a fraction to read
      if (x.message === 'division by zero') bad(`division by zero: ${filled}`);
      else bad(`the checker cannot calculate this: ${filled}. Use only numbers, + − × : and brackets, or write it as plain text without backticks.`);
      continue;
    }
    if (!/[<>=]/.test(filled)) continue;
    sums++;
    if (!e.result) bad(`this is not true: ${filled}`);
  }
  if (!sums) warn('has no equation the checker could test.');
  // A hint should not contain the answer, unless that number is already in the question.
  const numbersIn = v => (String(v).match(/\d[\d,]*(\.\d+)?/g) || []).map(v => toNumber(v.replace(/,+$/, '')));
  const shown = new Set([q.text, ...q.body.map(b => b.text || b.label || '')].flatMap(numbersIn));
  for (const x of inputs) if (x.kind === 'number' && !inCondition.has(x.id)) {
    const v = toNumber(s[x.id]);
    if (!shown.has(v) && numbersIn(isObj(q.hint) ? q.hint[x.id] : q.hint).includes(v)) warn(`the hint for "${x.id}" seems to contain the answer (${s[x.id]}).`);
  }
}

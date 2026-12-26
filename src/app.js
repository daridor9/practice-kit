// The practice page itself. The build step puts this file, core.js, figures.js and one test into a single HTML file.
import { esc, checkAnswers, inputsOf, optionValue, allQuestions } from './core.js';
import { figureSvg, drawingGrid } from './figures.js';

const { test, ui } = JSON.parse(document.getElementById('data').textContent);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const say = (s, v = {}) => String(s).replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m);
const QS = allQuestions(test), TOTAL = QS.length, END = TOTAL + 1, KEY = 'practice-kit:' + test.id;
const all = QS.map((_, i) => i + 1), Q = n => QS[n - 1];
let start = 1;
const PARTS = test.parts.map(p => { const from = start; start += p.questions.length; return { title: p.title, from, to: start - 1 }; });
const EMPTY = { cur: 1, ans: {}, tries: {}, st: {}, pad: {}, line: {}, log: {} };
let S = structuredClone(EMPTY), wrong = null, row = 0;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window: progress is just not kept */ } };
const A = () => S.ans[S.cur] || (S.ans[S.cur] = {});

/* ---- drawing a question ---- */
const mark = id => S.st[S.cur] === 'ok' ? 'good' : wrong ? (wrong.includes(id) ? 'bad' : 'good') : '';
const off = () => S.st[S.cur] ? 'disabled' : '';
const blank = (q, id) => {
  const b = q.blanks?.[id] || {}, kind = b.kind || 'number', name = esc(b.label || ui.answer), v = A()[id];
  if (kind === 'select') return `<select class="${mark(id)}" data-f="${id}" id="f-${id}" aria-label="${name}" ${off()}><option value="">${ui.choose}</option>${b.options.map(o => `<option value="${esc(o)}" ${v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const w = b.width || 6;
  return `<input class="n ${kind === 'text' ? 'txt' : ''} ${mark(id)}" data-f="${id}" id="f-${id}" aria-label="${name}" style="width:${kind === 'text' ? 210 : w * 14 + 24}px" maxlength="${kind === 'text' ? 60 : w === 1 ? 1 : 12}" ${kind === 'number' ? 'inputmode="decimal"' : ''} autocomplete="off" value="${esc(v)}" ${off()}>`;
};
const rich = (text, q) => esc(text).replace(/&#96;/g, '`').replace(/`([^`]*)`/g, '<span class="m">$1</span>').replace(/\[\[([a-z0-9]+)\]\]/g, (m, id) => q ? blank(q, id) : '____').replace(/\n/g, '<br>');
const option = (b, o, i) => {
  const v = optionValue(o), on = b.multiple ? (A()[b.id] || []).includes(v) : A()[b.id] === v, fig = o.figure ? figureSvg(o.figure) : '';
  return `<label class="o ${fig ? 's' : ''}">${fig}<span class="ol"><input type="${b.multiple ? 'checkbox' : 'radio'}" name="${b.id}" id="c-${b.id}-${i}" value="${esc(v)}" ${on ? 'checked' : ''} ${off()}><span>${rich(v)}${o.note ? ' ' + esc(o.note) : ''}</span></span></label>`;
};
const block = (b, q) => ({
  line: () => `<div class="row ${/^([^`]{0,4})`[^`]*`$/.test(b.text) ? 'big' : ''}"><div>${rich(b.text, q)}</div></div>`,
  choice: () => `<fieldset class="${mark(b.id)}" data-g="${b.id}"><legend class="${b.label ? '' : 'sr'}">${rich(b.label || ui.chooseAnswer)}</legend>${b.options.map((o, i) => option(b, o, i)).join('')}</fieldset>`,
  explain: () => `<label class="ex">${rich(b.label)}<textarea data-f="${b.id}" id="f-${b.id}" ${off()}>${esc(A()[b.id])}</textarea></label>`,
  picture: () => figureSvg(b.figure, ['number-line', 'rectangles-on-grid', 'shapes', 'bar-chart'].includes(b.figure.kind) ? 'fig' : 'fig small'),
  'draw-rectangle': () => `<p>${rich(b.label || '')}</p><div data-draw="${b.id}" class="dr ${mark(b.id)}">${drawingGrid(b.cols, b.rows, ui.gridHelp)}</div>`
})[b.type]();

const pic = test.picture, cells = pic ? pic.rows.join('') : '';
if (pic) { $('#pic').style.gridTemplateColumns = `repeat(${pic.rows[0].length},1fr)`; $('#pic').innerHTML = '<i></i>'.repeat(cells.length); $('#pic').setAttribute('aria-label', ui.hiddenPicture); } else $('#pic').remove();
const STEP = [37, 41, 43, 47].find(p => cells.length % p) || 1;
const go = n => { S.cur = n; wrong = null; draw(); $('#qh').focus({ preventScroll: true }); const m = $('main'); if (m.getBoundingClientRect().top < 0) m.scrollIntoView(); };
const head = () => {
  if (pic) $$('#pic i').forEach((e, j) => { e.style.background = S.st[(j * STEP) % cells.length % TOTAL + 1] ? pic.colors[cells[j]] : ''; });
  const btn = (n, label, cls = '') => `<button data-go="${n}" id="go-${n}" class="${cls}" ${S.cur === n ? 'aria-current="true"' : ''} ${n < END ? `aria-label="${ui.question} ${n}${S.st[n] === 'ok' ? ', ' + ui.solved : S.st[n] ? ', ' + ui.seen : ''}"` : ''}>${label}</button>`;
  $('#map').innerHTML = PARTS.map((p, i) => `<div><b>${esc(p.title)}</b><div>${all.slice(p.from - 1, p.to).map(n => btn(n, n, S.st[n] || '')).join('')}${i === PARTS.length - 1 ? btn(END, ui.summary, 'wide') : ''}</div></div>`).join('');
};
function draw(msg = '') {
  head(); save();
  if (S.cur === END) return summary();
  const n = S.cur, q = Q(n), st = S.st[n], wrote = inputsOf(q).some(x => x.kind === 'explain' && x.required && A()[x.id]);
  $('#main').innerHTML = `<div class="card"><p class="part">${esc(PARTS.find(p => n <= p.to).title)}</p><h2 tabindex="-1" id="qh">${ui.question} ${n}</h2><p class="lead">${rich(q.text)}</p>${(q.body || []).map(b => block(b, q)).join('')}
  <div id="msg" aria-live="polite">${msg}${st ? `<div class="ms"><h3>${ui.solution}</h3><p>${rich(q.solution)}</p>${wrote ? `<p>${ui.compare}</p>` : ''}</div>` : ''}</div>
  <div class="act">${st ? `<button class="b p" data-go="${n + 1}" id="next">${n === TOTAL ? ui.toSummary : ui.next}</button><button class="b" id="re">${ui.tryAgain}</button>` : `<button class="b p" id="chk">${ui.check}</button>${(S.tries[n] || 0) > 1 ? `<button class="b" id="sol">${ui.showSolution}</button>` : ''}<button class="b" data-go="${n + 1}">${n === TOTAL ? ui.toSummary : ui.skip}</button>`}${n > 1 ? `<button class="b" data-go="${n - 1}">${ui.previous}</button>` : ''}<button class="b" id="ask">${ui.copyQuestion}</button></div><p id="askm" aria-live="polite"></p>
  <details ${q.scratchpad || S.pad[n] ? 'open' : ''}><summary>${ui.pad}</summary><p><b>${ui.padOnly}</b></p><p>${ui.padHelp}</p><div id="pad">${Array.from({ length: 84 }, (_, i) => `<input id="p${i}" data-p="${i}" class="${(S.line[n] || []).includes(i / 12 | 0) ? 'u' : ''}" maxlength="1" autocomplete="off" aria-label="${say(ui.cell, { row: (i / 12 | 0) + 1, col: i % 12 + 1 })}" value="${esc((S.pad[n] || {})[i])}">`).join('')}</div><div class="act"><button class="b" id="ul">${ui.padLine}</button><button class="b" id="clr">${ui.padClear}</button></div></details></div>`;
  $$('[data-draw]').forEach(drawing);
}
function check() {
  const n = S.cur, q = Q(n), { missing, wrong: bad } = checkAnswers(q, A()), inputs = inputsOf(q);
  if (missing.length) {
    wrong = null;
    const words = missing.every(id => inputs.find(x => x.id === id).kind === 'explain');
    $('#msg').innerHTML = `<div class="ms"><h3>${ui.notDone}</h3><p>${words ? ui.missingWords : ui.missing}</p>${S.pad[n] && !words ? `<p>${ui.padNotChecked}</p>` : ''}</div>`;
    $('#f-' + missing[0])?.focus();
    return;
  }
  S.tries[n] = (S.tries[n] || 0) + 1;
  if (!bad.length) {
    wrong = null; S.st[n] = 'ok';
    draw(`<div class="mo"><h3>${S.tries[n] === 1 ? ui.rightFirst : ui.rightLater}</h3></div>`);
    $('#next').focus({ preventScroll: true });
  } else {
    wrong = bad; (S.log[n] || (S.log[n] = [])).push(readable(n));
    const hints = typeof q.hint === 'string' ? [q.hint] : [...new Set(bad.map(id => q.hint[id]))];
    draw(`<div class="mn"><h3>${bad.length < inputs.filter(x => x.kind !== 'explain').length ? ui.partly : ui.notYet}</h3>${hints.map(h => `<p>${rich(h)}</p>`).join('')}</div>`);
    $('#chk').focus({ preventScroll: true });
  }
  $('#msg').scrollIntoView({ block: 'nearest' });
}
/* Draw a rectangle on squared paper, with the mouse, a finger or the arrow keys. */
function drawing(host) {
  const id = host.dataset.draw, g = $('svg', host), r = $('#sq', host), b = Q(S.cur).body.find(x => x.id === id), W = b.cols, H = b.rows, clamp = (v, m) => Math.max(0, Math.min(m, v));
  const show = () => { const v = A()[id]; if (!v) return; r.setAttribute('visibility', 'visible'); for (const [k, z] of [['x', v.x], ['y', v.y], ['width', v.w], ['height', v.h]]) r.setAttribute(k, z * 40); };
  const set = v => { A()[id] = v; host.classList.remove('bad', 'good'); show(); save(); };
  const at = e => { const c = g.getBoundingClientRect(), k = (W * 40 + 4) / c.width; return [clamp(Math.round(((e.clientX - c.left) * k - 2) / 40), W), clamp(Math.round(((e.clientY - c.top) * k - 2) / 40), H)]; };
  let from = null;
  g.onpointerdown = e => { if (S.st[S.cur]) return; from = at(e); g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (!from) return; const p = at(e), w = Math.abs(p[0] - from[0]), h = Math.abs(p[1] - from[1]); if (w && h) set({ x: Math.min(p[0], from[0]), y: Math.min(p[1], from[1]), w, h }); };
  g.onpointerup = g.onpointercancel = () => { from = null; };
  g.onkeydown = e => { const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (!d || S.st[S.cur]) return; e.preventDefault(); const v = A()[id] || { x: 0, y: 0, w: 1, h: 1 }; set({ ...v, w: Math.max(1, Math.min(W - v.x, v.w + d[0])), h: Math.max(1, Math.min(H - v.y, v.h + d[1])) }); };
  show();
}
/* ---- text for the AI tutor ---- */
const readable = n => {
  const a = S.ans[n] || {}, inputs = inputsOf(Q(n)), counted = inputs.filter(x => x.kind !== 'explain' && x.kind !== 'rectangle');
  return inputs.filter(x => a[x.id] != null && a[x.id] !== '').map(x => {
    const v = a[x.id];
    if (x.kind === 'rectangle') return say(ui.drew, v);
    if (x.kind === 'explain') return `${ui.words}: ${v}`;
    return `${ui.answer}${counted.length > 1 ? ' ' + (counted.indexOf(x) + 1) : ''}: ${Array.isArray(v) ? v.join(' ; ') : v}`;
  }).join(' | ') || ui.nothingYet;
};
const askText = n => [say(ui.askIntro, { n, title: test.title }), `${ui.question}: ${$('.lead').textContent}`, `${ui.iWrote}: ${readable(n)}`, S.st[n] ? ui.askSeen : ui.askHint].join('\n');
const groups = () => ({ first: all.filter(n => S.st[n] === 'ok' && S.tries[n] === 1), later: all.filter(n => S.st[n] === 'ok' && S.tries[n] > 1), seen: all.filter(n => S.st[n] === 'shown'), left: all.filter(n => !S.st[n]) });
const written = () => all.flatMap(n => inputsOf(Q(n)).filter(x => x.kind === 'explain' && (S.ans[n] || {})[x.id]).map(x => [n, S.ans[n][x.id]]));
const summaryText = () => {
  const g = groups(), f = a => a.join(', ') || ui.none, tries = all.filter(n => (S.log[n] || []).length);
  return [`${ui.summary}: ${test.title}`, `${ui.first} (${g.first.length}/${TOTAL}): ${f(g.first)}`, `${ui.later}: ${f(g.later)}`, `${ui.seenCount}: ${f(g.seen)}`, `${ui.left}: ${f(g.left)}`, '', `${ui.wrongTries}: ${tries.length ? '' : ui.none}`, ...tries.map(n => `${ui.question} ${n}: ${S.log[n].join(' // ')}`), '', `${ui.inWords}: ${written().length ? '' : ui.none}`, ...written().map(([n, t]) => `${ui.question} ${n}: ${t}`), '', ui.pleaseReview].join('\n');
};
async function copy(text, out) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { const x = document.createElement('textarea'); x.value = text; document.body.append(x); x.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } x.remove(); }
  if (ok) out.textContent = ui.copied; else out.innerHTML = `<label>${ui.copyFailed}<textarea readonly>${esc(text)}</textarea></label>`;
}
function summary() {
  const g = groups(), hard = [...g.later, ...g.seen].sort((a, b) => a - b), w = written();
  $('#main').innerHTML = `<div class="card"><h2 tabindex="-1" id="qh">${g.left.length ? ui.soFar : ui.finished}</h2>
  <div class="stats">${[[g.first, ui.first], [g.later, ui.later], [g.seen, ui.seenCount], [g.left, ui.left]].map(([a, l]) => `<div><span class="num">${a.length}</span>${l}</div>`).join('')}</div>
  <h3>${ui.byTopic}</h3>${PARTS.map(p => { const c = g.first.filter(n => n >= p.from && n <= p.to).length, t = p.to - p.from + 1; return `<div class="bar">${esc(p.title)}<span><i style="width:${c / t * 100}%"></i></span><b class="m">${c} / ${t}</b></div>`; }).join('')}
  ${hard.length ? `<p>${ui.reviewThese}: ${hard.join(', ')}</p>` : ''}
  <div class="act">${g.left.length ? `<button class="b p" data-go="${g.left[0]}">${ui.keepGoing} ${g.left[0]}</button>` : ''}${hard.length ? `<button class="b" id="again">${ui.practiseHard}</button>` : ''}</div>
  ${w.length ? `<h3>${ui.inWords}</h3>${w.map(([n, t]) => `<p><b>${ui.question} ${n}:</b> ${esc(t)}</p>`).join('')}` : ''}
  <h3>${ui.sendTitle}</h3><p>${ui.sendHelp}</p><div class="act"><button class="b" id="cp">${ui.copySummary}</button><button class="b" id="rs">${ui.restart}</button></div><p id="askm" aria-live="polite"></p></div>`;
}
const reset = ns => { for (const n of ns) for (const k of ['ans', 'tries', 'st', 'pad', 'line', 'log']) delete S[k][n]; };

/* ---- events ---- */
const ACTIONS = {
  chk: check,
  sol: n => { S.st[n] = 'shown'; wrong = null; draw(); $('#next').focus({ preventScroll: true }); },
  re: n => { delete S.ans[n]; delete S.st[n]; go(n); },
  ul: n => { const l = S.line[n] || (S.line[n] = []), i = l.indexOf(row); i < 0 ? l.push(row) : l.splice(i, 1); $$('#pad input').forEach((x, j) => x.classList.toggle('u', l.includes(j / 12 | 0))); save(); },
  clr: n => { delete S.pad[n]; delete S.line[n]; $$('#pad input').forEach(x => { x.value = ''; x.className = ''; }); save(); },
  ask: n => copy(askText(n), $('#askm')),
  cp: () => copy(summaryText(), $('#askm')),
  again: () => { const g = groups(), h = [...g.later, ...g.seen].sort((a, b) => a - b); reset(h); go(h[0]); },
  rs: (n, b) => { if (b.dataset.sure) { reset(all); go(1); } else { b.dataset.sure = 1; b.textContent = ui.restartSure; } }
};
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) go(+b.dataset.go); else ACTIONS[b.id]?.(S.cur, b); });
document.addEventListener('input', e => {
  const t = e.target, n = S.cur;
  if (t.dataset.p) {
    const p = S.pad[n] || (S.pad[n] = {}), i = +t.dataset.p;
    // Below a drawn line the cursor moves right to left, as in column addition.
    if (t.value.trim()) { p[i] = t.value; const back = (S.line[n] || []).includes((i / 12 | 0) - 1); if (back ? i % 12 > 0 : i % 12 < 11) $('#p' + (back ? i - 1 : i + 1)).focus(); } else delete p[i];
  } else if (t.dataset.f) { A()[t.dataset.f] = t.value; t.classList.remove('bad', 'good'); }
  else if (t.name) { A()[t.name] = t.type === 'checkbox' ? $$(`input[name="${t.name}"]:checked`).map(x => x.value) : t.value; t.closest('fieldset').classList.remove('bad', 'good'); }
  save();
});
document.addEventListener('focusin', e => { if (e.target.dataset.p) { row = e.target.dataset.p / 12 | 0; e.target.select(); } });
document.addEventListener('keydown', e => {
  const t = e.target;
  if (t.dataset?.p) { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -12, ArrowDown: 12 }[e.key]; if (d) { e.preventDefault(); $('#p' + (+t.dataset.p + d))?.focus(); } else if (e.key === 'Backspace' && !t.value) { e.preventDefault(); $('#p' + (t.dataset.p - 1))?.focus(); } }
  else if (e.key === 'Enter' && t.matches?.('input.n[data-f]')) { e.preventDefault(); check(); }
});
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o?.cur && o.cur <= END) S = { ...S, ...o }; } catch { /* start fresh */ }
draw();

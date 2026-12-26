// Builds the three files a parent downloads, and the zip around them. Runs in Node and in the browser.
import { esc, allQuestions, inputsOf, optionValue, figuresOf, blanksIn } from './core.js';

const plain = s => String(s ?? '').replace(/\[\[[a-z0-9]+\]\]/g, '____').replace(/`/g, '');
const put = (tpl, values) => tpl.replace(/\{\{([a-zA-Z]+)\}\}/g, (m, k) => k in values ? values[k] : m);
export const jsonForScript = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');

export function answerKey(test, ui) {
  return allQuestions(test).map((q, i) => [
    `${ui.question} ${i + 1}`, plain(q.text),
    ...(q.body || []).flatMap(b => b.type === 'line' ? [plain(b.text)] : b.type === 'choice' ? [b.label && plain(b.label), b.options.map(o => plain(optionValue(o) + (o.note ? ' ' + o.note : ''))).join(' | ')] : b.type === 'explain' ? [plain(b.label) + ' ____'] : []),
    ...figuresOf(q).map(f => `${ui.figure}${f.label ? ' ' + f.label : ''}: ${plain(f.alt)}`),
    `${ui.solution}: ${plain(q.solution)}`
  ].filter(Boolean).join('\n')).join('\n\n');
}
// What each question practises, by part. An AI chat that writes a new version gets this list and not the questions,
// so that it cannot reword them.
export const skillList = test => test.parts.map(p => `# ${plain(p.title)}\n${p.questions.map(q => `- ${plain(q.skill || q.text)}`).join('\n')}`).join('\n\n');
export function rounds(test, ui) {
  let from = 1; const mid = Math.ceil(test.parts.length / 2);
  return test.parts.map((p, i) => { const to = from + p.questions.length - 1, s = put(ui.round, { n: i + 1, from, to, title: p.title }) + (i + 1 === mid && test.parts.length > 1 ? ' ' + ui.roundBreak : ''); from = to + 1; return s; }).join('\n');
}
export function makePackage(test, a) {
  const { ui } = a, qs = allQuestions(test);
  const nums = f => qs.map((q, i) => f(q) ? i + 1 : 0).filter(Boolean).join(', ') || ui.none;
  const tutor = put(a.tutor, {
    title: test.title, grade: test.grade || '', count: qs.length, rounds: rounds(test, ui),
    explained: nums(q => inputsOf(q).some(x => x.kind === 'explain' && x.required)),
    manyAnswers: nums(q => q.conditions?.length || Object.values(q.answers || {}).some(r => r?.between)),
    answerKey: answerKey(test, ui)
  });
  const cc = test.license === 'CC-BY-4.0', by = test.credit || test.title;
  const licence = cc ? 'CC BY 4.0, https://creativecommons.org/licenses/by/4.0/' : test.license;
  const credits = `<p class="credits"><b>${esc(ui.beta)}</b> ${esc(ui.questionsBy)}: ${esc(by)}. ${cc ? '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>' : esc(test.license)}. ${esc(ui.sayChanges)} ${esc(ui.codeBy)}: <a href="https://github.com/daridor9/practice-kit">practice-kit</a>, MIT.</p>`;
  const common = { notice: a.notice.replace(/--+/g, '-'), credits, lang: esc(test.language), dir: ui.dir, title: esc(test.title) };
  return {
    '1-START-HERE.html': put(a.guide, { ...common, count: qs.length, tutor: esc(tutor) }),
    '2-practice.html': put(a.page, { ...common, style: a.style, data: jsonForScript({ test, ui }), app: a.app }),
    '3-for-ai-tutor.txt': `${tutor}\n${ui.questionsBy}: ${by}. ${licence}. ${ui.sayChanges} ${ui.codeBy}: practice-kit, MIT, https://github.com/daridor9/practice-kit\n`
  };
}

/* The page saves progress under the test's id. Adding a fingerprint of the content means that two different tests
   never share progress, even if an AI chat gave them the same id. */
export function withOwnId(test) {
  const { id, ...rest } = test;
  const base = id.replace(/-x[0-9a-f]{8}$/, '').slice(0, 50).replace(/-+$/, '');
  return { ...test, id: `${base}-x${crc32(new TextEncoder().encode(JSON.stringify(rest))).toString(16).padStart(8, '0')}` };
}

/* A minimal zip writer (files are stored, not compressed). */
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function makeZip(files, folder) {
  const enc = new TextEncoder(), body = [], index = []; let at = 0, count = 0;
  const head = (size, set) => { const b = new Uint8Array(size), v = new DataView(b.buffer); set(v); return b; };
  for (const [name, text] of Object.entries(files)) {
    const nm = enc.encode(`${folder}/${name}`), data = enc.encode(text), crc = crc32(data), start = at;
    const fields = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, nm.length, true); };
    const local = head(30, v => { v.setUint32(0, 0x04034b50, true); fields(v, 4); });
    index.push(head(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); fields(v, 6); v.setUint32(42, start, true); }), nm);
    body.push(local, nm, data); at += 30 + nm.length + data.length; count++;
  }
  const size = index.reduce((s, b) => s + b.length, 0);
  const end = head(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, count, true); v.setUint16(10, count, true); v.setUint32(12, size, true); v.setUint32(16, at, true); });
  const out = new Uint8Array(at + size + 22); let o = 0;
  for (const b of [...body, ...index, end]) { out.set(b, o); o += b.length; }
  return out;
}

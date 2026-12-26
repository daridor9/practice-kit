// npm run build   Writes the website and one zip per test to dist/.
import fs from 'node:fs';
import path from 'node:path';
import { allQuestions, esc } from '../src/core.js';
import { makePackage, makeZip, jsonForScript, skillList } from '../src/package.js';
import { ROOT, read, join, assets, testFiles, validate, locales } from './lib.mjs';
const out = path.join(ROOT, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
const grades = {}, ready = [], LEVELS = { warmup: 'חימום', regular: 'רגיל', challenge: 'אתגר' };
for (const f of testFiles()) {
  const test = JSON.parse(read(f)), { errors } = validate(test);
  if (errors.length) { console.error(`${f}\n  ${errors.join('\n  ')}`); process.exit(1); }
  const files = makePackage(test, assets(test.language)), dir = path.join(out, test.id);
  fs.mkdirSync(dir);
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  fs.writeFileSync(path.join(out, test.id + '.zip'), makeZip(files, test.id));
  const letter = /כיתה ([א-ו])'/.exec(test.title)?.[1] || '?', level = test.level || 'regular';
  (grades[letter] ||= {})[level] = test;
  ready.push({ id: test.id, title: test.title, grade: test.grade, count: allQuestions(test).length, skills: skillList(test) });
  console.log(`built ${test.id}`);
}
const kits = Object.fromEntries(locales().map(l => [l, assets(l)]));
// One card for each grade, with a button for each level it has.
const cards = [], downloads = [];
for (const [letter, tests] of Object.entries(grades).sort(([a], [b]) => a.localeCompare(b))) {
  const levels = Object.keys(LEVELS).filter(l => tests[l]), main = tests.regular || tests[levels[0]], one = levels.length === 1;
  cards.push(`<div class="card"><span class="big" aria-hidden="true">${letter}'</span><div class="in"><b>כיתה ${letter}'</b><small>${esc(main.parts.map(p => p.title).join(', '))}</small>${levels.map(l => `<a class="b ${l}" href="${tests[l].id}/2-practice.html" aria-label="כיתה ${letter}', ${LEVELS[l]}, ${allQuestions(tests[l]).length} שאלות">${one ? 'מתחילים' : LEVELS[l]} <span>${allQuestions(tests[l]).length} שאלות</span></a>`).join('')}</div></div>`);
  for (const l of levels) downloads.push(`<a class="b" href="${tests[l].id}.zip" download>כיתה ${letter}'${one ? '' : ', ' + LEVELS[l]}</a>`);
}
const values = { cards: cards.join('\n'), downloads: downloads.join(' '), data: jsonForScript({ kits, ready, topics: JSON.parse(read('locales/he/topics.json')), template: read('prompts/make-a-test.md'), format: read('docs/FORMAT.md') }), app: join('core.js', 'package.js', 'request.js', 'maker.js') };
fs.writeFileSync(path.join(out, 'index.html'), read('src/site.html').replace(/\{\{(\w+)\}\}/g, (m, k) => values[k] ?? m));
console.log('built index.html');

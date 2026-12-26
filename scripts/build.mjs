// npm run build   Writes the website and one zip per test to dist/.
import fs from 'node:fs';
import path from 'node:path';
import { allQuestions, esc } from '../src/core.js';
import { makePackage, makeZip, jsonForScript, skillList } from '../src/package.js';
import { ROOT, read, join, assets, testFiles, validate, locales } from './lib.mjs';
const out = path.join(ROOT, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
const cards = [], downloads = [], ready = [];
for (const f of testFiles()) {
  const test = JSON.parse(read(f)), { errors } = validate(test);
  if (errors.length) { console.error(`${f}\n  ${errors.join('\n  ')}`); process.exit(1); }
  const files = makePackage(test, assets(test.language)), dir = path.join(out, test.id);
  fs.mkdirSync(dir);
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  fs.writeFileSync(path.join(out, test.id + '.zip'), makeZip(files, test.id));
  const letter = /כיתה ([א-ו])'/.exec(test.title)?.[1] || '?';
  cards.push(`<a class="card" href="${test.id}/2-practice.html"><span class="big" aria-hidden="true">${letter}'</span><span class="in"><b>כיתה ${letter}'</b><small>${allQuestions(test).length} שאלות: ${esc(test.parts.map(p => p.title).join(', '))}</small><span class="b">מתחילים</span></span></a>`);
  downloads.push(`<a class="b" href="${test.id}.zip" download>חבילה לכיתה ${letter}'</a>`);
  ready.push({ id: test.id, title: test.title, grade: test.grade, count: allQuestions(test).length, skills: skillList(test) });
  console.log(`built ${test.id}`);
}
const kits = Object.fromEntries(locales().map(l => [l, assets(l)]));
// Grade 6 has no ready test yet, so its card leads to the form.
if (!cards.some(c => c.includes("כיתה ו'"))) cards.push(`<a class="card soon" href="#make"><span class="big" aria-hidden="true">ו'</span><span class="in"><b>כיתה ו'</b><small>עוד אין תרגול מוכן. עם מבוגר אפשר להכין אחד לפי נושאים.</small><span class="b">להכין תרגול</span></span></a>`);
const values = { cards: cards.join('\n'), downloads: downloads.join(' '), data: jsonForScript({ kits, ready, topics: JSON.parse(read('locales/he/topics.json')), template: read('prompts/make-a-test.md'), format: read('docs/FORMAT.md') }), app: join('core.js', 'package.js', 'request.js', 'maker.js') };
fs.writeFileSync(path.join(out, 'index.html'), read('src/site.html').replace(/\{\{(\w+)\}\}/g, (m, k) => values[k] ?? m));
console.log('built index.html');

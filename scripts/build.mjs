// npm run build   Writes the website and one zip per test to dist/.
import fs from 'node:fs';
import path from 'node:path';
import { allQuestions, esc } from '../src/core.js';
import { makePackage, makeZip, jsonForScript, skillList } from '../src/package.js';
import { ROOT, read, join, assets, testFiles, validate, locales } from './lib.mjs';
const out = path.join(ROOT, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out);
const cards = [], ready = [];
for (const f of testFiles()) {
  const test = JSON.parse(read(f)), { errors } = validate(test);
  if (errors.length) { console.error(`${f}\n  ${errors.join('\n  ')}`); process.exit(1); }
  const files = makePackage(test, assets(test.language)), dir = path.join(out, test.id);
  fs.mkdirSync(dir);
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  fs.writeFileSync(path.join(out, test.id + '.zip'), makeZip(files, test.id));
  cards.push(`<li><b>${esc(test.title)}</b><br>${esc(test.grade || '')}. ${allQuestions(test).length} שאלות.<br><a class="b" href="${test.id}/2-practice.html">לנסות עכשיו</a> <a class="b" href="${test.id}.zip" download>הורדת החבילה</a></li>`);
  ready.push({ id: test.id, title: test.title, grade: test.grade, count: allQuestions(test).length, skills: skillList(test) });
  console.log(`built ${test.id}`);
}
const kits = Object.fromEntries(locales().map(l => [l, assets(l)]));
const values = { cards: cards.join('\n'), data: jsonForScript({ kits, ready, topics: JSON.parse(read('locales/he/topics.json')), template: read('prompts/make-a-test.md'), format: read('docs/FORMAT.md') }), app: join('core.js', 'package.js', 'request.js', 'maker.js') };
fs.writeFileSync(path.join(out, 'index.html'), read('src/site.html').replace(/\{\{(\w+)\}\}/g, (m, k) => values[k] ?? m));
console.log('built index.html');

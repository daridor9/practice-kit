import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateTest } from '../src/core.js';
export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const locales = () => fs.readdirSync(path.join(ROOT, 'locales')).sort();
export const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
export const testFiles = () => fs.readdirSync(path.join(ROOT, 'tests')).sort().map(d => `tests/${d}/test.json`).filter(p => fs.existsSync(path.join(ROOT, p)));
// validateTest checks the file itself. This also checks that its language can be built.
export const validate = test => {
  const r = validateTest(test);
  if (typeof test?.language === 'string' && !locales().includes(test.language)) r.errors.push(`There is no "${test.language}" language yet. Available: ${locales().join(', ')}.`);
  return r;
};
// Our modules use only named exports and unique names, so joining them needs no bundler.
export const join = (...files) => files.map(f => read('src/' + f).replace(/^import .*;$/gm, '').replace(/^export (?=(async )?(const|function))/gm, '')).join('\n');
export const assets = lang => ({ ui: JSON.parse(read(`locales/${lang}/ui.json`)), guide: read(`locales/${lang}/guide.html`), tutor: read(`locales/${lang}/tutor.txt`), page: read('src/page.html'), notice: read('LICENSE'), style: read('src/style.css'), app: join('core.js', 'figures.js', 'app.js') });

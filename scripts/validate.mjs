// npm run check [file ...]   Checks test files. With no file, checks every test in tests/.
import fs from 'node:fs';
import { allQuestions } from '../src/core.js';
import { ROOT, testFiles, validate } from './lib.mjs';
import path from 'node:path';
const files = process.argv.slice(2);
let failed = false;
for (const f of files.length ? files : testFiles().map(p => path.join(ROOT, p))) {
  let test, r;
  try { test = JSON.parse(fs.readFileSync(f, 'utf8')); r = validate(test); } catch (e) { r = { errors: [`Not valid JSON: ${e.message}`], warnings: [] }; }
  console.log(`${r.errors.length ? 'FAILED' : 'OK    '} ${path.relative(process.cwd(), f)}${r.errors.length ? '' : ` (${allQuestions(test).length} questions)`}`);
  r.errors.forEach(e => console.log('  error    ' + e));
  r.warnings.forEach(e => console.log('  by hand  ' + e));
  failed ||= r.errors.length > 0;
}
process.exit(failed ? 1 : 0);

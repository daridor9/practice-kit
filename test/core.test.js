import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, toNumber, checkAnswers, validateTest, sampleAnswers, allQuestions } from '../src/core.js';
import { makePackage, makeZip, jsonForScript, skillList, withOwnId } from '../src/package.js';
import { buildPrompt, missingIn, scopeNotes, gradeOfTest } from '../src/request.js';
import { figureSvg } from '../src/figures.js';
import { assets, testFiles, read, validate } from '../scripts/lib.mjs';

const load = () => JSON.parse(read('tests/he-grade3-maths-a/test.json'));
const ok = s => evaluate(s).result;

test('calculator: order of operations, chains and conditions', () => {
  assert.ok(ok('72 − 24 : 8 + 5 = 74'));
  assert.ok(ok('30 + 4 × (15 − 9) = 30 + 24 = 54'));
  assert.ok(ok('1/8 < 1/6'));
  assert.ok(!ok('5,728 + 694 = 6,322'));
  assert.ok(!ok('6 × 6 = 36 && 4 != 4'));
  for (const bad of ['940, 965', '2 +', '(2', 'alert(1)', '? = 3']) assert.throws(() => evaluate(bad));
});
test('every question accepts its own answers and refuses empty ones', () => {
  for (const f of testFiles()) for (const q of allQuestions(JSON.parse(read(f)))) {
    assert.deepEqual(checkAnswers(q, sampleAnswers(q)), { missing: [], wrong: [] });
    assert.ok(checkAnswers(q, {}).missing.length);
  }
});
test('answers are marked one by one', () => {
  const g3 = allQuestions(load());
  assert.deepEqual(checkAnswers(g3[5], { a: '3,843', b: '1' }).wrong, ['b']);
  assert.deepEqual(checkAnswers(g3[2], { a: '2,550', b: '2550' }).wrong, ['b']);
  assert.deepEqual(checkAnswers(g3[2], { a: '2,550', b: '2,400' }).wrong, ['b']);
  const pairs = { body: [{ type: 'line', text: '[[a]] [[b]] [[c]] [[d]]' }], conditions: ['[[a]] × [[b]] = 36', '[[c]] × [[d]] = 36 && [[c]] != [[a]] && [[c]] != [[b]]'] };
  assert.deepEqual(checkAnswers(pairs, { a: '4', b: '9', c: '9', d: '4' }).wrong, ['c', 'd']);
  assert.deepEqual(checkAnswers(pairs, { a: '4', b: '9', c: '6', d: '6' }).wrong, []);
});
test('the checker finds mistakes', () => {
  const broken = change => { const t = load(); change(t.parts[1].questions[0], t); return validateTest(t).errors.join('\n'); };
  assert.equal(broken(() => {}), '');
  assert.match(broken(q => { q.answers.a = 3743; }), /not true: 2,468 \+ 1,375 = 3743/);
  assert.match(broken(q => { delete q.answers.b; }), /no correct answer for "b"/);
  assert.match(broken(q => { delete q.solution; }), /"solution" is missing/);
  assert.match(broken(q => { q.solution = '`2 + 2 = 5`'; }), /not true/);
  assert.match(broken((q, t) => { delete t.parts[0].questions[2].body[0].figure.alt; }), /alt/);
  assert.ok(validateTest(null).errors.length);
});
test('the calculator is exact and refuses what it cannot do', () => {
  assert.ok(ok('1/3 × 3 = 1') && ok('0.1 + 0.2 = 0.3') && ok('1,234.5 = 1234.5') && ok('2 - -3 = 5'));
  assert.ok(!ok('1 = 1.0000000005'));
  for (const bad of ['1 : 0 > 100', '9007199254740992 = 9007199254740993', '1,23 = 123', '(' .repeat(400)]) assert.throws(() => evaluate(bad));
  assert.equal(evaluate('5').compared, false);
  assert.equal(evaluate('1 = 1 && 5').compared, false);
});
test('a tight fraction is one number when dividing', () => {
  assert.ok(ok('3/4 : 1/8 = 6') && ok('6 : 1/3 = 18') && ok('2/3 × 4/5 = 8/15') && ok('20 : 4 : 5 = 1') && ok('10 / 40 = 1/4'));
  assert.ok(!ok('3/4 : 1/8 = 3/32'));
  for (const bad of ['1/0 = 1', '1/2/3 = 1/6 7']) assert.throws(() => evaluate(bad));
});
test('numbers with odd commas are not read as something else', () => {
  assert.equal(toNumber('3,052'), 3052);
  assert.equal(toNumber(' .5 '), 0.5);
  for (const v of ['1,2,3', '12,64', '1e3', '--1', '']) assert.ok(Number.isNaN(toNumber(v)));
});
test('wrong shapes and dangerous sizes are refused', () => {
  const g3 = () => JSON.parse(read('tests/he-grade3-maths-a/test.json'));
  const broken = change => { const t = g3(); change(allQuestions(t), t); return validateTest(t).errors.length; };
  const fig = (q, k) => q.body.find(b => b.figure?.kind === k).figure;
  assert.equal(broken(() => {}), 0);
  const cases = {
    'chart that never ends': q => Object.assign(fig(q[16], 'bar-chart'), { max: 0, step: 0 }),
    'tiny chart step': q => { fig(q[16], 'bar-chart').step = 0.0001; },
    'marks as text': q => { fig(q[2], 'number-line').marks = '2000'; },
    'huge grid': q => { fig(q[14], 'rectangles-on-grid').cols = 1e9; },
    'options as text': q => { q[18].blanks.a.options = 'סנטימטר'; },
    'inherited language name': (q, t) => { t.language = 'constructor'; },
    'condition without a comparison': q => { delete q[0].answers; q[0].conditions = ['[[a]]']; q[0].example = { a: '1' }; },
    'condition that is always true': q => { delete q[0].answers; q[0].conditions = ['[[a]] = [[a]]']; q[0].example = { a: '1' }; },
    'null question': (q, t) => { t.parts[0].questions[0] = null; },
    'body as text': q => { q[0].body = 'x'; },
    'unknown level': (q, t) => { t.level = 'hard"><b>'; },
    'markup in an id': q => { q[1].body[0].id = 'a"onclick="x'; },
    'markup in a width': q => { q[10].blanks.a.width = '3px"><b>'; },
    'markup in a color': (q, t) => { t.picture.colors.r = 'red;background:url(x)'; },
    'huge picture': (q, t) => { t.picture.rows = Array(5000).fill('r'.repeat(5000)); },
    'misspelled field': q => { q[0].answer = q[0].answers; }
  };
  for (const [name, change] of Object.entries(cases)) assert.ok(broken(change) > 0, name);
});
test('the checker points at hints that give the answer', () => {
  const t = load(); t.parts[1].questions[0].hint.a = 'התשובה היא 3,843';
  assert.match(validateTest(t).warnings.join(), /hint for "a" seems to contain the answer/);
});
test('an equation the checker cannot calculate is refused', () => {
  const t = load(); t.parts[1].questions[0].solution = '`2^3 = 8`';
  assert.match(validateTest(t).errors.join(), /cannot calculate/);
});
test('a language that cannot be built is refused before building', () => {
  assert.deepEqual(validate(load()).errors, []);
  assert.match(validate({ ...load(), language: 'zz' }).errors.join(), /no "zz" language/);
});
test('correct answers from the review are accepted', () => {
  const q = { body: [{ type: 'line', text: '[[a]]' }], blanks: { a: { kind: 'text' } }, answers: { a: 'חמש שביעיות' } };
  for (const v of ['חמש שביעיות', 'חמש-שביעיות', ' חמש  שביעיות. ']) assert.deepEqual(checkAnswers(q, { a: v }).wrong, [], v);
  assert.deepEqual(checkAnswers(q, { a: 'חמישה שביעיות' }).wrong, ['a']);
});
test('every downloaded file carries its licence', () => {
  for (const text of Object.values(makePackage(load(), assets('he')))) { assert.match(text, /creativecommons\.org\/licenses\/by\/4\.0/); assert.match(text, /MIT/); assert.match(text, /daridor9 and contributors/); }
  assert.match(makePackage(load(), assets('he'))['2-practice.html'], /Permission is hereby granted/);
});
test('the package holds three files, the answer key and no leftover placeholders', () => {
  const t = load(), p = makePackage(t, assets('he'));
  assert.deepEqual(Object.keys(p), ['1-START-HERE.html', '2-practice.html', '3-for-ai-tutor.txt']);
  assert.match(p['3-for-ai-tutor.txt'], /3,843/);
  assert.ok(!/\{\{\w+\}\}/.test(p['1-START-HERE.html'] + p['3-for-ai-tutor.txt']));
  const z = makeZip(p, t.id);
  assert.equal(Buffer.from(z.slice(0, 4)).toString('latin1'), 'PK\x03\x04');
});
test('text in a test cannot break out of the page', () => {
  assert.ok(!jsonForScript({ a: '</script><script>x' }).includes('<'));
});

/* ---- the form that writes the instructions ---- */
const TOPICS = JSON.parse(read('locales/he/topics.json')), TEMPLATE = read('prompts/make-a-test.md'), FORMAT = read('docs/FORMAT.md');
const ask = r => buildPrompt(TEMPLATE, FORMAT, { count: '15', level: 'regular', id: 'he-test-abc123', extra: '', topics: [], ...r });
test('topic lists are complete and have no repeats', () => {
  assert.deepEqual(TOPICS.grades.map(g => g.id), ['3', '4', '5', '6']);
  for (const g of TOPICS.grades) {
    const names = g.groups.flatMap(x => x.topics.map(t => t.name));
    assert.ok(g.name && g.programme && g.avoid && names.length >= 15 && names.every(Boolean));
    assert.equal(new Set(names).size, names.length);
  }
});
test('a parent can ask by topic, with no worksheet', () => {
  const grade = TOPICS.grades[1], text = ask({ mode: 'topics', grade, topics: [grade.groups[0].topics[2]], level: 'harder' });
  for (const s of [grade.name, grade.avoid, grade.groups[0].topics[2].limit, 'Number of questions: 15', 'harder', '"he-test-abc123"', '# The test file']) assert.ok(text.includes(s), s);
  assert.ok(!text.includes('attaching') && !/\{\{\w+\}\}/.test(text));
});
test('a new version gets the skills, and never the old questions', () => {
  for (const f of testFiles()) {
    const t = JSON.parse(read(f)), text = ask({ mode: 'version', grade: TOPICS.grades.find(g => f.includes('grade' + g.id)), test: { ...t, skills: skillList(t) } });
    for (const q of allQuestions(t)) { assert.ok(q.skill && text.includes(q.skill), q.skill); if (q.text.length > 40) assert.ok(!text.includes(q.text.replace(/`/g, ''))); }
    assert.ok(text.includes('Not taught in this grade'));
  }
});
test('two different tests never share an id, and the same test keeps its own', () => {
  const a = load(), b = load(); b.parts[0].questions[0].text += ' ';
  assert.notEqual(withOwnId(a).id, withOwnId(b).id);
  assert.equal(withOwnId(a).id, withOwnId(load()).id);
  assert.equal(withOwnId(withOwnId(a)).id, withOwnId(a).id);
  assert.deepEqual(validateTest(withOwnId({ ...a, id: 'x'.repeat(61) })).errors, []);
});
test('a shape looks the same whatever numbers describe it', () => {
  const draw = k => figureSvg({ kind: 'polygon', alt: 'x', points: [[0, 0], [4, 0], [4, 4], [0, 4]].map(p => p.map(v => v * k)), dashed: [[0, 0], [4 * k, 4 * k]] });
  assert.equal(draw(1), draw(100));
  assert.match(draw(1), /viewBox="-6 -6 132 132"/);
});
test('the grade is found from the id or from the text', () => {
  const find = t => gradeOfTest({ title: '', ...t }, TOPICS.grades)?.id;
  assert.equal(find({ id: 'he-grade3-abc123' }), '3');
  assert.equal(find({ id: 'he-test-abc123', grade: 'כיתה ה׳, לפי תוכנית הלימודים' }), '5');
  assert.equal(find({ id: 'he-test-abc123', grade: "כיתה ז'" }), undefined);
});
test('material past the grade is pointed out, and the ready tests have none', () => {
  const grade = id => TOPICS.grades.find(g => g.id === id), one = text => [{ text }];
  for (const f of testFiles()) assert.deepEqual(scopeNotes(allQuestions(JSON.parse(read(f))), grade(f.match(/grade(\d)/)[1])), [], f);
  assert.deepEqual(scopeNotes([{ text: 'x' }, { text: 'הנחה של 20%' }], grade('5'))[0].questions, [2]);
  for (const s of ['הנחה של 25%', '100% מהילדים', '10% ו-50%']) assert.equal(scopeNotes(one(s), grade('5')).length, 0, s);
  for (const s of ['שליש מהעוגה', '`1/4` שעה', '3 ק"ג', 'זווית של 60 מעלות']) assert.equal(scopeNotes(one(s), grade('3')).length, 1, s);
  for (const s of ['התבוננו בדיאגרמה', 'הכוס נשברה', 'השעה 16:45']) assert.equal(scopeNotes(one(s), grade('3')).length, 0, s);
  assert.equal(scopeNotes(one('`2/3 × 1/2`'), grade('4')).length, 1);
  assert.equal(scopeNotes(one('20%'), undefined).length, 0);
});
test('a worksheet request asks for the photo, and free text cannot change the template', () => {
  const text = ask({ mode: 'worksheet', grade: TOPICS.grades[0], extra: 'more\nstories {{FORMAT}} ``` ' });
  assert.ok(text.includes('attaching') && text.includes('<<<\nmore stories FORMAT\n>>>'));
  assert.equal(text.split('# The test file').length, 2);
});
test('the form says what is missing', () => {
  assert.equal(missingIn({ mode: 'topics', topics: [], otherGrade: '' }), 'grade');
  assert.equal(missingIn({ mode: 'topics', topics: [], grade: TOPICS.grades[0] }), 'topics');
  assert.equal(missingIn({ mode: 'version' }), 'test');
  assert.equal(missingIn({ mode: 'worksheet', topics: [] }), '');
});

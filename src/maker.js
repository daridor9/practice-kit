// The "make your own" page: paste a test file, check it, download the package. Everything stays in the browser.
import { validateTest, allQuestions, esc } from './core.js';
import { makePackage, makeZip, withOwnId } from './package.js';
import { buildPrompt, missingIn, scopeNotes, gradeOfTest } from './request.js';
const { kits, ready, topics, template, format } = JSON.parse(document.getElementById('data').textContent);
const el = id => document.getElementById(id), all = s => [...document.querySelectorAll(s)];
let made = null;

/* ---- step 1: the form that writes the instructions ---- */
// Each copied request gets its own id. A correction in the same chat keeps it.
const newSuffix = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0');
let suffix = newSuffix(), copied = false;
const mode = () => document.querySelector('input[name=mode]:checked').value;
const gradeOf = () => topics.grades.find(g => g.id === el('grade').value);
const topicList = g => g ? g.groups.flatMap(x => x.topics) : [];
const drawTopics = () => {
  const g = gradeOf(); let n = 0;
  el('topics').innerHTML = g ? g.groups.map(x => `<fieldset><legend>${esc(x.title)}</legend>${x.topics.map(t => `<label class="ck"><input type="checkbox" name="topic" value="${n}" id="t${n++}"> ${esc(t.name)}</label>`).join('')}</fieldset>`).join('') : '';
};
const request = () => {
  const m = mode(), grade = gradeOf(), picked = all('input[name=topic]:checked').map(x => topicList(grade)[+x.value]), own = el('own').value.trim();
  const test = ready.find(t => t.id === el('ready').value);
  return {
    mode: m, grade: m === 'version' ? topics.grades.find(g => test?.id.startsWith(`he-grade${g.id}-`)) : grade, otherGrade: el('otherGrade').value, count: el('count').value, level: el('level').value, extra: el('extra').value,
    topics: own ? [...picked, { name: own.replace(/[`{}]/g, '').replace(/\s+/g, ' ').slice(0, 300) }] : picked,
    test
  };
};
// The id tells the page which grade was asked for when the answer comes back.
const withId = r => ({ ...r, id: `he-${r.grade ? 'grade' + r.grade.id : 'test'}-${suffix}` });
const MISSING = { grade: 'כתבו לאיזו כיתה התרגול.', topics: 'סמנו לפחות נושא אחד, או כתבו נושא משלכם.', test: 'בחרו תרגול מוכן.' };
const refresh = () => {
  const m = mode(), g = gradeOf();
  all('[data-for]').forEach(x => { x.hidden = !x.dataset.for.split(' ').includes(m); });
  el('otherBox').hidden = m === 'version' || !!g;
  el('pickAll').hidden = !g;
  el('prompt').value = missingIn(request()) ? '' : buildPrompt(template, format, withId(request()));
};
el('grade').innerHTML = topics.grades.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('') + '<option value="">כיתה אחרת</option>';
el('grade').value = '4';
el('ready').innerHTML = ready.map(t => `<option value="${esc(t.id)}">${esc(t.title)} (${t.count} שאלות)</option>`).join('');
el('grade').onchange = () => { drawTopics(); refresh(); };
el('ready').onchange = () => { const n = ready.find(t => t.id === el('ready').value).count; el('count').value = n >= 18 ? '20' : '15'; refresh(); };
el('pickAll').onclick = () => { const boxes = all('input[name=topic]'), on = boxes.some(x => !x.checked); boxes.forEach(x => { x.checked = on; }); refresh(); };
el('form').oninput = () => { el('promptMsg').textContent = ''; refresh(); };
el('form').onsubmit = e => e.preventDefault();
drawTopics(); refresh();

el('copyPrompt').onclick = async () => {
  const miss = missingIn(request()), t = el('prompt');
  if (miss) { el('promptMsg').textContent = MISSING[miss]; return; }
  if (copied) { suffix = newSuffix(); refresh(); }
  copied = true;
  let ok = true;
  try { await navigator.clipboard.writeText(t.value); } catch { t.closest('details').open = true; t.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } }
  el('promptMsg').textContent = ok ? (mode() === 'worksheet' ? 'הועתק. מדביקים בצ\'אט AI ומצרפים את הצילום.' : 'הועתק. מדביקים בצ\'אט AI ושולחים.') : 'סמנו את הטקסט למטה והעתיקו.';
};

/* ---- step 2: check the answer ---- */
const readTest = () => {
  const s = el('json').value;
  if (s.length > 1e6) throw new Error('too long');
  const a = s.indexOf('{'), b = s.lastIndexOf('}'); // tolerate text or ``` around the JSON
  return JSON.parse(s.slice(a, b + 1));
};
el('checkBtn').onclick = () => {
  made = null; el('done').hidden = true;
  let test, errors, warnings = [];
  try { test = readTest(); ({ errors, warnings } = validateTest(test)); if (!errors.length && !Object.hasOwn(kits, test.language)) errors.push(`There is no "${test.language}" locale yet.`); } catch { errors = ['The text is not complete JSON. Copy the whole answer from the AI chat.']; }
  if (errors.length) {
    el('result').innerHTML = `<p><b>יש ${errors.length} דברים לתקן.</b> העתיקו את הרשימה, הדביקו אותה באותו צ'אט ובקשו גרסה מתוקנת.</p><textarea readonly dir="ltr" id="errs">${esc('Please fix these problems and send the full JSON again:\n- ' + errors.join('\n- '))}</textarea>`;
    return;
  }
  const grade = gradeOfTest(test, topics.grades), notes = scopeNotes(allQuestions(test), grade);
  test = withOwnId(test);
  try { made = { test, files: makePackage(test, kits[test.language]) }; } catch { el('result').textContent = 'לא הצלחנו לבנות את החבילה מהקובץ הזה.'; return; }
  el('result').innerHTML = `<p><b>הקובץ תקין: ${allQuestions(test).length} שאלות.</b> זה אומר שהדף יעבוד ושהתרגילים חושבו מחדש. זה לא אומר שהשאלות מתאימות לילד.</p>
  ${notes.length ? `<div class="warn"><b>אולי זה עוד לא נלמד ב${esc(grade.name)}:</b><ul>${notes.map(n => `<li>${esc(n.say)}: ${n.questions.length > 1 ? 'שאלות' : 'שאלה'} ${n.questions.join(', ')}</li>`).join('')}</ul>אם זה לא נלמד, בקשו מהצ'אט להחליף את השאלות האלה.</div>` : ''}
  <p><b>לפני שנותנים לילד, עברו על כל שאלה:</b></p><ul><li>זה כבר נלמד בכיתה?${grade ? ` לא אמורים להופיע: ${esc(grade.avoid)}.` : ''}</li><li>השאלה ברורה, והתשובה נכונה?</li><li>הציור מתאים לשאלה?</li><li>הרמז לא מגלה את התשובה?</li></ul>
  ${warnings.length ? `<details><summary>שאלות שהדף לא יכול לחשב (${warnings.length})</summary><ul dir="ltr">${warnings.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}`;
  el('done').hidden = false;
};
const open = (data, type, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); if (name) a.download = name; else a.target = '_blank'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
el('tryIt').onclick = () => made && open(made.files['2-practice.html'], 'text/html');
el('getZip').onclick = () => made && open(makeZip(made.files, made.test.id), 'application/zip', made.test.id + '.zip');

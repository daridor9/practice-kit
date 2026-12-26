# Contributing

## Add a test

1. Create `tests/<id>/test.json`. The format is in [docs/FORMAT.md](docs/FORMAT.md).
2. Run `npm run check` and fix every error. Read every question marked "by hand".
3. Run `npm run build`, open `dist/<id>/2-practice.html` and solve the whole test yourself.
4. Open a pull request. Say which grade and country it is for, and that you solved it.

Only send questions you wrote, or had an AI write for you and then checked. Do not send copies or close rewordings of worksheets from a school, teacher or publisher. Never include a child's name, school, answers or photo, in files or in issues.

By contributing you agree that your code is under MIT and your questions are under CC BY 4.0.

## Add a language

Copy `locales/he/` to `locales/<code>/` and translate `ui.json`, `guide.html` and `tutor.txt`. `topics.json` holds the topic lists for the form, and follows the Israeli curriculum. Its `watch` patterns point out material that a grade has not learned. Set `dir` in `ui.json` to `ltr` or `rtl`. Keep everything in `{braces}` or `{{double braces}}` as it is. The website itself (`src/site.html`, `src/maker.js`, `prompts/make-a-test.md`) still works in Hebrew only.

# Practice kit

[עברית](README.he.md)

A maths practice site for children in grades 3 to 6, in Hebrew. Children pick a grade and start solving, with hints, solutions and a scratch pad. Each grade has a ready test. A parent or teacher can make a new test from a list of topics or a worksheet, and let an AI chat run the session. Free, with no accounts and no tracking.

A parent downloads one zip with three files:

| File | What it is |
|---|---|
| `1-START-HERE.html` | A short guide for the parent, with a button that copies the tutor instructions |
| `2-practice.html` | The practice page: instant checking, hints, worked solutions, a scratch pad and a hidden picture |
| `3-for-ai-tutor.txt` | The tutor instructions and the answer key, as a backup |

The page checks the answers. The AI chat runs the rounds, gives hints, reviews written explanations and writes a short report for the parents. The two are connected only by copy and paste, so any AI chat should do.

**Status: beta.** New, in Hebrew only, and no teacher has reviewed the questions yet, so expect some mistakes. Found one, or have an idea? [Leave a comment](https://github.com/daridor9/practice-kit/issues/new?template=feedback.yml) (needs a free GitHub account). Comments are public: please leave out children's names, schools and other personal details.

**Website:** https://daridor9.github.io/practice-kit/

It fits maths in grades 3 to 6 best.

| Included test | Questions |
|---|---|
| `he-grade3-warmup-a`: grade 3 maths, warm-up | 12 |
| `he-grade3-maths-a`: grade 3 maths | 20 |
| `he-grade3-challenge-a`: grade 3 maths, challenge | 12 |
| `he-grade4-warmup-a`: grade 4 maths, warm-up | 12 |
| `he-grade4-maths-a`: grade 4 maths | 22 |
| `he-grade4-challenge-a`: grade 4 maths, challenge | 12 |
| `he-grade5-warmup-a`: grade 5 maths, warm-up | 12 |
| `he-grade5-maths-a`: grade 5 maths | 20 |
| `he-grade5-challenge-a`: grade 5 maths, challenge | 12 |
| `he-grade6-warmup-a`: grade 6 maths, warm-up | 12 |
| `he-grade6-maths-a`: grade 6 maths | 22 |
| `he-grade6-challenge-a`: grade 6 maths, challenge | 12 |

Israel is replacing its 2006 maths curriculum one grade at a time. In the 2026-27 school year, grades 1 to 3 use the new one and grades 4 to 6 still use the old one. So the grade 3 test follows the new curriculum, and the tests for grades 4 to 6 follow the 2006 one. They sample the main topics of the whole school year, so some may not have been taught yet. No teacher has reviewed them yet.

## Make your own, without code

Open [the website](https://daridor9.github.io/practice-kit/):

1. Choose how to start: **topics** (pick a grade and tick what has been taught), **a new version** of a ready test, or **a worksheet** you have. Then choose how many questions and how hard.
2. Copy the instructions the page writes, and paste them into an AI chat.
3. Paste the answer back into the page. It lists anything that needs fixing.
4. Go through every question yourself, then download the package.

The topic lists for grades 3 to 6 are in `locales/he/topics.json`. They follow the Israeli curriculum in use in 2026-27. For other grades, type the topics yourself.

## What the checker can and cannot do

It recalculates equations written between backticks that use only numbers, `+ − × :`, brackets and comparisons, and refuses any other equation there. It solves each question with its own answers, tries a range of wrong numbers to catch rules that accept everything, and finds missing hints, solutions and figure descriptions. It also refuses files with wrong or oversized values that could break the page.

It **cannot** catch a wrong answer to a question without an equation, a wrong explanation, unclear wording, a figure that does not match its description, or material that does not fit the grade. Some of these cases print a "by hand" note, but a note does not make the check fail. **An adult must read every question before a child uses it.**

## Privacy

- The practice page stores progress only in the child's own browser. It sends nothing anywhere. When online, it loads its fonts from Google Fonts.
- Anything pasted into an AI chat goes to that company. Use the parent's account, stay nearby, and leave out the child's full name and school. Check the age rules of the chat you use.

## For developers

Needs Node 20 or later. There is nothing to install.

```
npm run check    # check every test in tests/
npm test         # unit tests
npm run build    # website and zips, in dist/
```

- `src/core.js`: answer rules, calculator and checker
- `src/figures.js`, `src/app.js`, `src/style.css`: the practice page
- `src/package.js`: the zip
- `src/request.js`, `src/maker.js`, `prompts/make-a-test.md`: the "make your own" page and the instructions it writes
- `locales/<language>/`: every text the parent, child and tutor see
- `docs/FORMAT.md`: the test file format

See [CONTRIBUTING.md](CONTRIBUTING.md) to add a test or a language.

## License

Code: [MIT](LICENSE). Questions in `tests/`: [CC BY 4.0](LICENSE-CONTENT.md). You may reuse and change both, also commercially.

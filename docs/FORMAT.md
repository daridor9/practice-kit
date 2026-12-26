# The test file

A test is one JSON file. It is plain data: no code and no HTML.

```json
{
  "id": "en-grade3-fractions-a",
  "title": "Fractions practice",
  "language": "he",
  "grade": "Grade 3",
  "license": "CC-BY-4.0",
  "parts": [
    { "title": "Adding", "questions": [ { "...": "see below" } ] }
  ]
}
```

- `id`: lowercase letters, digits and hyphens. It must be unique, because the pupil's progress is saved under it.
- `license`: for example `CC-BY-4.0`. `credit` (optional) says who to credit. Both are printed in every downloaded file.
- `language`: must match a folder in `locales/`. For now only `he` exists.
- `level` (optional): `warmup`, `regular` or `challenge`. Without it, a test is `regular`. A challenge has more steps and asks for more thinking, but no material from a higher grade.
- `parts`: the topics. Each part becomes one round of the practice.
- `picture` (optional): the hidden pixel picture. `rows` is a list of equal-length strings, and `colors` maps each character to a `#rrggbb` color.

## A question

```json
{
  "text": "Solve. You can use the scratch pad.",
  "scratchpad": true,
  "body": [
    { "type": "line", "text": "a. `4,806 + 397 = [[a]]`" },
    { "type": "line", "text": "b. `7,030 − 2,564 = [[b]]`" }
  ],
  "answers": { "a": 5203, "b": 4466 },
  "hint": { "a": "Add 400, then take away 3.", "b": "Write it in columns. Check by adding." },
  "solution": "a. `4,806 + 397 = 5,203`\nb. `7,030 − 2,564 = 4,466`"
}
```

- Put numbers, fractions and equations between backticks, so they read left to right in every language. In an equation there, use only numbers, brackets and comparison signs, and `×` to multiply, `:` or `÷` to divide and `−` or `-` to subtract. A fraction written without spaces, such as `3/8`, is one number, so `3/4 : 1/8 = 6` is true. The checker recalculates every equation it finds there, and refuses one it cannot calculate, such as `2^3 = 8`. Write such an equation as plain text, without backticks, or in words. Nobody checks it then, so check it yourself.
- `[[a]]` is a box to fill in. An id is 1 to 8 lowercase letters or digits, starts with a letter, and is unique within the question.
- `skill` (optional): what the question practises, in a few words. It is not shown to the child. It is used to ask for a new version of the test.
- `hint` is one text for the whole question, or one text per answer id. A hint must not give the answer.
- `solution` explains the answer in words a child understands. `\n` starts a new line.
- `scratchpad: true` opens the squared scratch pad. Use it for written calculations.

## What can go in `body`

| Block | Fields |
|---|---|
| `line` | `text`, with `[[id]]` boxes |
| `choice` | `id`, `options`, and optionally `label` and `"multiple": true` |
| `explain` | `id`, `label`, and optionally `"required": true`. Free writing. The page cannot check it; the AI tutor reviews it |
| `picture` | `figure` |
| `draw-rectangle` | `id`, `cols`, `rows`, `label`. The pupil draws on squared paper |

An option is a string, or an object: `{ "value": "A", "figure": { } }` for a picture, or `{ "value": "64,000", "note": "(not included)" }`.

`blanks` changes a box: `"blanks": { "a": { "width": 1, "label": "tens digit" } }`. Width 1 accepts a single character. `kind` can be `number` (the default), `text`, or `select` with `options`.

## Correct answers

| Kind of answer | In `answers` |
|---|---|
| Number | `5203`, or `{ "between": [64000, 68000], "not": [66200] }` for any number strictly between the two |
| Text | A string, or a list of accepted spellings |
| One choice, or `select` | The exact option text, or a list if more than one is accepted |
| Several choices | The list of all correct options |
| Rectangle | `{ "width": 5, "height": 5 }`. It can also be drawn turned |

When boxes depend on each other, use `conditions` instead. Boxes are inserted as text, so they can be digits inside a number:

```json
"conditions": ["27,4[[a]]6 > 27,[[b]]81"],
"conditions": ["[[a]] × [[b]] = 36", "[[c]] × [[d]] = 36 && [[c]] != [[a]]"]
```

Every part of a condition needs a comparison (`=`, `!=`, `<`, `>`, `<=`, `>=`). If a condition fails, the boxes before the first `&&` turn red.

With `between` or `conditions`, also give one correct set of values: `"example": { "a": "5", "b": "3" }`.

## Figures

In `polygon` and `shapes`, a point is `[x, y]`. `x` grows to the right and `y` grows **down**, so the top of a shape has the smallest `y`. A triangle that stands on its base is `[[50, 0], [100, 80], [0, 80]]`. Any size works: the page scales every shape to fit. Side lengths are not written on the picture, so give them in the question.

Every figure needs `alt`: a full description in words. The AI tutor cannot see the picture, and a screen reader reads it aloud.

| `kind` | Fields |
|---|---|
| `number-line` | `from`, `to`, `marks` (list), `highlight` (`[from, to]`, optional) |
| `pie` | `parts`, `shaded` |
| `shaded-grid` | `rows`, `cols`, `shaded` (cell numbers, from 1, left to right and then down) |
| `circle-strips` | `strips`, `shaded`. Equal widths, so **unequal** areas |
| `triangle-fan` | `parts`, `shaded`. Equal areas |
| `polygon` | `points` (`[[x, y], ...]`), `dashed` (`[[x, y], [x, y]]`, optional) |
| `rectangles-on-grid` | `cols`, `rows`, `rectangles`: `label`, `x`, `y`, `width`, `height` in squares |
| `bar-chart` | `bars` (`[{ "label": "...", "value": 12 }]`), `step` (distance between marks on the axis), `max` (top of the axis) |
| `shapes` | `items`: `label` and `points`. Up to three in a row, each scaled to fit |

Limits, so that a page can never freeze: 12 parts, 60 questions in a part, 20 blocks in a question, 12 options, 24 slices in a pie, 12 × 12 in a `shaded-grid`, 30 × 20 in `rectangles-on-grid`, 20 × 15 in `draw-rectangle`, 10 bars and at most 20 steps on the axis, 12 marks on a number line. Shapes must fit inside their grid.

If the ends of a range do not count, say so in the question.

A complete example is `tests/he-grade4-maths-a/test.json`.

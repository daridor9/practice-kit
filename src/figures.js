// Turns the figure descriptions in a test file into SVG.
import { esc } from './core.js';
const n = v => Number(v) || 0;
const group = v => n(v).toLocaleString('en-US');
const line = (x1, y1, x2, y2, c = '') => `<line class="st ${c}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const poly = (pts, c = '') => `<polygon class="st ${c}" points="${pts.map(p => n(p[0]) + ',' + n(p[1])).join(' ')}"/>`;
const grid = (cols, rows) => { let s = ''; for (let i = 0; i <= cols; i++) s += `<line class="gl" x1="${i * 40}" y1="0" x2="${i * 40}" y2="${rows * 40}"/>`; for (let i = 0; i <= rows; i++) s += `<line class="gl" x1="0" y1="${i * 40}" x2="${cols * 40}" y2="${i * 40}"/>`; return s; };
// Scales points to a 170 × 120 box, so 4 × 4 and 400 × 400 are drawn equally clearly.
const fit = pts => { const x = pts.map(p => n(p[0])), y = pts.map(p => n(p[1])), a = Math.min(...x), b = Math.min(...y), w = Math.max(...x) - a, h = Math.max(...y) - b, k = Math.min(170 / w, 120 / h); return { at: p => [(n(p[0]) - a) * k, (n(p[1]) - b) * k], box: `-6 -6 ${w * k + 12} ${h * k + 12}` }; };

const DRAW = {
  'number-line'(f) {
    const x = v => 50 + 600 * (n(v) - n(f.from)) / (n(f.to) - n(f.from)), h = f.highlight;
    return ['0 0 700 90', line(50, 35, 650, 35) + (h ? `<rect class="hl" x="${x(h[0])}" y="28" width="${x(h[1]) - x(h[0])}" height="14"/>` : '') + f.marks.map(v => line(x(v), 20, x(v), 50) + `<text x="${x(v)}" y="78">${group(v)}</text>`).join('')];
  },
  pie(f) {
    const k = n(f.parts), step = 2 * Math.PI / k, p = a => `${(70 + 62 * Math.sin(a)).toFixed(2)},${(70 - 62 * Math.cos(a)).toFixed(2)}`;
    let s = '';
    for (let i = 0; i < k; i++) s += `<path class="st ${i < n(f.shaded) ? 'g' : ''}" d="M70,70L${p(-step * i)}A62,62 0 0 0 ${p(-step * (i + 1))}Z"/>`;
    return ['0 0 140 140', s];
  },
  'shaded-grid'(f) {
    const r = n(f.rows), c = n(f.cols), w = c * 44, h = r * 44;
    let s = f.shaded.map(i => `<rect class="g" x="${(i - 1) % c * 44}" y="${Math.floor((i - 1) / c) * 44}" width="44" height="44"/>`).join('');
    for (let i = 0; i <= c; i++) s += line(i * 44, 0, i * 44, h);
    for (let i = 0; i <= r; i++) s += line(0, i * 44, w, i * 44);
    return [`-4 -4 ${w + 8} ${h + 8}`, s];
  },
  'circle-strips'(f) {
    const k = n(f.strips), cut = i => 5 + 120 * i / k, half = x => Math.sqrt(Math.max(0, 3600 - (x - 65) ** 2));
    let s = '';
    for (let i = 0; i < n(f.shaded); i++) { const a = cut(i), b = cut(i + 1); s += `<path class="g" d="M${a},${65 - half(a)}A60,60 0 0 1 ${b},${65 - half(b)}L${b},${65 + half(b)}A60,60 0 0 1 ${a},${65 + half(a)}Z"/>`; }
    s += '<circle class="st" cx="65" cy="65" r="60"/>';
    for (let i = 1; i < k; i++) s += line(cut(i), 65 - half(cut(i)), cut(i), 65 + half(cut(i)));
    return ['0 0 130 130', s];
  },
  'triangle-fan'(f) {
    const k = n(f.parts), x = i => 6 + 168 * i / k;
    let s = '';
    for (let i = 0; i < n(f.shaded); i++) s += poly([[90, 12], [x(i), 118], [x(i + 1), 118]], 'g');
    s += poly([[90, 12], [6, 118], [174, 118]]);
    for (let i = 1; i < k; i++) s += line(90, 12, x(i), 118);
    return ['0 0 180 130', s];
  },
  polygon(f) { const { at, box } = fit([...f.points, ...(f.dashed || [])]); return [box, poly(f.points.map(at)) + (f.dashed ? line(...f.dashed.flatMap(at), 'da') : '')]; },
  'rectangles-on-grid': f => [`-2 -2 ${n(f.cols) * 40 + 4} ${n(f.rows) * 40 + 4}`, grid(n(f.cols), n(f.rows)) + f.rectangles.map(r => `<rect class="rc" x="${n(r.x) * 40}" y="${n(r.y) * 40}" width="${n(r.width) * 40}" height="${n(r.height) * 40}"/><text x="${(n(r.x) + n(r.width) / 2) * 40}" y="${(n(r.y) + n(r.height) / 2) * 40 + 6}">${label(r.label)}</text>`).join('')],
  'bar-chart'(f) {
    const top = n(f.max), y = v => 210 - 180 * n(v) / top, w = 400 / f.bars.length;
    let s = '';
    for (let v = 0; v <= top; v += Math.max(n(f.step), top / 50)) s += `<line class="gl" x1="50" y1="${y(v)}" x2="450" y2="${y(v)}"/><text x="28" y="${y(v) + 6}">${group(v)}</text>`;
    s += f.bars.map((b, i) => `<rect class="hl" x="${50 + w * (i + 0.2)}" y="${y(b.value)}" width="${w * 0.6}" height="${210 - y(b.value)}"/><text x="${50 + w * (i + 0.5)}" y="236">${label(b.label)}</text>`).join('');
    return ['0 0 460 245', s + line(50, 210, 450, 210)];
  },
  shapes(f) {
    const cols = Math.min(3, f.items.length), rows = Math.ceil(f.items.length / 3);
    return [`0 0 ${cols * 220} ${rows * 175}`, f.items.map((it, i) => {
      const xs = it.points.map(p => n(p[0])), ys = it.points.map(p => n(p[1])), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, k = Math.min(170 / w, 115 / h), cx = i % 3 * 220 + 110, cy = Math.floor(i / 3) * 175 + 95;
      return `<text x="${cx}" y="${cy - 70}">${label(it.label)}</text>` + poly(it.points.map(p => [cx + (n(p[0]) - x0 - w / 2) * k, cy + (n(p[1]) - y0 - h / 2) * k]), 'f');
    }).join('')];
  }
};
// The two invisible marks keep a Hebrew label in its own direction inside a left-to-right picture.
const label = t => `\u2068${esc(t)}\u2069`;
export function figureSvg(f, cls = '') {
  const [vb, inner] = DRAW[f.kind](f);
  return `<svg class="${cls}" viewBox="${vb}" role="img" aria-label="${esc(f.alt)}">${inner}</svg>`;
}
export const drawingGrid = (cols, rows, label) => `<svg id="grid" class="fig" tabindex="0" viewBox="-2 -2 ${cols * 40 + 4} ${rows * 40 + 4}" role="application" aria-label="${esc(label)}"><rect class="paper" width="${cols * 40}" height="${rows * 40}"/>${grid(cols, rows)}<rect id="sq" visibility="hidden"/></svg>`;

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const here = new URL('./', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('config.json', here)));

// one dark palette for both of GitHub's modes
const palette = { card: '#16181D', panel: '#22262E', head: '#8AB4D8', text: '#F2F4F7', dim: '#AAB3BE', border: '#3B424D', high: '#C7D9E8',
  sq: ['#22262E', '#3B424D', '#5A6B80', '#8AB4D8', '#C7D9E8'],
  face: ['#3B424D', '#4A5668', '#5A6B80', '#6E8FAE', '#8AB4D8', '#C7D9E8', '#F2F4F7'] };
const themes = { light: palette, dark: palette };

// ---------- data (sample if nothing was fetched) ----------
function sample() {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const days = Array.from({ length: 365 }, (_, i) => {
    const d = new Date(today - (364 - i) * 864e5);
    return { date: d.toISOString().slice(0, 10), count: (i > 200 && i < 214) || rnd() > 0.55 ? 1 + Math.floor(rnd() * 8) : 0 };
  });
  return { sample: true, days, total: days.reduce((a, d) => a + d.count, 0), commits: 320, prs: 14, issues: 6, stars: 9, repos: 13, followers: 7,
    languages: [['Python', 62], ['HTML', 20], ['JavaScript', 11], ['CSS', 7]].map(([name, size]) => ({ name, size })) };
}
const data = await readFile(new URL('data/github.json', here), 'utf8').then(JSON.parse).catch(e => {
  if (e.code === 'ENOENT') return sample();
  throw e;
});

// ---------- helpers ----------
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const fontFile = w => readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`));
const fonts = { 400: await fontFile(400), 700: await fontFile(700) };
const n = v => +v.toFixed(2);
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(Math.min(w, h) * 0.2)}" fill="${fill}" ${extra}/>`;
const anim = (delay, cls = 'pop') => `class="${cls}" style="animation-delay:${n(delay)}s"`;

// A card collects the characters it uses, so each font is subset to exactly those.
async function card(w, h, theme, label, draw, isSample = false, bg) {
  const c = themes[theme];
  const used = { 400: new Set(), 700: new Set() };
  const text = (x, y, str, size = 20, { fill = c.text, weight = 400, anchor = 'start', extra = '' } = {}) => {
    for (const ch of String(str)) used[weight].add(ch);
    return `<text x="${n(x)}" y="${n(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" xml:space="preserve" ${extra}>${esc(str)}</text>`;
  };
  let body = draw(c, text);
  if (isSample) body += text(w - 20, h - 14, 'Sample data', 14, { fill: c.dim, anchor: 'end' });
  let faces = '';
  for (const weight of [400, 700]) {
    if (!used[weight].size) continue;
    const buf = await subsetFont(fonts[weight], [...used[weight]].join(''), { targetFormat: 'woff2' });
    faces += `@font-face{font-family:JBM;font-weight:${weight};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`;
  }
  const css = `${faces}text{font-family:JBM,ui-monospace,monospace;white-space:pre}
.pop,.drop,.fade,.grow,.sweep,.draw{animation:12s infinite backwards;transform-box:fill-box;transform-origin:center}
.pop{animation-name:pop}.drop{animation-name:drop}.fade{animation-name:fade}.grow{animation-name:grow;transform-origin:left}
.sweep{animation-name:sweep;opacity:0}.draw{animation-name:draw;stroke-dasharray:1}
@keyframes pop{0%{opacity:0;transform:scale(0)}4%{opacity:1;transform:scale(1.2)}6%,90%{opacity:1;transform:scale(1)}95%,100%{opacity:0;transform:scale(0)}}
@keyframes drop{0%{opacity:0;transform:translateY(-40px)}6%,90%{opacity:1;transform:none}95%,100%{opacity:0}}
@keyframes fade{0%{opacity:0}6%,90%{opacity:1}95%,100%{opacity:0}}
@keyframes grow{0%{transform:scaleX(0)}45%,90%{transform:none}95%,100%{transform:scaleX(0)}}
@keyframes sweep{0%{opacity:0}2%{opacity:.75}5%,100%{opacity:0}}
@keyframes draw{0%{stroke-dashoffset:1}25%,90%{stroke-dashoffset:0}95%,100%{stroke-dashoffset:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}"><style>${css}</style><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${bg ?? c.card}" stroke="${c.border}" stroke-width="2"/>${body}</svg>`;
}

// ---------- logos ----------
const slugs = { 'Python': 'python', 'MySQL': 'mysql', 'SQLite': 'sqlite', 'Pandas': 'pandas', 'NumPy': 'numpy', 'scikit-learn': 'scikitlearn', 'Jupyter': 'jupyter', 'Git': 'git', 'GitHub': 'github', 'Django': 'django', 'FastAPI': 'fastapi', 'Docker': 'docker', 'LangChain': 'langchain', 'Instagram': 'instagram' };
const drawn = {
  'LangChain': 'M9 15l6-6M10 7l2-2a5 5 0 017 7l-2 2M14 17l-2 2a5 5 0 01-7-7l2-2',
  'Agentic AI': 'M5 9h14v10H5zM12 9V5M12 4v.1M9 13v.1M15 13v.1M9 16h6M2 13v2M22 13v2',
  'GenAI': 'M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM18 15l1 3 3 1-3 1-1 3-1-3-3-1 3-1z',
  'Power BI': 'M4 21V12h4v9M10 21V7h4v14M16 21V3h4v18',
  'Excel': 'M3 4h18v16H3zM3 10h18M3 15h18M10 4v16',
  'Matplotlib': 'M3 3v18h18M6 16l4-6 4 3 6-8',
  'VS Code': 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  'LinkedIn': 'M4 4h16v16H4zM8 11v5M8 8v.1M12 16v-5M12 13c0-3 4-3 4 0v3',
  'Email': 'M3 6h18v12H3zM3 7l9 7 9-7',
};
function logo(name, x, y, size, color) {
  const key = (slugs[name] ?? name.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const icon = icons['si' + key.charAt(0).toUpperCase() + key.slice(1)];
  const t = `transform="translate(${x} ${y}) scale(${size / 24})"`;
  if (icon) return `<g ${t}><path d="${icon.path}" fill="${color}"/></g>`;
  return `<g ${t}><path d="${drawn[name] ?? 'M4 4h16v16H4z'}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

// ---------- portrait: the whole photo as 60 columns of squares ----------
const COLS = 60;
const avatar = null; // always use photo.png
async function portrait() {
  const outline = avatar ? null : cfg.photo.outline;
  const src = avatar ?? await readFile(new URL(cfg.photo.file, here));
  const meta = await sharp(src).metadata();
  const rows = Math.round(COLS * meta.height / meta.width);
  const sample = input => sharp(input).flatten().resize(COLS, rows, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const grey = await sample(src);
  let mask = null;
  if (outline?.length) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${meta.width}" height="${meta.height}"><rect width="100%" height="100%" fill="#000"/><polygon points="${outline.join(' ')}" fill="#fff"/></svg>`;
    mask = await sample(await sharp(Buffer.from(svg)).png().toBuffer());
  }
  const values = Array.from({ length: COLS * rows }, (_, i) => {
    const v = grey.data[i * grey.info.channels];
    const inside = mask ? mask.data[i * mask.info.channels] > 110 : true;
    // a gentle gamma keeps the black suit visible and the face bright
    return inside ? Math.min(6, Math.floor((v / 255) ** 0.65 * 7.4)) : null;
  });
  return { rows, values };
}
const face = await portrait();

const GLYPHS = Object.fromEntries(('A01110100011000111111100011000110001 B11110100011000111110100011000111110 C01110100011000010000100001000101110 D11110100011000110001100011000111110 E11111100001000011110100001000011111 F11111100001000011110100001000010000 G01110100011000010111100011000101111 H10001100011000111111100011000110001 I11111001000010000100001000010011111 J00111000100001000010000101001001100 K10001100101010011000101001001010001 L10000100001000010000100001000011111 M10001110111010110101100011000110001 N10001110011010110011100011000110001 O01110100011000110001100011000101110 P11110100011000111110100001000010000 Q01110100011000110001101011001001101 R11110100011000111110101001001010001 S01111100001000001110000010000111110 T11111001000010000100001000010000100 U10001100011000110001100011000101110 V10001100011000110001100010101000100 W10001100011000110101101011010101010 X10001100010101000100010101000110001 Y10001100010101000100001000010000100 Z11111000010001000100010001000011111 ' +
  '001110100011001110101110011000101110 100100011000010000100001000010001110 201110100010000100010001000100011111 311110000010000101110000010000111110 400010001100101010010111110001000010 511111100001111000001000011000101110 600110010001000011110100011000101110 711111000010001000100010000100001000 801110100011000101110100011000101110 901110100011000101111000010001001100').split(' ').map(g => [g[0], g.slice(1)]));

// ---------- cards ----------
const rule = (c, x1, x2, y) => `<path d="M${x1} ${y}H${x2}" stroke="${c.border}" stroke-width="1"/>`;
const header = theme => card(1280, 420, theme, `${cfg.name}, ${cfg.role}, ${cfg.location}`, (c, text) => {
  const size = Math.min(390 / face.rows, 390 / COLS);
  // squares are grouped by diagonal, so the ripple needs far fewer animations
  const bands = [];
  face.values.forEach((v, i) => {
    const x = i % COLS, y = Math.floor(i / COLS);
    const fill = v === null ? '#2A2F38' : c.face[v];
    (bands[Math.floor((x + y) / 4)] ??= []).push(rect(30 + x * size, 15 + y * size, size - 0.8, size - 0.8, fill));
  });
  let out = bands.map((b, i) => `<g ${anim(i * 0.08)}>${b.join('')}</g>`).join('');
  const name = cfg.name.toUpperCase().slice(0, 8);
  const cols = 51, x0 = 466, y0 = 50, s = 15;
  const start = Math.floor((cols - (name.length * 6 - 1)) / 2);
  for (let x = 0; x < cols; x++) for (let y = 0; y < 13; y++) {
    const h = createHash('md5').update(`${x},${y}`).digest()[0];
    out += rect(x0 + x * s, y0 + y * s, 13, 13, h > 205 ? c.border : '#2A2F38', anim(y * 0.03 + h / 900));
  }
  [...name].forEach((letter, li) => [...(GLYPHS[letter] ?? '')].forEach((bit, i) => {
    if (bit !== '1') return;
    const x = start + li * 6 + (i % 5), y = 3 + Math.floor(i / 5);
    out += rect(x0 + x * s, y0 + y * s, 13, 13, c.text, anim(1 + x * 0.04));
    out += rect(x0 + x * s, y0 + y * s, 13, 13, c.high, anim(3.4 + x * 0.035, 'sweep'));
  }));
  out += text(x0, 309, cfg.role, 27, { weight: 700, extra: anim(2.2, 'fade') });
  out += text(x0, 350, cfg.location, 22, { fill: c.dim, extra: anim(2.5, 'fade') });
  return out;
}, false, palette.panel);

const aboutMe = theme => card(1280, 100 + cfg.aboutMe.length * 40, theme, 'About me: ' + cfg.aboutMe.join(' '), (c, text) =>
  text(40, 52, 'About me', 28, { weight: 700, fill: c.head }) + rule(c, 40, 1240, 70) + cfg.aboutMe.map((l, i) =>
    rect(40, 88 + i * 40, 13, 13, c.sq[3], anim(i * 0.3)) + text(70, 101 + i * 40, l, 22, { extra: anim(i * 0.3 + 0.2, 'fade') })).join(''));

const about = theme => card(1280, 120 + cfg.about.length * 70, theme, 'Journey: ' + cfg.about.map(a => `${a.message} (${a.date})`).join('; '), (c, text) => {
  let out = text(40, 52, cfg.journeyTitle, 28, { weight: 700, fill: c.head }) + rule(c, 40, 1240, 72);
  const end = 110 + (cfg.about.length - 1) * 70;
  out += `<path d="M54 110V${end}" stroke="${c.sq[2]}" stroke-width="4" pathLength="1" class="draw"/>`;
  cfg.about.forEach((a, i) => {
    const y = 110 + i * 70, d = i * 0.6;
    const hash = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
    out += rect(45, y - 9, 18, 18, c.sq[3], anim(d));
    const head = i === 0 ? `<tspan fill="${c.sq[3]}" font-weight="700">(HEAD -&gt; main) </tspan>` : '';
    let line = text(90, y + 7, `${hash}  ${a.message}`, 22, { extra: anim(d + 0.1, 'fade') });
    // register the bold characters, then splice the label in after the hash
    if (head) { text(0, 0, '(HEAD -> main) ', 22, { weight: 700 }); line = line.replace(`${hash}  `, `${hash}  ${head}`); }
    out += line + text(1240, y + 7, a.date, 18, { fill: c.dim, anchor: 'end', extra: anim(d + 0.2, 'fade') });
  });
  return out;
});

const stack = theme => {
  const list = cfg.stack.slice(0, 16), rows = Math.ceil(list.length / 8);
  return card(1280, 40 + rows * 150, theme, 'Stack: ' + list.join(', '), (c, text) => list.map((name, i) => {
    const inRow = Math.min(8, list.length - Math.floor(i / 8) * 8);
    const x = 28 + (i % 8) * 154 + (8 - inRow) * 77, y = 28 + Math.floor(i / 8) * 150;
    return `<g ${anim(i * 0.12)}>${rect(x, y, 142, 134, c.sq[0])}${logo(name, x + 47, y + 24, 48, c.sq[3])}${text(x + 71, y + 108, name, 17, { anchor: 'middle' })}</g>`;
  }).join(''));
};

const leetcode = theme => {
  const l = cfg.leetcode;
  return card(1280, 240, theme, `LeetCode as of ${l.asOf}: ${l.solved.map(([k, v]) => `${v} ${k}`).join(', ')} problems solved, rank ${l.rank}`, (c, text) => {
    let out = logo('LeetCode', 40, 30, 28, c.sq[3]) + text(82, 53, 'LeetCode', 28, { weight: 700, fill: c.head }) + rule(c, 40, 1240, 74) + text(1240, 53, `rank ${l.rank.toLocaleString('en-US')}`, 20, { fill: c.dim, anchor: 'end' });
    const max = Math.max(...l.solved.map(s => s[1]));
    l.solved.forEach(([name, v], i) => {
      const x = 40 + i * 408, cells = Math.max(1, Math.round(v / max * 16));
      out += text(x, 110, name, 20) + text(x + 381, 110, `${v} solved`, 20, { weight: 700, anchor: 'end' });
      for (let k = 0; k < 16; k++) out += rect(x + k * 24, 126, 21, 21, c.sq[0]) + (k < cells ? rect(x + k * 24, 126, 21, 21, c.sq[3], anim(i * 0.3 + k * 0.05)) : '');
    });
    return out + text(40, 198, l.badge, 20, { weight: 700 }) + text(1240, 198, `as of ${l.asOf}`, 16, { fill: c.dim, anchor: 'end' });
  });
};

function streaks(days) {
  let run = [], best = [];
  for (const d of days) {
    run = d.count ? [...run, d] : [];
    if (run.length > best.length) best = run;
  }
  let i = days.length - 1, cur = [];
  if (i >= 0 && !days[i].count) i--; // today isn't over yet
  while (i >= 0 && days[i].count) cur.unshift(days[i--]);
  return { best, cur };
}
const day = s => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const range = a => a.length ? `${day(a[0].date)} to ${day(a.at(-1).date)}` : 'no active streak';
const streak = theme => {
  const { best, cur } = streaks(data.days);
  return card(1280, 300, theme, `Plane game on the contribution graph: ${data.total} contributions in the past year, current streak ${cur.length} days, longest ${best.length} days`, (c, text) => {
    let out = '';
    const offset = new Date(data.days[0].date + 'T00:00:00Z').getUTCDay();
    const max = Math.max(1, ...data.days.map(d => d.count));
    const START = 1, STEP = 0.15, shots = new Set();
    let hits = '';
    data.days.forEach((d, i) => {
      const k = i + offset, w = Math.floor(k / 7), x = 30 + w * 15.5, y = 70 + (k % 7) * 20;
      const level = d.count ? Math.min(4, Math.ceil(d.count / max * 4)) : 0;
      out += rect(x, y, 13, 16, c.sq[level]);
      if (!level) return;
      shots.add(w);
      const t = START + w * STEP + 0.25;
      hits += rect(x, y, 13, 16, c.sq[0], anim(t, 'hit')) + rect(x - 3, y - 3, 19, 22, c.text, anim(t, 'boom'));
    });
    out += hits;
    for (const w of shots) out += rect(35 + w * 15.5, 222, 3, 12, c.text, anim(START + w * STEP, 'shot'));
    const end = Math.floor((data.days.length - 1 + offset) / 7);
    const pc = v => n(v / 12 * 100);
    out += `<style>.hit,.boom,.shot{opacity:0;animation:12s linear infinite;transform-box:fill-box;transform-origin:center}
.hit{animation-name:hit}.boom{animation-name:boom}.shot{animation-name:shot}.plane{animation:fly 12s linear infinite}
@keyframes hit{0%,14%{opacity:1}18%,100%{opacity:0}}
@keyframes boom{0%{opacity:.9;transform:scale(.4)}3%{opacity:0;transform:scale(1.4)}100%{opacity:0}}
@keyframes shot{0%{opacity:1;transform:none}2%{opacity:1;transform:translateY(-150px)}2.1%,100%{opacity:0}}
@keyframes fly{0%,${pc(START)}%{transform:none}${pc(START + end * STEP)}%,90%{transform:translateX(${end * 15.5}px)}100%{transform:none}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`;
    out += `<g class="plane"><path d="M36.5 232l4 14 14 10v5l-14-4-1 9 5 4v3l-8-2-8 2v-3l5-4-1-9-14 4v-5l14-10z" fill="${c.text}"/></g>`;
    out += text(30, 38, 'Contribution strike: the past year', 20, { weight: 700, fill: c.head }) + rule(c, 30, 855, 54);
    [['total contributions', data.total, 'past year'], ['current streak', `${cur.length} days`, range(cur)], ['longest streak', `${best.length} days`, range(best)]].forEach(([label, v, sub], i) => {
      const y = 50 + i * 82;
      out += text(900, y, label, 15, { fill: c.dim }) + text(900, y + 30, v, 28, { weight: 700 }) + text(900, y + 50, sub, 13, { fill: c.dim });
    });
    return out;
  }, data.sample);
};

const heading = theme => card(1280, 100, theme, 'Projects', (c, text) =>
  [0, 1, 2, 3, 4].map(i => rect(36 + i * 28, 40, 21, 21, c.sq[i], anim(i * 0.15))).join('') + text(190, 62, 'Projects', 34, { weight: 700, fill: c.head }) + rule(c, 400, 1244, 51));

function wrap(str, max) {
  const lines = [''];
  for (const word of str.split(/\s+/)) {
    const last = lines.at(-1);
    if (last && (last + ' ' + word).length > max) lines.push(word);
    else lines[lines.length - 1] = last ? `${last} ${word}` : word;
  }
  return lines.slice(0, 3);
}
const langColors = { Python: '#3572A5', HTML: '#E34C26', JavaScript: '#F1E05A', TypeScript: '#3178C6', CSS: '#663399', 'Jupyter Notebook': '#DA5B0B' };
const project = (p, theme) => card(630, 270, theme, `${p.title ?? p.name}: ${p.description}`, (c, text) => {
  const title = p.title ?? p.name;
  let out = text(30, 56, title, title.length > 30 ? 24 : 28, { weight: 700, extra: anim(0.2, 'fade') });
  wrap(p.description, 47).forEach((l, i) => { out += text(30, 102 + i * 30, l, 20, { fill: c.dim, extra: anim(0.6 + i * 0.25, 'fade') }); });
  if (p.language) out += rect(30, 212, 18, 18, langColors[p.language] ?? c.sq[3], anim(1.4)) + text(58, 227, p.language, 18);
  let x = 600;
  [...p.tags].reverse().forEach((t, i) => {
    const w = t.length * 10 + 24; x -= w;
    out += `<g ${anim(1.8 + i * 0.2)}>${rect(x, 204, w, 34, c.sq[0])}${text(x + w / 2, 227, t, 16, { anchor: 'middle' })}</g>`;
    x -= 10;
  });
  return out;
});

const link = (l, theme) => card(300, 96, theme, l.label, (c, text) =>
  `<g ${anim(0.2)}>${logo(l.label, 58, 32, 32, c.sq[3])}</g>` + text(108, 56, l.label, 24, { weight: 700, extra: anim(0.6, 'fade') }));

// ---------- write ----------
await mkdir(new URL('cards/', here), { recursive: true });
const cards = { header, 'about-me': aboutMe, about, stack, leetcode, streak, projects: heading };
cfg.projects.forEach((p, i) => { cards[`project-${i + 1}`] = t => project(p, t); });
cfg.links.forEach((l, i) => { cards[`link-${i + 1}`] = t => link(l, t); });
const labels = {};
for (const [name, make] of Object.entries(cards)) for (const theme of ['light', 'dark']) {
  const svg = await make(theme);
  labels[name] = svg.match(/aria-label="([^"]*)"/)[1];
  await writeFile(new URL(`cards/${name}-${theme}.svg`, here), svg);
}
const pic = (name, width) => `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" width="${width}" alt="${labels[name]}"></picture>`;
const linked = (url, name, width) => `<a href="${esc(url)}">${pic(name, width)}</a>`;
const p = cfg.projects.map((x, i) => linked(x.link, `project-${i + 1}`, '49%'));
const readme = [
  pic('header', '100%'), pic('about-me', '100%'), pic('about', '100%'), pic('stack', '100%'),
  linked(cfg.leetcode.url, 'leetcode', '100%'),
  pic('streak', '100%'), pic('projects', '100%'),
  `${p[0]} ${p[1]}`, `${p[2]} ${p[3]}`,
  cfg.links.map((l, i) => linked(l.url, `link-${i + 1}`, '18.5%')).join(' '),
].map(row => `<p align="center">\n${row}\n</p>`).join('\n');
await writeFile(new URL('../README.md', here), readme + '\n');
console.log(`Wrote ${Object.keys(cards).length * 2} cards and README.md${data.sample ? ' (sample data)' : ''}`);

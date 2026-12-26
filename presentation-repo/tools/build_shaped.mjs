import * as hb from 'harfbuzzjs';
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');

const ROOT = process.cwd();
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data.json'), 'utf8').replace(/^\uFEFF/, ''));
// مثال صفحة «الطريقة» (منفصل عن أسئلة العرض الخمسة والثلاثين)
const demoData = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/demo.json'), 'utf8').replace(/^\uFEFF/, ''));

const FONTS = {
  source: 'the-year-of-the-camel-bold.otf',
  answer: 'the-year-of-the-camel-extrabold.otf',
};

function loadShapeFont(file) {
  const buf = fs.readFileSync(path.join(ROOT, 'fonts', file));
  const blob = new hb.Blob(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const face = new hb.Face(blob);
  const hbfont = new hb.Font(face);
  const otfont = opentype.loadSync(path.join(ROOT, 'fonts', file));
  return { hbfont, otfont, upem: face.upem };
}

function shapeRun(font, text) {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  buffer.direction = 'rtl';
  hb.shape(font.hbfont, buffer);
  const infos = buffer.getGlyphInfos();
  const positions = buffer.getGlyphPositions();
  return infos.map((info, i) => ({
    gid: info.codepoint,
    cluster: info.cluster,
    adv: positions[i].xAdvance,
    xoff: positions[i].xOffset,
    yoff: positions[i].yOffset,
  }));
}

const cache = new Map();
function glyphData(font, gid) {
  const key = `${font.otfont.names.postScriptName?.en || ''}:${gid}`;
  if (cache.has(gid) && cache.fontKey === key) return cache.get(gid);
  const g = font.otfont.glyphs.get(gid);
  const upem = font.upem;
  const p = g.getPath(0, 0, upem);
  const bbox = p.getBoundingBox();
  let d = '';
  try { d = p.toPathData(1); } catch (e) { d = ''; }
  const out = {
    path: d,
    cx: +(((bbox.x1 + bbox.x2) / 2) || 0).toFixed(1),
    cy: +(((bbox.y1 + bbox.y2) / 2) || 0).toFixed(1),
    x1: +((bbox.x1) || 0).toFixed(1),
    x2: +((bbox.x2) || 0).toFixed(1),
  };
  cache.fontKey = key;
  cache.set(gid, out);
  return out;
}

// A tiny cache per font (the generic cache above is intentionally replaced by this safer one)
const glyphCaches = new WeakMap();
function getGlyph(font, gid) {
  let m = glyphCaches.get(font);
  if (!m) { m = new Map(); glyphCaches.set(font, m); }
  if (m.has(gid)) return m.get(gid);
  const g = font.otfont.glyphs.get(gid);
  const upem = font.upem;
  const p = g.getPath(0, 0, upem);
  const bbox = p.getBoundingBox();
  let d = '';
  try { d = p.toPathData(1); } catch (e) { d = ''; }
  const out = {
    d,
    cx: +((((bbox.x1 + bbox.x2) / 2) || 0)).toFixed(1),
    cy: +((((bbox.y1 + bbox.y2) / 2) || 0)).toFixed(1),
  };
  m.set(gid, out);
  return out;
}

function layout(font, text) {
  // Split on single spaces, remembering global character indexes.
  const words = [];
  let pos = 0;
  for (const w of text.split(' ')) {
    words.push({ text: w, start: pos });
    pos += w.length + 1;
  }
  const spaceRun = shapeRun(font, ' ');
  const spaceAdv = spaceRun[0]?.adv || Math.round(font.upem * 0.2);
  const glyphs = [];
  let penX = 0;
  // RTL: first logical word belongs on the RIGHT, so lay words out from last to first
  // (the glyph array ends up in visual left→right order, matching HarfBuzz within each word).
  words.slice().reverse().forEach((word, wi) => {
    if (wi > 0) penX += spaceAdv;
    const run = shapeRun(font, word.text);
    const clusters = [...new Set(run.map(g => g.cluster))].sort((a, b) => a - b);
    for (const item of run) {
      const nextCluster = clusters.find(c => c > item.cluster);
      const c0 = word.start + item.cluster;
      const c1 = word.start + (nextCluster === undefined ? word.text.length - 1 : nextCluster - 1);
      const gd = getGlyph(font, item.gid);
      if (gd.d) {
        glyphs.push({
          d: gd.d,
          x: penX + item.xoff,
          y: -item.yoff,
          adv: item.adv,
          c0, c1, wi,
          cx: gd.cx, cy: gd.cy,
          gid: item.gid,
        });
      }
      penX += item.adv;
    }
  });
  return { text, width: penX, upem: font.upem, glyphs };
}

const fonts = {
  source: loadShapeFont(FONTS.source),
  answer: loadShapeFont(FONTS.answer),
};

function hasUndefined(layoutData) {
  return layoutData.glyphs.some(g => g.gid === 0);
}

function buildEntry(q) {
  const src = layout(fonts.source, q.question);
  const ans = layout(fonts.answer, q.answer);
  if (hasUndefined(src) || hasUndefined(ans)) {
    console.warn('Missing glyph in', q.id, q.question, q.answer);
  }
  // Map every non-space answer character to the earliest possible source index, preserving order.
  const qChars = [...q.question];
  const aChars = [...q.answer];
  let cursor = 0;
  const charMap = [];
  for (const ch of aChars) {
    if (ch === ' ') { charMap.push(-1); continue; }
    const idx = qChars.indexOf(ch, cursor);
    if (idx === -1) throw new Error(`Cannot map answer "${q.answer}" into "${q.question}" at ${ch}`);
    charMap.push(idx);
    cursor = idx + 1;
  }
  const selected = new Set(charMap.filter(i => i >= 0));
  // Classify source glyphs by whether their character span is fully / partly / not selected.
  for (const g of src.glyphs) {
    let n = 0, s = 0;
    for (let i = g.c0; i <= g.c1; i++) {
      if (qChars[i] === ' ') continue;
      n++;
      if (selected.has(i)) s++;
    }
    g.state = s === 0 ? 'extra' : (s === n ? 'keep' : 'mixed');
  }
  // For each answer glyph, remember which source characters it draws from.
  for (const g of ans.glyphs) {
    const map = [];
    for (let i = g.c0; i <= g.c1; i++) {
      if (aChars[i] === ' ') continue;
      if (charMap[i] >= 0) map.push(charMap[i]);
    }
    g.from = map;
  }
  return {
    id: q.id,
    question: q.question,
    answer: q.answer,
    charMap,
    selected: [...selected].sort((a, b) => a - b),
    src,
    ans,
  };
}

const shaped = {
  fonts: { source: FONTS.source, answer: FONTS.answer },
  entries: data.map(buildEntry),
  demo: buildEntry({ id: 0, question: demoData.question, answer: demoData.answer }),
};
fs.writeFileSync(path.join(ROOT, 'src/shaped.json'), JSON.stringify(shaped));
const bytes = fs.statSync(path.join(ROOT, 'src/shaped.json')).size;
console.log('Wrote src/shaped.json', (bytes / 1024).toFixed(1) + ' KB');
for (const e of shaped.entries.slice(0, 3)) {
  console.log(e.id, e.question, '->', e.answer, '| glyphs', e.src.glyphs.length, '| states', e.src.glyphs.map(g => g.state).join(','), '| answer glyphs', e.ans.glyphs.length, '| from', e.ans.glyphs.map(g => g.from.join('+')).join(' '));
}
console.log('demo', shaped.demo.question, '->', shaped.demo.answer, '| glyphs', shaped.demo.src.glyphs.length, '| states', shaped.demo.src.glyphs.map(g => g.state).join(','), '| answer glyphs', shaped.demo.ans.glyphs.length, '| from', shaped.demo.ans.glyphs.map(g => g.from.join('+')).join(' '), '| charMap', shaped.demo.charMap.join(','));
let stats = { extra: 0, keep: 0, mixed: 0 };
for (const e of shaped.entries) for (const g of e.src.glyphs) stats[g.state]++;
console.log('glyph states', stats);

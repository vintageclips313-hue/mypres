import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');

/* ---------- الخطوط ---------- */
const FONT_FACES = [
  ['Thmanyah', 300, 'thmanyah-sans-Light.otf'],
  ['Thmanyah', 400, 'thmanyah-sans-Regular.otf'],
  ['Thmanyah', 500, 'thmanyah-sans-Medium.otf'],
  ['Thmanyah', 700, 'thmanyah-sans-Bold.otf'],
  ['YearOfCamel', 700, 'the-year-of-the-camel-bold.otf'],
  ['YearOfCamel', 800, 'the-year-of-the-camel-extrabold.otf'],
];
const fontsCss = FONT_FACES.map(([family, weight, file]) => {
  const buf = fs.readFileSync(path.join(ROOT, 'fonts', file));
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/otf;base64,${buf.toString('base64')}) format('opentype');}`;
}).join('\n');

/* ---------- الأنماط ---------- */
const styleDir = path.join(SRC, 'styles');
const cssFiles = fs.readdirSync(styleDir).filter((f) => f.endsWith('.css')).sort();
const css = cssFiles.map((f) => `/* ${f} */\n${read(path.join(styleDir, f))}`).join('\n');

/* ---------- السكربت ---------- */
const jsDir = path.join(SRC, 'js');
const jsFiles = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();
const js = jsFiles.map((f) => `/* ${f} */\n${read(path.join(jsDir, f))}`).join('\n');
const app = `(() => {\n'use strict';\n${js}\n})();`;

/* ---------- البيانات المشكّلة ---------- */
const shaped = JSON.parse(read(path.join(SRC, 'shaped.json')));
const shapedJs = JSON.stringify(shaped).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/* ---------- الصور والصوت ---------- */
const assetDir = path.join(SRC, 'assets');
const asset = (file, mime) => `data:${mime};base64,${fs.readFileSync(path.join(assetDir, file)).toString('base64')}`;
const assets = {
  arch: asset('arch.jpg', 'image/jpeg'),
  afkar: asset('afkar.webp', 'image/webp'),
  rabie: asset('rabie.jpg', 'image/jpeg'),
  audio: asset('thanks.mp3', 'audio/mpeg'),
};
const assetsJs = JSON.stringify(assets).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/* ---------- التجميع ---------- */
let html = read(path.join(SRC, 'template.html'));
// نحمي وسوم السكربت من أي إغلاق مبكر
html = html.replace('/*__FONTS__*/', () => fontsCss);
html = html.replace('/*__CSS__*/', () => css);
html = html.replace('/*__SHAPED__*/', () => shapedJs);
html = html.replace('/*__ASSETS__*/', () => assetsJs);
html = html.replace('/*__APP__*/', () => app.replace(/<\/script/gi, '<\\/script'));

const outIndex = path.join(ROOT, 'index.html');
fs.writeFileSync(outIndex, html);
const outCopy = path.join(ROOT, '..', 'نحت-الحروف.html');
fs.writeFileSync(outCopy, html);

console.log('CSS files:', cssFiles.join(', '));
console.log('JS files:', jsFiles.join(', '));
console.log('index.html:', (fs.statSync(outIndex).size / 1024 / 1024).toFixed(2), 'MB');
console.log('copy:', outCopy);

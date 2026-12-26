import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const REPO = path.join(ROOT, 'presentation-repo');
const SRC = path.join(REPO, 'math-symbols-src');

const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');

const FONT_FACES = [
  ['Thmanyah', 400, 'thmanyah-sans-Regular.otf'],
  ['Thmanyah', 500, 'thmanyah-sans-Medium.otf'],
  ['Thmanyah', 700, 'thmanyah-sans-Bold.otf'],
  ['YearOfCamel', 400, 'the-year-of-the-camel-regular.otf'],
  ['YearOfCamel', 500, 'the-year-of-the-camel-medium.otf'],
  ['YearOfCamel', 700, 'the-year-of-the-camel-bold.otf'],
  ['YearOfCamel', 800, 'the-year-of-the-camel-extrabold.otf'],
];

const fontsCss = FONT_FACES.map(([family, weight, file]) => {
  const buf = fs.readFileSync(path.join(REPO, 'fonts', file));
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/otf;base64,${buf.toString('base64')}) format('opentype');}`;
}).join('\n');

const css = read(path.join(SRC, 'styles.css'));
const data = JSON.parse(read(path.join(SRC, 'data.json')));
const dataJs = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const fileToDataUri = (filePath, mime) => {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
};

const assets = {
  paperBg: fileToDataUri(path.join(ROOT, 'src', 'assets', 'images', 'math_paper_bg_1798253186853.jpg'), 'image/jpeg'),
  heroReal: fileToDataUri(path.join(ROOT, 'src', 'assets', 'images', 'math_hero_real_1798253186224.jpg'), 'image/jpeg'),
  closingBg: fileToDataUri(path.join(ROOT, 'src', 'assets', 'images', 'math_closing_bg_1798253188065.jpg'), 'image/jpeg'),
  rabie: fileToDataUri(path.join(REPO, 'src', 'assets', 'rabie.jpg'), 'image/jpeg'),
  prankVoice: fileToDataUri(path.join(SRC, 'assets', 'prank_voice.mp3'), 'audio/mpeg'),
  wisdomVoice: fileToDataUri(path.join(SRC, 'assets', 'wisdom_voice.mp3'), 'audio/mpeg'),
  wisdomProphet: fileToDataUri(path.join(SRC, 'assets', 'wisdom_prophet_art.webp'), 'image/webp'),
};

// Optional user voice recording for Slide 5 (if placed at math-symbols-src/assets/voice_intro.mp3)
const voiceIntroPath = path.join(SRC, 'assets', 'voice_intro.mp3');
if (fs.existsSync(voiceIntroPath)) {
  assets.voiceIntro = fileToDataUri(voiceIntroPath, 'audio/mpeg');
}

const assetsJs = JSON.stringify(assets).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const app = `(() => {\n'use strict';\n${read(path.join(SRC, 'app.js'))}\n})();`;

let html = read(path.join(SRC, 'template.html'));
html = html.replace('/*__FONTS__*/', () => fontsCss);
html = html.replace('/*__CSS__*/', () => css);
html = html.replace('/*__DATA__*/', () => dataJs);
html = html.replace('/*__ASSETS__*/', () => assetsJs);
html = html.replace('/*__APP__*/', () => app.replace(/<\/script/gi, '<\\/script'));

const outRoot = path.join(ROOT, 'mathcodes.html');
fs.writeFileSync(outRoot, html);

console.log('Built mathcodes.html:', (fs.statSync(outRoot).size / 1024 / 1024).toFixed(2), 'MB');

import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const REPO = path.join(ROOT, 'presentation-repo');
const SRC = path.join(REPO, 'fi-batnihi-src');

const read = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');

const FONT_FACES = [
  ['Thmanyah', 300, 'thmanyah-sans-Light.otf'],
  ['Thmanyah', 400, 'thmanyah-sans-Regular.otf'],
  ['Thmanyah', 500, 'thmanyah-sans-Medium.otf'],
  ['Thmanyah', 700, 'thmanyah-sans-Bold.otf'],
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

const heroPath = path.join(ROOT, 'src', 'assets', 'images', 'fi_batnihi_hero_seamless_1798239651384.jpg');
const closingPath = path.join(ROOT, 'src', 'assets', 'images', 'fi_batnihi_closing_bg_1798239637913.jpg');
const afkarPath = path.join(REPO, 'src', 'assets', 'afkar.webp');
const rabiePath = path.join(REPO, 'src', 'assets', 'rabie.jpg');
const audioPath = path.join(REPO, 'src', 'assets', 'thanks.mp3');
const shamiPath = path.join(SRC, 'assets', 'shami_char.webp');
const iraqiPath = path.join(SRC, 'assets', 'iraqi_char.webp');
const indianOnePath = path.join(SRC, 'assets', 'indian_one.webp');
const indianTwoPath = path.join(SRC, 'assets', 'indian_two.webp');
const alNassrPath = path.join(SRC, 'assets', 'al_nassr.png');
const spoiledGirlPath = path.join(SRC, 'assets', 'spoiled_girl.webp');

const assets = {
  hero: fileToDataUri(heroPath, 'image/jpeg'),
  closing: fileToDataUri(closingPath, 'image/jpeg'),
  afkar: fileToDataUri(afkarPath, 'image/webp'),
  rabie: fileToDataUri(rabiePath, 'image/jpeg'),
  audio: fileToDataUri(audioPath, 'audio/mpeg'),
  shami: fileToDataUri(shamiPath, 'image/webp'),
  iraqi: fileToDataUri(iraqiPath, 'image/webp'),
  indianOne: fileToDataUri(indianOnePath, 'image/webp'),
  indianTwo: fileToDataUri(indianTwoPath, 'image/webp'),
  alNassr: fileToDataUri(alNassrPath, 'image/png'),
  spoiledGirl: fileToDataUri(spoiledGirlPath, 'image/webp'),
};
const assetsJs = JSON.stringify(assets).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

const app = `(() => {\n'use strict';\n${read(path.join(SRC, 'app.js'))}\n})();`;

let html = read(path.join(SRC, 'template.html'));
html = html.replace('/*__FONTS__*/', () => fontsCss);
html = html.replace('/*__CSS__*/', () => css);
html = html.replace('/*__DATA__*/', () => dataJs);
html = html.replace('/*__ASSETS__*/', () => assetsJs);
html = html.replace('/*__APP__*/', () => app.replace(/<\/script/gi, '<\\/script'));

const outRepo = path.join(REPO, 'fi-batnihi.html');
const outPublic = path.join(ROOT, 'public', 'fi-batnihi.html');
fs.writeFileSync(outRepo, html);
fs.writeFileSync(outPublic, html);

console.log('Built fi-batnihi.html:', (fs.statSync(outRepo).size / 1024 / 1024).toFixed(2), 'MB');

/* تدقيق شامل للتصميم الجديد: كل الأسئلة والأجوبة الخمسة والثلاثون في مقاس اللابتوب
   يتحقّق من: العنوان وعدد الكلمات، مركز العبارة والجواب (800,450)، البقاء داخل المنطقة الآمنة،
   عدم التداخل مع سهمَي التنقّل، اكتمال الزوال، وخلوّ الصفحة من أي نصّ زائد. */
const { chromium } = require('C:/Users/SSSD/Documents/Codex/2026-12-16/new-chat/node_modules/playwright-core');

const EXE = 'C:/Users/SSSD/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const URL = 'file:///C:/Users/SSSD/.config/opencode/naht-al-huroof/index.html';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[+d]);
const WC = ['', 'كلمة واحدة', 'كلمتان', 'ثلاث كلمات', 'أربع كلمات'];
const wordCountLabel = (t) => WC[t.trim().split(/\s+/).filter(Boolean).length];

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) pass++;
  else { fail++; console.log('  FAIL', name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(URL);
  await sleep(500);

  const data = await page.evaluate(() => window.__SHAPED__.entries.map((e) => ({ id: e.id, q: e.question, a: e.answer })));
  let maxAbsDx = 0, maxAbsDy = 0, worstBox = null, worstArea = 0;

  // قياس حروف معيّنة داخل الـ SVG بإحداثيات viewBox
  const measure = (sel, glyphSel) => page.evaluate(({ sel, glyphSel }) => {
    const sl = document.querySelector(sel);
    const svg = sl.querySelector('.stage-svg');
    const m = svg.getScreenCTM().inverse();
    const els = Array.from(sl.querySelectorAll(glyphSel));
    const vis = els.filter((g) => +getComputedStyle(g).opacity > 0.02);
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    let sx1 = Infinity, sy1 = Infinity, sx2 = -Infinity, sy2 = -Infinity;
    vis.forEach((g) => {
      const r = g.getBoundingClientRect();
      sx1 = Math.min(sx1, r.left); sy1 = Math.min(sy1, r.top);
      sx2 = Math.max(sx2, r.right); sy2 = Math.max(sy2, r.bottom);
      const p1 = new DOMPoint(r.left, r.top).matrixTransform(m);
      const p2 = new DOMPoint(r.right, r.bottom).matrixTransform(m);
      x1 = Math.min(x1, p1.x); y1 = Math.min(y1, p1.y);
      x2 = Math.max(x2, p2.x); y2 = Math.max(y2, p2.y);
    });
    const vis2 = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const nav = ['#prevBtn', '#nextBtn'].map((s) => {
      const el = document.querySelector(s);
      const r = el.getBoundingClientRect();
      const on = !el.disabled && +getComputedStyle(el).opacity > 0.01;
      return on ? r : null;
    }).filter(Boolean);
    const overlapsNav = nav.some((r) => !(sx2 <= r.left + 2 || sx1 >= r.right - 2 || sy2 <= r.top + 2 || sy1 >= r.bottom - 2));
    const wm = sl.querySelector('.game__watermark');
    const countEl = sl.querySelector('.game__count');
    const kickerEl = sl.querySelector('.game__kicker');
    const countR = countEl.getBoundingClientRect();
    const kickerR = kickerEl.getBoundingClientRect();
    return {
      n: els.length, vis: vis.length,
      center: [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)],
      box: [Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)],
      screen: [Math.round(sx1), Math.round(sy1), Math.round(sx2), Math.round(sy2)],
      overlapsNav,
      kicker: kickerEl?.textContent.replace(/\s+/g, ' ').trim(),
      count: countEl?.textContent.trim(),
      // عدد الكلمات كبير على اليسار، و«السؤال ١» على اليمين، ولا يتداخلان
      countLeft: countR.right < kickerR.left && (countR.left + countR.right) / 2 < window.innerWidth / 2,
      countBig: parseFloat(getComputedStyle(countEl).fontSize) >= 30,
      countClear: !(countR.right > kickerR.left && countR.left < kickerR.right && countR.bottom > kickerR.top && countR.top < kickerR.bottom),
      countInView: countR.left >= 0 && countR.right <= window.innerWidth && countR.top >= 0 && countR.bottom <= window.innerHeight,
      sameRow: Math.abs((countR.top + countR.bottom) / 2 - (kickerR.top + kickerR.bottom) / 2) < 16,
      wm: wm ? wm.textContent.trim() : '',
      wmCls: wm ? wm.className : '',
      text: vis2(sl),
      buttons: sl.querySelectorAll('button').length,
      sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      iw: window.innerWidth, ih: window.innerHeight,
    };
  }, { sel, glyphSel });

  for (let i = 0; i < data.length; i++) {
    const e = data[i];
    const qIdx = 2 + i * 2, aIdx = qIdx + 1;
    const label = wordCountLabel(e.a);
    const head = `السؤال ${ar(e.id)}`;

    /* ---- السؤال ---- */
    await page.evaluate((idx) => window.__NAHT__.goTo(idx), qIdx);
    await sleep(1300);
    const q = await measure('.slide--question', '.q-glyph');
    const tag = `#${String(e.id).padStart(2, '0')}`;
    check(`${tag} q head`, q.kicker === head, q.kicker);
    check(`${tag} q word-count`, q.count === label, q.count);
    check(`${tag} q count big on the left, same row, no overlap`, q.countLeft && q.countBig && q.countClear && q.countInView && q.sameRow, JSON.stringify({ left: q.countLeft, big: q.countBig, clear: q.countClear, inView: q.countInView, row: q.sameRow }));
    check(`${tag} q watermark`, q.wm === '؟' && !q.wmCls.includes('--answer'), q.wm);
    check(`${tag} q glyphs visible`, q.n > 0 && q.vis === q.n, `${q.vis}/${q.n}`);
    check(`${tag} q centered`, Math.abs(q.center[0] - 800) <= 20 && Math.abs(q.center[1] - 450) <= 20, JSON.stringify(q.center));
    check(`${tag} q in safe box`, q.box[0] > 40 && q.box[2] < 1560 && q.box[1] > 60 && q.box[3] < 860, JSON.stringify(q.box));
    check(`${tag} q text minimal`, q.text === `؟ ${head} ${label}`, q.text);
    check(`${tag} q clears nav arrows`, !q.overlapsNav, JSON.stringify(q.screen));
    check(`${tag} q no overflow`, q.sw <= q.iw && q.sh <= q.ih, `${q.sw}x${q.sh}`);

    /* ---- الجواب ---- */
    await page.evaluate((idx) => window.__NAHT__.goTo(idx), aIdx);
    await page.waitForFunction(() => document.querySelector('.slide--answer .answer-svg.is-celebrating'), null, { timeout: 15000 });
    await sleep(1000);
    const a = await measure('.slide--answer', '.ans-target');
    const srcLeft = await page.evaluate(() => Array.from(document.querySelectorAll('.ans-src .glyph')).filter((g) => +getComputedStyle(g).opacity > 0.02).length);
    check(`${tag} a complete`, a.n > 0 && a.vis === a.n && srcLeft === 0, `${a.vis}/${a.n} src=${srcLeft}`);
    check(`${tag} a centered in place`, Math.abs(a.center[0] - 800) <= 22 && Math.abs(a.center[1] - 450) <= 22, JSON.stringify(a.center));
    check(`${tag} a same center as q`, Math.abs(a.center[0] - q.center[0]) <= 6 && Math.abs(a.center[1] - q.center[1]) <= 6, `${q.center} → ${a.center}`);
    check(`${tag} a in safe box`, a.box[0] > 40 && a.box[2] < 1560 && a.box[1] > 60 && a.box[3] < 860, JSON.stringify(a.box));
    check(`${tag} a clears nav arrows`, !a.overlapsNav, JSON.stringify(a.screen));
    check(`${tag} a watermark`, a.wm === 'الجواب' && a.wmCls.includes('--answer'), a.wm);
    check(`${tag} a head`, a.kicker === head && a.count === label, `${a.kicker} | ${a.count}`);
    check(`${tag} a count big on the left, same row, no overlap`, a.countLeft && a.countBig && a.countClear && a.countInView && a.sameRow, JSON.stringify({ left: a.countLeft, big: a.countBig, clear: a.countClear, inView: a.countInView, row: a.sameRow }));
    check(`${tag} a text minimal`, a.text === `الجواب ${head} ${label}`, a.text);
    check(`${tag} a no buttons/overflow`, a.buttons === 0 && a.sw <= a.iw && a.sh <= a.ih);
    const dx = Math.abs(a.center[0] - q.center[0]), dy = Math.abs(a.center[1] - q.center[1]);
    if (dx > maxAbsDx) maxAbsDx = dx;
    if (dy > maxAbsDy) maxAbsDy = dy;
    const w = a.box[2] - a.box[0], area = w * (a.box[3] - a.box[1]);
    if (area > worstArea) { worstArea = area; worstBox = { id: e.id, a: a.box, q: q.box, screen: a.screen }; }
    console.log(`${tag} q ${JSON.stringify(q.box)} → a ${JSON.stringify(a.box)}  ${head} · ${label}  (${e.q} → ${e.a})`);
  }

  console.log('\nmax |Δcenter| between question and answer:', maxAbsDx, 'x /', maxAbsDy, 'y (viewBox units)');
  console.log('largest answer ink box:', JSON.stringify(worstBox));
  check('no console/page errors', errors.length === 0, errors.join(' | '));
  console.log(`RESULT pass=${pass} fail=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

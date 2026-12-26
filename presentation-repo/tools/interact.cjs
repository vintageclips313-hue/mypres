/* اختبار التفاعل للتصميم الجديد: التنقّل، اللمس، الصوت، الختام المرافق للصوت، وتقليل الحركة */
const { chromium } = require('C:/Users/SSSD/Documents/Codex/2026-12-16/new-chat/node_modules/playwright-core');
const EXE = 'C:/Users/SSSD/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const URL = 'file:///C:/Users/SSSD/.config/opencode/naht-al-huroof/index.html';

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('  PASS', name, extra); }
  else { fail++; console.log('  FAIL', name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.addInitScript(() => {
    window.__ac = 0; window.__osc = 0; window.__buf = 0; window.__acState = () => 'none';
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      window.AudioContext = class extends AC {
        constructor(...a) {
          super(...a);
          window.__ac++;
          window.__acState = () => this.state;
          const co = this.createOscillator.bind(this);
          this.createOscillator = () => { window.__osc++; return co(); };
          const cb = this.createBufferSource.bind(this);
          this.createBufferSource = () => { window.__buf++; return cb(); };
        }
      };
    }
  });
  await page.goto(URL);
  await sleep(700);

  const state = () => page.evaluate(() => ({
    cur: window.__NAHT__.current(),
    type: document.querySelector('#app').dataset.type,
    slides: document.querySelectorAll('#deck > .slide').length,
    prevDisabled: document.querySelector('#prevBtn').disabled,
    nextDisabled: document.querySelector('#nextBtn').disabled,
    beckon: document.querySelector('#nextBtn').classList.contains('is-beckon'),
    buttons: document.querySelectorAll('#app button').length,
    navBtns: document.querySelectorAll('#app .nav-btn').length,
  }));

  const absent = (sels) => page.evaluate((list) => list.filter((s) => document.querySelector(s)), sels);
  const REMOVED = [
    '#progressTrack', '#progressLabel', '#progress', '#brand', '#btnSound', '#btnFull', '.seg',
    '.foot-orn', '.game__foot', '.answer-title', '.replay-btn', '.demo-replay', '.demo-legend',
    '.demo-caption', '.hero__kicker', '.hero__actions', '.btn-start', '.hero__hint', '.hero__desc',
    '.thanks__rosette', '.thanks__actions', '.thanks__kicker', '.thanks__sub', '.thanks__brand',
    '.thanks__rule', '.q-prompt', '.stage-cap', '.game__wing', '.stage-frame', '.explain__title',
    '.explain__intro', '.steps', '.rule-note', '.eyebrow', '.demo-card__head', '#dust', 'canvas',
    '.bg__grain', '.ans-halo', '.ans-sparks', '.halo', '.spark', '.sun',
  ];

  console.log('— init / هيكل بسيط');
  let s = await state();
  check('starts at title', s.cur === 0 && s.type === 'title');
  check('one slide in DOM', s.slides === 1);
  check('prev disabled, next enabled + beckon', s.prevDisabled && !s.nextDisabled && s.beckon);
  check('only two buttons in app (nav arrows)', s.buttons === 2 && s.navBtns === 2, `buttons=${s.buttons}`);
  const missingUi = await absent(REMOVED);
  check('all removed/decorative UI is absent', missingUi.length === 0, missingUi.join(', '));
  const t1 = await page.evaluate(() => {
    const vis = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const sl = document.querySelector('.slide--title');
    const img = sl.querySelector('.arch img');
    const lines = Array.from(sl.querySelectorAll('.hero__line')).map((e) => e.textContent.trim());
    const sub = sl.querySelector('.hero__sub');
    const r = sl.getBoundingClientRect();
    return {
      lines, sub: sub ? sub.textContent.replace(/\s+/g, ' ').trim() : '',
      imgs: sl.querySelectorAll('img').length, imgOk: !!img && img.complete && img.naturalWidth > 0,
      arch: !!sl.querySelector('.arch'),
      text: vis(sl), bgKids: document.querySelectorAll('.bg > *').length,
      demoSheen: null,
    };
  });
  check('title lines = نحت / الحروف', t1.lines.length === 2 && t1.lines[0] === 'نَحْت' && t1.lines[1] === 'الحروف', JSON.stringify(t1.lines));
  check('title subtitle = أزِل الزوائد… يبقَ المعنى', t1.sub === 'أزِل الزوائد… يبقَ المعنى', t1.sub);
  check('title arch painting embedded + loaded', t1.arch && t1.imgOk && t1.imgs === 1);
  check('title has no extra text besides line+sub', !t1.text.includes('خمسةٌ') && !t1.text.includes('ابدأ') && !t1.text.includes('نشاط'), t1.text);
  check('static background: 2 layers only', t1.bgKids === 2, String(t1.bgKids));

  console.log('— keyboard navigation');
  await page.keyboard.press('ArrowLeft');
  await sleep(800);
  s = await state();
  check('ArrowLeft → explain', s.cur === 1 && s.type === 'explain', `slides=${s.slides}`);
  check('only active slide in DOM after transition', s.slides === 1);
  const ex = await page.evaluate(() => {
    const vis = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const sl = document.querySelector('.slide--explain');
    const card = sl.querySelector('.demo-card');
    return {
      lead: sl.querySelector('.explain__lead')?.textContent.replace(/\s+/g, ' ').trim(),
      cards: sl.querySelectorAll('.demo-card').length,
      sheen: card ? getComputedStyle(card, '::after').animationName : '',
      imgs: sl.querySelectorAll('img').length,
      svg: !!sl.querySelector('.demo-card .answer-svg'),
      text: vis(sl),
    };
  });
  check('explain: one card with demo svg, no heading', ex.cards === 1 && ex.svg && ex.imgs === 0, JSON.stringify({ cards: ex.cards, svg: ex.svg }));
  check('explain: minimal lead text only', ex.text.startsWith('في كلّ عبارة') && !ex.text.includes('الطريقة'), ex.text);
  check('explain: card has moving sheen', ex.sheen === 'sheenSweep', ex.sheen);
  const demoSR = await page.evaluate(() => document.querySelector('.slide--explain .sr-only')?.textContent.replace(/\s+/g, ' ').trim());
  check('explain: example = عناوين الحياكة → عين الحياة', demoSR === 'مثال محلول: من «عناوين الحياكة» تبقى «عين الحياة».', demoSR);
  const demoRead = () => page.evaluate(() => {
    const svg = document.querySelector('.slide--explain .answer-svg');
    return {
      celebrating: svg.classList.contains('is-celebrating'),
      targets: Array.from(document.querySelectorAll('.demo-card .ans-target')).map((e) => +getComputedStyle(e).opacity),
      src: Array.from(document.querySelectorAll('.demo-card .ans-src .glyph')).map((e) => +getComputedStyle(e).opacity),
    };
  });
  await page.waitForFunction(() => document.querySelector('.slide--explain .answer-svg.is-celebrating'), null, { timeout: 15000 });
  const demo1 = await demoRead();
  check('explain: demo forms «عين الحياة» in place (7 glyphs), extras gone', demo1.targets.length === 7 && demo1.targets.every((o) => o > 0.99) && demo1.src.length === 12 && demo1.src.every((o) => o < 0.02), JSON.stringify(demo1));

  // «يتكرّر ولا يقف»: ننتظر عودته إلى البداية ثم نتحقّق من اكتماله مرّتين إضافيّتين
  let demoCycles = 0, demoResetOk = false;
  for (let c = 0; c < 2; c++) {
    await page.waitForFunction(() => !document.querySelector('.slide--explain .answer-svg.is-celebrating'), null, { timeout: 15000 });
    if (c === 0) {
      await sleep(950);
      const mid = await demoRead();
      demoResetOk = !mid.celebrating && mid.src.length === 12 && mid.src.every((o) => o > 0.98) && mid.targets.length === 7 && mid.targets.every((o) => o < 0.02);
    }
    await page.waitForFunction(() => document.querySelector('.slide--explain .answer-svg.is-celebrating'), null, { timeout: 15000 });
    const done = await demoRead();
    if (done.targets.length === 7 && done.targets.every((o) => o > 0.99) && done.src.every((o) => o < 0.02)) demoCycles++;
  }
  check('explain: demo resets to the full question and replays by itself', demoResetOk);
  check('explain: demo keeps looping (solved twice more, never stops)', demoCycles === 2, `cycles=${demoCycles}`);

  await page.keyboard.press('Space');
  await sleep(800);
  s = await state();
  check('Space → q1', s.cur === 2 && s.type === 'question');
  check('prev/next enabled on q1', !s.prevDisabled && !s.nextDisabled);
  await sleep(900);
  const q1 = await page.evaluate(() => {
    const vis = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const sl = document.querySelector('.slide--question');
    const svg = sl.querySelector('.q-phrase');
    const m = svg.getScreenCTM().inverse();
    const gs = Array.from(sl.querySelectorAll('.q-glyph'));
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    gs.forEach((g) => { const r = g.getBoundingClientRect(); const p1 = new DOMPoint(r.left, r.top).matrixTransform(m); const p2 = new DOMPoint(r.right, r.bottom).matrixTransform(m); x1 = Math.min(x1, p1.x); y1 = Math.min(y1, p1.y); x2 = Math.max(x2, p2.x); y2 = Math.max(y2, p2.y); });
    return {
      kicker: sl.querySelector('.game__kicker')?.textContent.replace(/\s+/g, ' ').trim(),
      label: sl.querySelector('.game__count')?.textContent.trim(),
      pos: (() => {
        const ce = sl.querySelector('.game__count'), ke = sl.querySelector('.game__kicker');
        const c = ce.getBoundingClientRect(), k = ke.getBoundingClientRect();
        return { c: [c.left, c.top, c.right, c.bottom], k: [k.left, k.top, k.right, k.bottom], fsC: parseFloat(getComputedStyle(ce).fontSize), fsK: parseFloat(getComputedStyle(ke).fontSize), vw: window.innerWidth };
      })(),
      wm: sl.querySelector('.game__watermark')?.textContent.trim(),
      glyphs: gs.length, visible: gs.filter((g) => +getComputedStyle(g).opacity > 0.98).length,
      center: [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)],
      box: [Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)],
      text: vis(sl),
      imgCount: sl.querySelectorAll('img').length,
    };
  });
  check('q1 head = السؤال ١', q1.kicker === 'السؤال ١', q1.kicker);
  check('q1 word count = كلمة واحدة', q1.label === 'كلمة واحدة', q1.label);
  check('q1 count: large on the top-left, same row as السؤال ١, inside viewport, no overlap',
    q1.pos.c[2] < q1.pos.k[0] && (q1.pos.c[0] + q1.pos.c[2]) / 2 < q1.pos.vw / 2 && (q1.pos.k[0] + q1.pos.k[2]) / 2 > q1.pos.vw / 2
    && q1.pos.fsC >= q1.pos.fsK && q1.pos.fsC >= 30
    && Math.abs((q1.pos.c[1] + q1.pos.c[3]) / 2 - (q1.pos.k[1] + q1.pos.k[3]) / 2) < 16
    && q1.pos.c[0] >= 0 && q1.pos.c[1] >= 0 && q1.pos.c[2] <= q1.pos.vw && q1.pos.k[2] <= q1.pos.vw, JSON.stringify(q1.pos));
  check('q1 watermark = ؟ only', q1.wm === '؟');
  check('q1 all phrase glyphs visible', q1.glyphs > 0 && q1.visible === q1.glyphs, `${q1.visible}/${q1.glyphs}`);
  check('q1 phrase centered in place (~800,450)', Math.abs(q1.center[0] - 800) < 20 && Math.abs(q1.center[1] - 450) < 20, JSON.stringify(q1.center));
  check('q1 phrase within safe box', q1.box[0] > 40 && q1.box[2] < 1560 && q1.box[1] > 60 && q1.box[3] < 860, JSON.stringify(q1.box));
  check('q1 no extra text (watermark ؟ + head only)', q1.text === '؟ السؤال ١ كلمة واحدة', q1.text);

  console.log('— answer slide: in place + gold + no replay');
  const sndBefore = await page.evaluate(() => ({ ac: window.__ac, osc: window.__osc, buf: window.__buf }));
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => document.querySelector('.slide--answer .answer-svg.is-celebrating'), null, { timeout: 15000 });
  await sleep(1100);
  s = await state();
  check('ArrowLeft → answer 1', s.cur === 3 && s.type === 'answer', `cur=${s.cur}`);
  const a1 = await page.evaluate(() => {
    const vis = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const sl = document.querySelector('.slide--answer');
    const svg = sl.querySelector('.answer-svg');
    const m = svg.getScreenCTM().inverse();
    const tgs = Array.from(sl.querySelectorAll('.ans-target'));
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    tgs.forEach((g) => { const r = g.getBoundingClientRect(); const p1 = new DOMPoint(r.left, r.top).matrixTransform(m); const p2 = new DOMPoint(r.right, r.bottom).matrixTransform(m); x1 = Math.min(x1, p1.x); y1 = Math.min(y1, p1.y); x2 = Math.max(x2, p2.x); y2 = Math.max(y2, p2.y); });
    const src = Array.from(sl.querySelectorAll('.ans-src .glyph'));
    return {
      targets: tgs.length, tOp: tgs.map((e) => +getComputedStyle(e).opacity), sOp: src.filter((e) => +getComputedStyle(e).opacity > 0.02).length,
      center: [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)],
      box: [Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)],
      wm: sl.querySelector('.game__watermark')?.textContent.trim(),
      wmCls: sl.querySelector('.game__watermark')?.className,
      head: sl.querySelector('.game__kicker')?.textContent.replace(/\s+/g, ' ').trim(),
      label: sl.querySelector('.game__count')?.textContent.trim(),
      text: vis(sl),
      replayLike: sl.querySelectorAll('button').length,
      filter: getComputedStyle(svg).filter,
    };
  });
  check('answer glyphs all opaque in place', a1.targets > 0 && a1.tOp.every((o) => o > 0.99) && a1.sOp === 0, JSON.stringify({ n: a1.targets, tOp: a1.tOp, sOp: a1.sOp }));
  check('answer centered in phrase area (~800,450), NOT lower', Math.abs(a1.center[0] - 800) < 22 && Math.abs(a1.center[1] - 450) < 22, JSON.stringify(a1.center));
  check('answer stays within safe box', a1.box[0] > 40 && a1.box[2] < 1560 && a1.box[1] > 60 && a1.box[3] < 860, JSON.stringify(a1.box));
  check('answer watermark = الجواب', a1.wm === 'الجواب' && a1.wmCls.includes('game__watermark--answer'), a1.wm);
  check('answer head keeps question label + word count (count on the left)', a1.head === 'السؤال ١' && a1.label === 'كلمة واحدة', a1.head + ' | ' + a1.label);
  check('answer slide has no buttons/text beyond head', a1.replayLike === 0 && a1.text === 'الجواب السؤال ١ كلمة واحدة', a1.text);
  check('answer svg has no glow/halo filter', a1.filter === 'none', a1.filter);
  const sndAfter = await page.evaluate(() => ({ ac: window.__ac, osc: window.__osc, buf: window.__buf, st: window.__acState() }));
  check('audio graph created lazily + whispers + chime oscillators', sndAfter.ac >= 1 && sndAfter.osc > sndBefore.osc + 6 && sndAfter.buf > sndBefore.buf, JSON.stringify({ sndBefore, sndAfter }));
  check('audio context running', sndAfter.st === 'running', sndAfter.st);

  console.log('— word-count labels (كلمتان / السؤال ١٠)');
  await page.evaluate(() => window.__NAHT__.goTo(20));
  await sleep(250);
  const q10 = await page.evaluate(() => ({ kicker: document.querySelector('.game__kicker')?.textContent.replace(/\s+/g, ' ').trim(), label: document.querySelector('.game__count')?.textContent.trim() }));
  check('q10 head = السؤال ١٠', q10.kicker === 'السؤال ١٠', q10.kicker);
  check('q10 word count = كلمتان', q10.label === 'كلمتان', q10.label);
  await page.evaluate(() => window.__NAHT__.goTo(21));
  await page.waitForFunction(() => document.querySelector('.slide--answer .answer-svg.is-celebrating'), null, { timeout: 15000 });
  await sleep(1000);
  const a10 = await page.evaluate(() => {
    const sl = document.querySelector('.slide--answer');
    const svg = sl.querySelector('.answer-svg');
    const m = svg.getScreenCTM().inverse();
    const tgs = Array.from(sl.querySelectorAll('.ans-target'));
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    tgs.forEach((g) => { const r = g.getBoundingClientRect(); const p1 = new DOMPoint(r.left, r.top).matrixTransform(m); const p2 = new DOMPoint(r.right, r.bottom).matrixTransform(m); x1 = Math.min(x1, p1.x); y1 = Math.min(y1, p1.y); x2 = Math.max(x2, p2.x); y2 = Math.max(y2, p2.y); });
    return { n: tgs.length, op: tgs.every((e) => +getComputedStyle(e).opacity > 0.99), center: [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)], box: [Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)] };
  });
  check('answer 10 (two words) centered + opaque', a10.n > 4 && a10.op && Math.abs(a10.center[0] - 800) < 24 && Math.abs(a10.center[1] - 450) < 24, JSON.stringify(a10));
  check('answer 10 within safe box', a10.box[0] > 40 && a10.box[2] < 1560 && a10.box[1] > 60 && a10.box[3] < 860, JSON.stringify(a10.box));

  console.log('— nav buttons (click)');
  await page.evaluate(() => window.__NAHT__.goTo(0));
  await sleep(300);
  await page.click('#nextBtn');
  await sleep(800);
  s = await state();
  check('next button → explain', s.cur === 1 && s.slides === 1);
  await page.click('#prevBtn');
  await sleep(800);
  s = await state();
  check('prev button → title', s.cur === 0 && s.type === 'title');
  await page.click('#prevBtn', { force: true }).catch(() => {});
  await sleep(200);
  check('disabled prev click stays on title', (await state()).cur === 0);

  console.log('— rapid navigation interruption');
  await page.evaluate(() => document.querySelector('#prevBtn').blur());
  await page.evaluate(() => window.__NAHT__.goTo(60));
  await sleep(300);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('ArrowLeft'); await sleep(70); }
  await sleep(900);
  s = await state();
  check('rapid ArrowLeft ×4 from 60 → 64', s.cur === 64, `cur=${s.cur}`);
  check('single slide after interruption', s.slides === 1, `slides=${s.slides}`);
  const activeOk = await page.evaluate(() => {
    const el = document.querySelector('#deck > .slide');
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { qi: el.dataset.qi, left: Math.round(r.left), opacity: cs.opacity };
  });
  check('active slide is answer of q32 (qi=31), in place', activeOk.qi === '31' && activeOk.left === 0 && activeOk.opacity === '1', JSON.stringify(activeOk));

  console.log('— touch swipe');
  await page.evaluate(() => window.__NAHT__.goTo(2));
  await sleep(600);
  const swipe = async (x0, x1, y = 380, onSelector = '#deck') => {
    await page.evaluate(({ x0, x1, y, onSelector }) => {
      const el = document.querySelector(onSelector);
      const fire = (type, x) => el.dispatchEvent(new PointerEvent(type, { pointerId: 11, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 }));
      fire('pointerdown', x0);
      const steps = 6;
      for (let i = 1; i <= steps; i++) fire('pointermove', x0 + ((x1 - x0) * i) / steps);
      fire('pointerup', x1);
    }, { x0, x1, y, onSelector });
  };
  await swipe(340, 90);
  await sleep(150);
  await sleep(800);
  s = await state();
  check('swipe left → next slide (answer 1)', s.cur === 3 && s.type === 'answer', `cur=${s.cur}`);
  await swipe(70, 330);
  await sleep(850);
  s = await state();
  check('swipe right → previous slide (q1)', s.cur === 2 && s.type === 'question');

  // short slow swipe should snap back
  await page.evaluate(() => {
    const el = document.querySelector('#deck');
    el.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 13, pointerType: 'touch', isPrimary: true, clientX: 250, clientY: 380, bubbles: true, cancelable: true }));
  });
  await sleep(320);
  await page.evaluate(() => {
    const el = document.querySelector('#deck');
    const fire = (type, x) => el.dispatchEvent(new PointerEvent(type, { pointerId: 13, pointerType: 'touch', isPrimary: true, clientX: x, clientY: 380, bubbles: true, cancelable: true }));
    fire('pointermove', 244); fire('pointermove', 232); fire('pointermove', 220); fire('pointerup', 220);
  });
  await sleep(500);
  check('short slow swipe snaps back (stays q1)', (await state()).cur === 2);

  // vertical drag should not navigate
  await page.evaluate(() => {
    const el = document.querySelector('#deck');
    const fire = (type, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: 12, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true }));
    fire('pointerdown', 200, 300); fire('pointermove', 204, 360); fire('pointermove', 210, 420); fire('pointerup', 210, 420);
  });
  await sleep(500);
  check('vertical drag does not navigate', (await state()).cur === 2);

  // nav buttons live outside #deck (so dragging over them never starts a deck swipe)
  check('nav buttons are outside #deck', await page.evaluate(() => !document.querySelector('#nextBtn').closest('#deck') && !document.querySelector('#prevBtn').closest('#deck')));

  console.log('— thanks: audio + words revealed one by one + logo + avatar');
  await page.evaluate(() => window.__NAHT__.goTo(2));
  await sleep(300);
  await page.keyboard.press('End'); // user gesture → thanks
  await page.evaluate(() => {
    window.__cueLog = [];
    const seen = {};
    const tick = () => {
      const audioEl = document.querySelector('.slide--thanks audio');
      const t = audioEl ? audioEl.currentTime : 0;
      const tws = Array.from(document.querySelectorAll('.slide--thanks .tw'));
      tws.forEach((el, i) => {
        const on = el.classList.contains('is-on');
        const active = el.classList.contains('is-active');
        const key = on ? (active ? 'active' : 'on') : 'off';
        if (seen[i] !== key) { seen[i] = key; window.__cueLog.push({ i, state: key, t: +t.toFixed(2), text: (el.textContent || '').trim() || (el.classList.contains('tline__avatar') ? '[avatar]' : '[logo]') }); }
      });
      if (!window.__stopCue) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  s = await state();
  check('End → thanks (72)', s.cur === 72 && s.type === 'thanks');
  check('thanks: next disabled, prev enabled', s.nextDisabled && !s.prevDisabled);
  check('thanks: nav only, no action buttons', s.buttons === 2);
  await page.waitForFunction(() => { const a = document.querySelector('.slide--thanks audio'); return a && isFinite(a.duration) && a.duration > 0; }, null, { timeout: 5000 });
  const th = await page.evaluate(() => {
    const vis = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.sr-only').forEach((n) => n.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    const sl = document.querySelector('.slide--thanks');
    const a = sl.querySelector('audio');
    const logo = sl.querySelector('.tline__logo');
    const av = sl.querySelector('.tline__avatar img');
    const tws = Array.from(sl.querySelectorAll('.tw'));
    const lines = Array.from(sl.querySelectorAll('.tline'));
    const logoTw = sl.querySelector('.tw--logo');
    return {
      title: sl.querySelector('.thanks__title')?.textContent.trim(),
      titles: sl.querySelectorAll('.thanks__title').length,
      narrText: sl.querySelector('.thanks__narration').textContent.replace(/\s+/g, ' ').trim(),
      tokens: tws.map((el) => ({
        text: (el.textContent || '').trim(),
        kind: el.classList.contains('tline__avatar') ? 'avatar' : el.classList.contains('tw--logo') ? 'logo' : 'word',
        t: parseFloat(el.dataset.t), quiet: el.hasAttribute('data-quiet'),
        line: lines.indexOf(el.closest('.tline')),
      })),
      lines: lines.map((l) => l.textContent.replace(/\s+/g, ' ').trim()),
      logoOk: !!logo && logo.complete && logo.naturalWidth > 0 && logo.getAttribute('src').startsWith('data:image/webp'),
      logoAlt: logo ? logo.getAttribute('alt') : '',
      logoInsideLine0: !!logo && !!logo.closest('.tline') && logo.closest('.tline') === lines[0],
      logoIsToken: !!logoTw && logoTw.classList.contains('tw') && logoTw.querySelector('img') === logo,
      avatarOk: !!av && av.complete && av.naturalWidth > 0,
      avatarInSign: sl.querySelector('.tline__avatar')?.parentElement === lines[3],
      avatarOpacity: +getComputedStyle(sl.querySelector('.tline__avatar')).opacity,
      onAtStart: tws.filter((el) => el.classList.contains('is-on')).length,
      audioSrc: a && (a.getAttribute('src') || '').startsWith('data:audio/mpeg;base64,') ? 'data:audio/mpeg;base64,' : '', dur: a ? a.duration : 0,
      text: vis(sl),
    };
  });
  const EXPECT = [
    ['word', 'للمبدع', 0.25], ['logo', '', 0.81], ['word', 'على', 1.05], ['word', 'استضافة', 1.43], ['word', 'هذه', 2.08], ['word', 'الفعالية،', 2.51],
    ['word', 'وكل', 3.33], ['word', 'من', 3.49], ['word', 'ساهم', 3.55], ['word', 'وشارك', 4.05], ['word', 'فيها..', 4.91],
    ['word', 'حظا', 5.77], ['word', 'موفقا', 6.03], ['word', 'جميعا!', 6.54],
    ['word', 'صديقكم', 7.69], ['word', 'ربيع', 8.54], ['avatar', '', 8.88],
  ];
  check('thanks: one big «شكرًا» title only, narration has no second «شكرا»',
    th.title === 'شكرًا' && th.titles === 1 && !th.narrText.includes('شكرا') && !th.text.includes('ختام') && !th.text.includes('دُمتم') && !th.text.includes('ابدأ من جديد'), th.text);
  check('thanks: 17 tokens in verbatim order (logo replaces وسام, no leading شكرا, avatar last)',
    JSON.stringify(th.tokens.map((k) => [k.kind, k.text])) === JSON.stringify(EXPECT.map((k) => [k[0], k[1]]))
    && th.tokens.every((k, i) => Math.abs(k.t - EXPECT[i][2]) < 1e-6 && (k.kind === 'avatar') === k.quiet),
    JSON.stringify(th.tokens.map((k) => [k.kind, k.text, k.t])));
  check('thanks: tokens grouped into lines (6 / 5 / 3 / 3)',
    JSON.stringify(th.tokens.map((k) => k.line)) === JSON.stringify([0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3]), JSON.stringify(th.tokens.map((k) => k.line)));
  check('logo image inline token in first line (loaded webp, alt وسام)', th.logoInsideLine0 && th.logoIsToken && th.logoOk && th.logoAlt === 'وسام');
  check('Rabie avatar image loaded, inside signature line', th.avatarOk && th.avatarInSign);
  check('all words hidden before playback; avatar hidden', th.onAtStart === 0 && +th.avatarOpacity < 0.05, `${th.onAtStart} | ${th.avatarOpacity}`);
  check('audio element embedded (mp3 data URI, ~9.17s)', th.audioSrc === 'data:audio/mpeg;base64,' && Math.abs(th.dur - 9.17) < 0.1, `${th.audioSrc} dur=${th.dur}`);
  await page.waitForFunction(() => { const a = window.__NAHT__.audio(); return a && !a.paused && a.currentTime > 0.3; }, null, { timeout: 5000 });
  const playState = await page.evaluate(() => {
    const c = window.__NAHT__.controller();
    const tws = Array.from(document.querySelectorAll('.slide--thanks .tw'));
    return {
      usingAudio: c.usingAudio, paused: c.audio.paused, t: +c.audio.currentTime.toFixed(2),
      on: tws.map((el, i) => (el.classList.contains('is-on') ? i : -1)).filter((i) => i >= 0),
      active: tws.map((el, i) => (el.classList.contains('is-active') ? i : -1)).filter((i) => i >= 0),
      op: tws.map((el) => +(+getComputedStyle(el).opacity).toFixed(2)),
    };
  });
  check('audio actually playing (usingAudio timeline)', playState.usingAudio && !playState.paused && playState.t > 0.3, JSON.stringify(playState));
  check('at the start only the first word «للمبدع» is revealed and lit', JSON.stringify(playState.on) === '[0]' && JSON.stringify(playState.active) === '[0]', JSON.stringify(playState));

  await page.waitForFunction(() => { const a = window.__NAHT__.audio(); return a && a.ended; }, null, { timeout: 15000 });
  await sleep(1200); // ننتظر اكتمال انتقالات الظهور بعد آخر كلمة
  const log = await page.evaluate(() => {
    window.__stopCue = true;
    const c = window.__NAHT__.controller();
    const tws = Array.from(document.querySelectorAll('.slide--thanks .tw'));
    const narr = document.querySelector('.slide--thanks .thanks__narration');
    const av = document.querySelector('.slide--thanks .tline__avatar');
    return {
      log: window.__cueLog, t: +c.audio.currentTime.toFixed(2), paused: c.audio.paused, ended: c.audio.ended,
      on: tws.map((el) => el.classList.contains('is-on')),
      active: tws.map((el) => el.classList.contains('is-active')),
      op: tws.map((el) => +(+getComputedStyle(el).opacity).toFixed(2)),
      done: narr.classList.contains('is-done'),
      avatarOp: +(+getComputedStyle(av).opacity).toFixed(2),
    };
  });
  check('audio reached the end', log.ended && log.t > 9.0, `t=${log.t}`);
  check('end: all 17 tokens revealed, narration marked done', log.on.length === 17 && log.on.every(Boolean) && log.done, JSON.stringify({ on: log.on, done: log.done }));
  check('end: everything at full brightness, only «ربيع» stays lit', log.op.every((o) => o > 0.98) && log.active.filter(Boolean).length === 1 && log.active[15] === true && log.avatarOp > 0.98, JSON.stringify({ op: log.op, active: log.active, avatarOp: log.avatarOp }));

  const onAt = th.tokens.map((k, i) => { const e = log.log.find((x) => x.i === i && x.state !== 'off'); return e ? e.t : null; });
  console.log('    word cue log:', JSON.stringify(log.log.filter((e) => e.state !== 'off')));
  check('every token has an onset time, strictly in reading order (one at a time)',
    onAt.every((t) => t != null) && onAt.every((t, i) => i === 0 || t > onAt[i - 1]), JSON.stringify(onAt));
  const offs = onAt.map((t, i) => (t == null ? 99 : Math.abs(t - EXPECT[i][2])));
  check('each word is timed to its spoken onset (±0.35s)', offs.every((d) => d <= 0.35), JSON.stringify(onAt.map((t, i) => (t == null ? null : +(t - EXPECT[i][2]).toFixed(2)))));
  check('line 1 reveals word by word, not as a line (spans > 2s)', onAt[0] != null && onAt[5] != null && onAt[5] - onAt[0] > 2.0 && onAt[6] - onAt[5] > 0.5, JSON.stringify([onAt[0], onAt[5], onAt[6]]));
  check('every token is lit when it arrives, then hands the light to the next', th.tokens.every((k, i) => {
    if (k.kind === 'avatar') return log.log.filter((e) => e.i === i && e.state === 'active').length === 0;
    const act = log.log.filter((e) => e.i === i && e.state === 'active');
    return act.length === 1 && (!th.tokens[i + 1] || th.tokens[i + 1].kind === 'avatar' || act[0].t <= onAt[i + 1]);
  }), JSON.stringify(log.log.filter((e) => e.state === 'active').map((e) => [e.i, e.t])));

  // حالات منتصف الكلام: نُثبّت المؤقّت عند لحظة معيّنة على المسار الصوتي نفسه
  const midAt = async (T) => {
    await page.evaluate((T) => { const c = window.__NAHT__.controller(); c.audio.pause(); try { c.audio.currentTime = T; } catch (e) { /* تجاهل */ } }, T);
    await sleep(800);
    return page.evaluate(() => {
      const c = window.__NAHT__.controller();
      const tws = Array.from(document.querySelectorAll('.slide--thanks .tw'));
      return {
        t: +c.audio.currentTime.toFixed(2),
        on: tws.map((el, i) => (el.classList.contains('is-on') ? i : -1)).filter((i) => i >= 0),
        active: tws.map((el, i) => (el.classList.contains('is-active') ? i : -1)).filter((i) => i >= 0),
        op: tws.map((el) => +(+getComputedStyle(el).opacity).toFixed(2)),
        done: document.querySelector('.slide--thanks .thanks__narration').classList.contains('is-done'),
      };
    });
  };
  const m06 = await midAt(0.6);
  check('at 0.6s: only «للمبدع» seen and bright, next word still hidden', JSON.stringify(m06.on) === '[0]' && JSON.stringify(m06.active) === '[0]' && m06.op[0] > 0.98 && m06.op[1] < 0.02 && m06.op[2] < 0.02, JSON.stringify(m06));
  const m12 = await midAt(1.2);
  check('at 1.2s: «للمبدع [logo] على» seen; earlier two dimmed, «على» bright; rest of line hidden', JSON.stringify(m12.on) === '[0,1,2]' && JSON.stringify(m12.active) === '[2]' && Math.abs(m12.op[0] - 0.66) < 0.04 && Math.abs(m12.op[1] - 0.66) < 0.04 && m12.op[2] > 0.98 && m12.op[3] < 0.02, JSON.stringify(m12));
  const m31 = await midAt(3.1);
  check('at 3.1s: line 2 complete (6 tokens on), «الفعالية،» bright, line 3 not started yet', JSON.stringify(m31.on) === '[0,1,2,3,4,5]' && JSON.stringify(m31.active) === '[5]' && Math.abs(m31.op[0] - 0.66) < 0.04 && Math.abs(m31.op[4] - 0.66) < 0.04 && m31.op[5] > 0.98 && m31.op[6] < 0.02 && m31.done === false, JSON.stringify(m31));
  const m87 = await midAt(8.7);
  check('at 8.7s: «صديقكم ربيع» on, «ربيع» bright, avatar still hidden', JSON.stringify(m87.on) === JSON.stringify([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]) && JSON.stringify(m87.active) === '[15]' && m87.op[15] > 0.98 && Math.abs(m87.op[14] - 0.66) < 0.04 && m87.op[16] < 0.05 && m87.done === false, JSON.stringify(m87));
  const m91 = await midAt(9.1);
  check('at 9.1s: avatar token switched on last, narration complete, all bright', JSON.stringify(m91.on) === JSON.stringify([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]) && JSON.stringify(m91.active) === '[15]' && m91.done === true && m91.op.slice(0, 16).every((o) => o > 0.98), JSON.stringify(m91));

  console.log('— leaving thanks stops audio; re-entry restarts');
  await page.evaluate(() => { window.__audioRef = window.__NAHT__.audio(); });
  await page.keyboard.press('ArrowRight');
  await sleep(900);
  const left = await page.evaluate(() => ({ cur: window.__NAHT__.current(), paused: window.__audioRef.paused, inDom: !!document.querySelector('.slide--thanks audio') }));
  check('leaving thanks pauses the narration', left.cur === 71 && left.paused && !left.inDom, JSON.stringify(left));
  await page.keyboard.press('ArrowLeft');
  await sleep(700);
  const again = await page.evaluate(() => {
    const c = window.__NAHT__.controller();
    if (!c || !c.audio) return null;
    const tws = Array.from(document.querySelectorAll('.slide--thanks .tw'));
    return {
      cur: window.__NAHT__.current(), t: +c.audio.currentTime.toFixed(2), paused: c.audio.paused, newEl: c.audio !== window.__audioRef, pausedOld: window.__audioRef.paused,
      on: tws.map((el, i) => (el.classList.contains('is-on') ? i : -1)).filter((i) => i >= 0), n: tws.length,
      active: tws.map((el, i) => (el.classList.contains('is-active') ? i : -1)).filter((i) => i >= 0),
    };
  });
  check('re-entering thanks restarts narration from 0', again && again.cur === 72 && again.newEl && !again.paused && again.t < 1.6 && again.pausedOld, JSON.stringify(again));
  check('re-entering thanks clears the revealed words and starts over from the first', again && again.n === 17 && again.on.every((i) => i <= 3) && !again.on.includes(16) && again.active.length <= 1 && (again.active.length === 0 || again.active[0] === Math.max(...again.on)), JSON.stringify(again));
  await page.keyboard.press('Home');
  await sleep(900);
  s = await state();
  check('Home → title', s.cur === 0 && s.type === 'title');

  console.log('— console errors:', errors.length ? errors : 'none');
  check('no console/page errors', errors.length === 0, errors.join(' | '));

  /* ---------- reduced motion ---------- */
  console.log('— reduced motion context');
  const ctx2 = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  const p2 = await ctx2.newPage();
  const err2 = [];
  p2.on('pageerror', (e) => err2.push(e.message));
  p2.on('console', (m) => { if (m.type() === 'error') err2.push(m.text()); });
  await p2.goto(URL);
  await sleep(300);
  await p2.evaluate(() => window.__NAHT__.goTo(2));
  await sleep(200);
  const r1 = await p2.evaluate(() => ({ static: document.querySelector('.q-phrase').classList.contains('is-static'), anims: document.querySelector('.q-phrase').getAnimations({ subtree: true }).length, op: +getComputedStyle(document.querySelector('.q-glyph')).opacity }));
  check('reduced: question shows static final', r1.static && r1.anims === 0 && r1.op === 1, JSON.stringify(r1));
  await p2.evaluate(() => window.__NAHT__.goTo(3));
  await sleep(200);
  const r2 = await p2.evaluate(() => {
    const svg = document.querySelector('.answer-svg');
    const tg = document.querySelector('.ans-target');
    const src = document.querySelector('.ans-src .glyph');
    return { cls: svg.className.baseVal, tOp: +getComputedStyle(tg).opacity, sOp: +getComputedStyle(src).opacity, anims: svg.getAnimations({ subtree: true }).length };
  });
  check('reduced: answer final immediately, no animations', r2.cls.includes('is-static') && r2.tOp === 1 && r2.sOp === 0 && r2.anims === 0, JSON.stringify(r2));
  await p2.evaluate(() => window.__NAHT__.goTo(1));
  await sleep(250);
  const r3 = await p2.evaluate(() => ({ cls: document.querySelector('.demo-card .answer-svg').className.baseVal, anims: document.querySelector('.demo-card .answer-svg').getAnimations({ subtree: true }).length, sheen: getComputedStyle(document.querySelector('.demo-card'), '::after').display, slides: document.querySelectorAll('#deck > .slide').length }));
  check('reduced: demo static final, sheen off', r3.cls.includes('is-static') && r3.anims === 0 && r3.sheen === 'none' && r3.slides === 1, JSON.stringify(r3));
  await p2.evaluate(() => window.__NAHT__.goTo(72));
  await sleep(300);
  const r4 = await p2.evaluate(() => {
    const tws = Array.from(document.querySelectorAll('.slide--thanks .tw'));
    return {
      n: tws.length, ops: tws.map((t) => +getComputedStyle(t).opacity), filters: tws.map((t) => getComputedStyle(t).filter),
      titleOp: +getComputedStyle(document.querySelector('.thanks__title')).opacity, av: +getComputedStyle(document.querySelector('.tline__avatar')).opacity,
    };
  });
  check('reduced: all thanks words + logo + avatar visible immediately (no blur/wait)', r4.n === 17 && r4.ops.every((o) => o === 1) && r4.filters.every((f) => f === 'none') && r4.titleOp === 1 && r4.av === 1, JSON.stringify(r4));
  check('reduced: no errors', err2.length === 0, err2.join(' | '));
  await ctx2.close();

  /* ---------- تشغيل الصوت محظور: النصّ يمشي على المؤقّت البديل ثم يُعاد المحاولة عند أول لمسة ---------- */
  console.log('— autoplay-blocked fallback context');
  const ctx3 = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const p3 = await ctx3.newPage();
  const err3 = [];
  p3.on('pageerror', (e) => err3.push(e.message));
  p3.on('console', (m) => { if (m.type() === 'error') err3.push(m.text()); });
  await p3.addInitScript(() => {
    window.__playCalls = 0;
    HTMLMediaElement.prototype.play = function () { window.__playCalls++; return Promise.reject(new DOMException('blocked', 'NotAllowedError')); };
  });
  await p3.goto(URL);
  await sleep(300);
  await p3.evaluate(() => window.__NAHT__.goTo(72));
  await p3.waitForFunction(() => { const t = document.querySelectorAll('.slide--thanks .tw'); return t.length === 17 && t[2].classList.contains('is-on'); }, null, { timeout: 4000 });
  const fb = await p3.evaluate(() => {
    const c = window.__NAHT__.controller();
    const tws = Array.from(document.querySelectorAll('.slide--thanks .tw'));
    return {
      usingAudio: c.usingAudio, paused: c.audio.paused, playCalls: window.__playCalls,
      on: tws.map((el, i) => (el.classList.contains('is-on') ? i : -1)).filter((i) => i >= 0),
      active: tws.map((el, i) => (el.classList.contains('is-active') ? i : -1)).filter((i) => i >= 0),
      op3: +(+getComputedStyle(tws[3]).opacity).toFixed(2),
    };
  });
  check('blocked autoplay: falls back to the timed word reveal (no audio clock)', !fb.usingAudio && fb.paused && fb.playCalls >= 1, JSON.stringify(fb));
  check('blocked autoplay: when «على» arrives, only «للمبدع [logo] على» are on and «على» is lit; next word still hidden', JSON.stringify(fb.on) === '[0,1,2]' && JSON.stringify(fb.active) === '[2]' && fb.op3 < 0.05, JSON.stringify(fb));
  const callsBefore = await p3.evaluate(() => window.__playCalls);
  await p3.keyboard.press('Tab'); // أي ضغطة/لمسة تعيد محاولة التشغيل ولا تتنقّل
  await sleep(150);
  const callsAfter = await p3.evaluate(() => window.__playCalls);
  check('blocked autoplay: first gesture retries audio.play() without navigating', callsAfter > callsBefore && (await p3.evaluate(() => window.__NAHT__.current())) === 72, `${callsBefore} → ${callsAfter}`);
  check('blocked autoplay: no errors', err3.length === 0, err3.join(' | '));
  await ctx3.close();

  console.log(`\nRESULT pass=${pass} fail=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

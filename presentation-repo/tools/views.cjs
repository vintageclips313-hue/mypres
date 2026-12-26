/* تدقيق التجاوب: قياسات فقط (بلا ملفات لقطات) لعدة مقاسات
   يتأكّد من: عدم وجود تمرير أو خروج عن الشاشة، عدم تداخل المحتوى مع أسهم التنقّل،
   وبقاء العبارة والجواب داخل الشاشة في كل المقاسات. */
const { chromium } = require('C:/Users/SSSD/Documents/Codex/2026-12-16/new-chat/node_modules/playwright-core');

const EXE = 'C:/Users/SSSD/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe';
const URL = 'file:///C:/Users/SSSD/.config/opencode/naht-al-huroof/index.html';

const VIEWS = [
  { name: 'laptop', w: 1366, h: 768 },
  { name: 'ipadL', w: 1024, h: 768 },
  { name: 'ipadP', w: 768, h: 1024 },
  { name: 'phone', w: 390, h: 844 },
  { name: 'phoneS', w: 360, h: 740 },
  { name: 'fhd', w: 1920, h: 1080 },
  { name: 'short', w: 1280, h: 600 },
];

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) pass++;
  else { fail++; console.log('  FAIL', name, extra); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const inside = (r, w, h, pad = 0) => r[0] >= pad && r[1] >= pad && r[2] <= w - pad && r[3] <= h - pad;

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });

  // نختار أصعب سؤال (أطول عبارة) وأصعب جواب (أطول جواب) من البيانات
  const probeCtx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  const probe = await probeCtx.newPage();
  await probe.goto(URL);
  await sleep(300);
  const picks = await probe.evaluate(() => {
    const es = window.__SHAPED__.entries;
    let q = es[0], a = es[0];
    es.forEach((e) => {
      if (e.question.length > q.question.length) q = e;
      if (e.answer.length > a.answer.length) a = e;
    });
    return { qIdx: 2 + (q.id - 1) * 2, aIdx: 2 + (a.id - 1) * 2 + 1, qId: q.id, aId: a.id, qText: q.question, aText: a.answer };
  });
  await probeCtx.close();
  console.log('stress picks:', JSON.stringify(picks));

  for (const v of VIEWS) {
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(URL);
    await sleep(700);

    // helpers inside the page
    await page.evaluate(() => {
      window.__m = {
        R(el) { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; },
        inside(r, pad = 0) { return r[0] >= pad && r[1] >= pad && r[2] <= window.innerWidth - pad && r[3] <= window.innerHeight - pad; },
        overlap(a, b) { return !(a[2] <= b[0] || a[0] >= b[2] || a[3] <= b[1] || a[1] >= b[3]); },
        navs() {
          return ['#prevBtn', '#nextBtn'].map((s) => { const el = document.querySelector(s); return (!el.disabled && +getComputedStyle(el).opacity > 0.02) ? window.__m.R(el) : null; }).filter(Boolean);
        },
        ink(sel, glyphSel) {
          const sl = document.querySelector(sel);
          if (!sl) return null;
          const els = Array.from(sl.querySelectorAll(glyphSel)).filter((g) => +getComputedStyle(g).opacity > 0.02);
          if (!els.length) return null;
          let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
          els.forEach((g) => { const r = g.getBoundingClientRect(); x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top); x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom); });
          const out = [Math.round(x1), Math.round(y1), Math.round(x2), Math.round(y2)];
          return { box: out, n: els.length, center: [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)] };
        },
      };
    });

    const tag = `[${v.name} ${v.w}×${v.h}]`;

    /* ---------- الغلاف ---------- */
    const t = await page.evaluate(() => {
      const m = window.__m, sl = document.querySelector('.slide--title');
      const lines = Array.from(sl.querySelectorAll('.hero__line')).map(m.R);
      const sub = m.R(sl.querySelector('.hero__sub'));
      const arch = m.R(sl.querySelector('.arch'));
      const textBox = m.R(sl.querySelector('.hero__text'));
      const imgs = Array.from(sl.querySelectorAll('img'));
      return {
        lines, sub, arch, textBox,
        stacked: Math.abs(arch[0] >= textBox[2] - 4 || textBox[0] >= arch[2] - 4) ? true : (arch[1] >= textBox[3] - 2 || textBox[1] >= arch[3] - 2),
        overlapTextArch: m.overlap(textBox, arch),
        imgsOk: imgs.length === 1 && imgs.every((i) => i.complete && i.naturalWidth > 0),
        sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
        navs: m.navs(), nextBox: m.R(document.querySelector('#nextBtn')),
        nextClear: !m.navs().some((r) => m.overlap(r, m.R(sl.querySelector('.arch'))) || m.overlap(r, textBox)),
      };
    });
    check(`${tag} title: no overflow`, t.sw <= v.w && t.sh <= v.h, `${t.sw}x${t.sh}`);
    check(`${tag} title: text + arch inside viewport`, inside(t.textBox, v.w, v.h) && inside(t.arch, v.w, v.h) && t.sub[2] <= v.w && t.sub[0] >= 0, JSON.stringify({ text: t.textBox, arch: t.arch, sub: t.sub }));
    check(`${tag} title: text and arch do not overlap`, !t.overlapTextArch, JSON.stringify({ text: t.textBox, arch: t.arch }));
    check(`${tag} title: painting loaded`, t.imgsOk);
    check(`${tag} title: nav arrow clear of content`, t.nextClear, JSON.stringify({ navs: t.navs, arch: t.arch }));
    console.log(tag, 'title', JSON.stringify({ text: t.textBox, arch: t.arch, sub: t.sub, next: t.nextBox }));

    /* ---------- الشرح ---------- */
    await page.evaluate(() => window.__NAHT__.goTo(1));
    await sleep(600);
    const x = await page.evaluate(() => {
      const m = window.__m, sl = document.querySelector('.slide--explain');
      const lead = m.R(sl.querySelector('.explain__lead'));
      const card = m.R(sl.querySelector('.demo-card'));
      return { lead, card, overlap: m.overlap(lead, card), cardRatio: +( (card[2] - card[0]) / (card[3] - card[1]) ).toFixed(3) };
    });
    check(`${tag} explain: lead + card inside viewport`, inside(x.lead, v.w, v.h) && inside(x.card, v.w, v.h), JSON.stringify(x));
    check(`${tag} explain: lead and card do not overlap`, !x.overlap, JSON.stringify(x));
    check(`${tag} explain: card keeps 16:9`, Math.abs(x.cardRatio - 16 / 9) < 0.05, String(x.cardRatio));
    console.log(tag, 'explain', JSON.stringify(x));

    /* ---------- السؤال الأصعب ---------- */
    await page.evaluate((idx) => window.__NAHT__.goTo(idx), picks.qIdx);
    await sleep(1500);
    const q = await page.evaluate(() => {
      const m = window.__m, sl = document.querySelector('.slide--question');
      const ink = m.ink('.slide--question', '.q-glyph');
      const head = m.R(sl.querySelector('.game__head'));
      const countEl = sl.querySelector('.game__count');
      const kickerEl = sl.querySelector('.game__kicker');
      const count = m.R(countEl), kicker = m.R(kickerEl);
      const fsCount = parseFloat(getComputedStyle(countEl).fontSize);
      const fsKicker = parseFloat(getComputedStyle(kickerEl).fontSize);
      const navs = m.navs();
      return {
        ink, head, navs, count, kicker, fsCount, fsKicker,
        clearsNav: !navs.some((r) => m.overlap(r, ink.box)),
        clearsHead: !m.overlap(head, ink.box),
        inside: m.inside(ink.box, 0),
        countText: countEl.textContent.trim(),
        countInside: m.inside(count, 0) && m.inside(kicker, 0),
        countClear: !m.overlap(count, kicker) && !m.overlap(count, ink.box) && !m.overlap(kicker, ink.box),
        countLeft: count[2] < kicker[0] && (count[0] + count[2]) / 2 < window.innerWidth / 2 && (kicker[0] + kicker[2]) / 2 > window.innerWidth / 2,
        countBig: fsCount >= fsKicker && fsCount >= 24,
        sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      };
    });
    check(`${tag} q: glyphs inside viewport`, q.inside, JSON.stringify(q.ink));
    check(`${tag} q: clear of head and nav arrows`, q.clearsNav && q.clearsHead, JSON.stringify({ head: q.head, ink: q.ink.box, navs: q.navs }));
    check(`${tag} q: count label big on the left, same row, no overlap`, q.countLeft && q.countBig && q.countClear && q.countInside, JSON.stringify({ count: q.count, kicker: q.kicker, text: q.countText, fs: [q.fsCount, q.fsKicker], left: q.countLeft, big: q.countBig, clear: q.countClear, inside: q.countInside }));
    check(`${tag} q: no overflow`, q.sw <= v.w && q.sh <= v.h, `${q.sw}x${q.sh}`);
    console.log(tag, 'q', JSON.stringify({ ink: q.ink.box, center: q.ink.center, head: q.head, count: q.count, kicker: q.kicker, countText: q.countText }));

    /* ---------- الجواب الأصعب ---------- */
    await page.evaluate((idx) => window.__NAHT__.goTo(idx), picks.aIdx);
    await page.waitForFunction(() => document.querySelector('.slide--answer .answer-svg.is-celebrating'), null, { timeout: 15000 });
    await sleep(1000);
    const a = await page.evaluate(() => {
      const m = window.__m, sl = document.querySelector('.slide--answer');
      const ink = m.ink('.slide--answer', '.ans-target');
      const head = m.R(sl.querySelector('.game__head'));
      const navs = m.navs();
      const srcLeft = Array.from(sl.querySelectorAll('.ans-src .glyph')).filter((g) => +getComputedStyle(g).opacity > 0.02).length;
      return {
        ink, head, navs, srcLeft,
        clearsNav: !navs.some((r) => m.overlap(r, ink.box)),
        clearsHead: !m.overlap(head, ink.box),
        inside: m.inside(ink.box, 0),
      };
    });
    check(`${tag} a: glyphs inside viewport`, a.inside, JSON.stringify(a.ink));
    check(`${tag} a: complete (src gone)`, a.srcLeft === 0);
    check(`${tag} a: clear of head and nav arrows`, a.clearsNav && a.clearsHead, JSON.stringify({ head: a.head, ink: a.ink.box, navs: a.navs }));
    console.log(tag, 'a', JSON.stringify({ ink: a.ink.box, center: a.ink.center }));

    /* ---------- الختام ---------- */
    await page.evaluate(() => window.__NAHT__.goTo(72));
    await page.waitForFunction(() => {
      const n = document.querySelector('.slide--thanks .thanks__narration');
      return !!n && n.classList.contains('is-done');
    }, null, { timeout: 15000 });
    await sleep(1000); // ننتظر اكتمال انتقالات الشفافية بعد اكتمال الكلام
    const th = await page.evaluate(() => {
      const m = window.__m, sl = document.querySelector('.slide--thanks');
      const title = m.R(sl.querySelector('.thanks__title'));
      const narr = m.R(sl.querySelector('.thanks__narration'));
      const lines = Array.from(sl.querySelectorAll('.tline')).map(m.R);
      const av = m.R(sl.querySelector('.tline__avatar'));
      const who = m.R(sl.querySelector('.tline__who'));
      const logo = m.R(sl.querySelector('.tline__logo'));
      const navs = m.navs();
      const tws = Array.from(sl.querySelectorAll('.tw'));
      const twInfo = tws.map((t) => ({ on: t.classList.contains('is-on'), op: +getComputedStyle(t).opacity, active: t.classList.contains('is-active') }));
      return {
        title, narr, lines, av, who, logo, navs, twInfo,
        nWords: tws.length,
        nActive: twInfo.filter((t) => t.active).length,
        nameActive: sl.querySelector('.tw--name').classList.contains('is-active'),
        clears: !navs.some((r) => m.overlap(r, narr) || m.overlap(r, title)),
        avatarInNarr: av[0] >= narr[0] - 2 && av[2] <= narr[2] + 2 && av[1] >= narr[1] - 2 && av[3] <= narr[3] + 2,
        avatarInSign: (av[1] + av[3]) / 2 >= lines[3][1] && (av[1] + av[3]) / 2 <= lines[3][3] && av[2] <= who[0] + 4,
        // الشعار داخل تدفّق السطر الأول: أفقيًا بين طرفيه وعموديًا في منتصفه
        logoInLine: logo[0] >= lines[0][0] - 8 && logo[2] <= lines[0][2] + 8 && (logo[1] + logo[3]) / 2 >= lines[0][1] && (logo[1] + logo[3]) / 2 <= lines[0][3],
        inside: m.inside(title, 0) && m.inside(narr, 0),
      };
    });
    check(`${tag} thanks: title + narration inside viewport`, th.inside, JSON.stringify({ title: th.title, narr: th.narr }));
    check(`${tag} thanks: clear of nav arrows`, th.clears, JSON.stringify({ navs: th.navs, narr: th.narr }));
    check(`${tag} thanks: every word revealed and bright at the end`, th.nWords === 17 && th.twInfo.every((t) => t.on && t.op > 0.99), JSON.stringify({ n: th.nWords, tw: th.twInfo }));
    check(`${tag} thanks: only «ربيع» remains lit at the end`, th.nActive === 1 && th.nameActive, JSON.stringify({ active: th.nActive, name: th.nameActive }));
    check(`${tag} thanks: avatar sits inside signature, left of the name`, th.avatarInNarr && th.avatarInSign, JSON.stringify({ av: th.av, who: th.who, line3: th.lines[3], narr: th.narr }));
    check(`${tag} thanks: logo sits inside first line flow`, th.logoInLine, JSON.stringify({ logo: th.logo, line0: th.lines[0] }));
    console.log(tag, 'thanks', JSON.stringify({ title: th.title, narr: th.narr, lines: th.lines, logo: th.logo, av: th.av, who: th.who, navs: th.navs }));

    check(`${tag} no console/page errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }

  console.log(`\nRESULT pass=${pass} fail=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

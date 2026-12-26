/* ============================================================
   مسرح الحروف: الهندسة، الرسم، الدخول، وحركة الجواب في مكانه
   ============================================================ */

/* العبارة والجواب يتشاركان المركز نفسه: الجواب لا ينزل، بل يبقى مكانه */
const STAGE_GEO = {
  src: { cx: 800, cy: 450, cap: 234, maxW: 1300, maxH: 320 },
  ans: { cx: 800, cy: 450, cap: 248, maxW: 1260, maxH: 340 },
};
const LAYOUT_CACHE = new Map();

// حدود تقريبية لمسار الحرف (وحدات الخط) — تُستخدم لمركزة العبارة بصريًا
function inkBoundsOf(d) {
  const nums = d.match(/-?(?:\d+\.?\d*|\.\d+)/g) || [];
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = +nums[i], y = +nums[i + 1];
    if (x < x1) x1 = x;
    if (x > x2) x2 = x;
    if (y < y1) y1 = y;
    if (y > y2) y2 = y;
  }
  if (!isFinite(x1)) return { x1: 0, y1: 0, x2: 0, y2: 0 };
  return { x1, y1, x2, y2 };
}

function layoutPhrase(run, opts) {
  const upem = run.upem;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const g of run.glyphs) {
    const b = inkBoundsOf(g.d);
    x1 = Math.min(x1, g.x + b.x1);
    x2 = Math.max(x2, g.x + b.x2);
    y1 = Math.min(y1, g.y + b.y1);
    y2 = Math.max(y2, g.y + b.y2);
  }
  const inkWEm = (x2 - x1) / upem;
  const inkHEm = (y2 - y1) / upem;
  const size = Math.min(opts.cap, opts.maxW / inkWEm, opts.maxH / inkHEm);
  const scale = size / upem;
  const left = opts.cx - ((x1 + x2) / 2) * scale;
  const baseline = opts.cy - ((y1 + y2) / 2) * scale;
  const glyphs = run.glyphs.map((g) => {
    const tx = left + g.x * scale;
    const ty = baseline + g.y * scale;
    return {
      d: g.d, tx, ty, c0: g.c0, c1: g.c1, wi: g.wi, state: g.state, from: g.from,
      cx: tx + g.cx * scale, cy: ty + g.cy * scale,
    };
  });
  return {
    size, scale, left, baseline, glyphs,
    x1: opts.cx - (inkWEm * size) / 2, x2: opts.cx + (inkWEm * size) / 2,
    y1: opts.cy - (inkHEm * size) / 2, y2: opts.cy + (inkHEm * size) / 2,
    inkW: inkWEm * size, inkH: inkHEm * size,
  };
}

function layoutEntry(entry) {
  const key = entry.id;
  if (LAYOUT_CACHE.has(key)) return LAYOUT_CACHE.get(key);
  const src = layoutPhrase(entry.src, STAGE_GEO.src);
  const ans = layoutPhrase(entry.ans, STAGE_GEO.ans);

  // خريطة: فهرس الحرف في العبارة → مواضع الحروف المرسومة التي تحتويه
  const byChar = new Map();
  src.glyphs.forEach((g, gi) => {
    for (let c = g.c0; c <= g.c1; c++) {
      if (entry.question[c] === ' ') continue;
      if (!byChar.has(c)) byChar.set(c, []);
      byChar.get(c).push(gi);
    }
  });

  const targets = ans.glyphs.map((g, j) => {
    const ids = new Set();
    for (const c of (g.from || [])) for (const gi of (byChar.get(c) || [])) ids.add(gi);
    let sx = STAGE_GEO.src.cx, sy = STAGE_GEO.src.cy;
    if (ids.size) {
      let ax = 0, ay = 0;
      for (const gi of ids) { ax += src.glyphs[gi].cx; ay += src.glyphs[gi].cy; }
      sx = ax / ids.size;
      sy = ay / ids.size;
    }
    return { j, sx, sy, cx: g.cx, cy: g.cy, dx: sx - g.cx, dy: sy - g.cy, from: g.from || [] };
  });

  // نسبة حجم الحرف المنطلق من العبارة إلى حجمه النهائي في الجواب
  const k = clamp(src.size / ans.size, 0.6, 1.07);
  const L = { src, ans, targets, k, entry };
  LAYOUT_CACHE.set(key, L);
  return L;
}

function tfAbout(ax, ay, dx = 0, dy = 0, sc = 1, rot = 0) {
  let s = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
  if (sc !== 1 || rot) {
    s += ` translate(${ax.toFixed(2)}px, ${ay.toFixed(2)}px)`;
    if (rot) s += ` rotate(${rot.toFixed(2)}deg)`;
    s += ` scale(${sc.toFixed(4)}) translate(${(-ax).toFixed(2)}px, ${(-ay).toFixed(2)}px)`;
  }
  return s;
}

/* ---------- رسم مسرح السؤال ---------- */
function questionStageSVG(entry, L) {
  const s = L.src;
  const glyphs = s.glyphs.map((g, i) =>
    `<g class="glyph q-glyph" data-i="${i}" data-state="${g.state}"><g transform="translate(${g.tx.toFixed(2)} ${g.ty.toFixed(2)}) scale(${s.scale.toFixed(5)})"><path d="${g.d}"/></g></g>`
  ).join('');
  return `<svg class="stage-svg q-phrase" viewBox="0 0 1600 900" aria-hidden="true" focusable="false">
    <g class="q-glyphs">${glyphs}</g>
  </svg>`;
}

/* ---------- رسم مسرح الجواب (في مركز العبارة نفسه) ---------- */
function answerStageSVG(entry, L) {
  const { src, ans } = L;
  const srcGlyphs = src.glyphs.map((g, i) =>
    `<g class="glyph src-glyph" data-i="${i}" data-state="${g.state}"><g transform="translate(${g.tx.toFixed(2)} ${g.ty.toFixed(2)}) scale(${src.scale.toFixed(5)})"><path d="${g.d}"/></g></g>`
  ).join('');
  const targets = ans.glyphs.map((g, j) =>
    `<g class="glyph ans-target" data-j="${j}"><g transform="translate(${g.tx.toFixed(2)} ${g.ty.toFixed(2)}) scale(${ans.scale.toFixed(5)})"><path d="${g.d}" fill="url(#goldAns)"/></g></g>`
  ).join('');
  return `<svg class="stage-svg answer-svg" viewBox="0 0 1600 900" aria-hidden="true" focusable="false">
    <g class="ans-src">${srcGlyphs}</g>
    <g class="ans-targets">${targets}</g>
  </svg>`;
}

/* ---------- دخول عبارة السؤال ---------- */
function playQuestionIn(slide, L) {
  const svg = $('.q-phrase', slide);
  if (REDUCED) {
    svg.classList.add('is-static');
    return;
  }
  const glyphEls = $$('.q-glyph', slide);
  const n = glyphEls.length;
  const stag = n > 1 ? Math.min(36, 520 / (n - 1)) : 0;
  const useBlur = n <= 14;
  glyphEls.forEach((el, i) => {
    const g = L.src.glyphs[i];
    const r = n - 1 - i; // الأيمن أولًا (ترتيب القراءة)
    const sign = r % 2 ? 1 : -1;
    const frames = [
      { opacity: 0, transform: tfAbout(g.cx, g.cy, sign * 7, -48, 0.84, sign * (2.5 + (r % 3))) },
      { opacity: 1, offset: 0.58, transform: tfAbout(g.cx, g.cy, 0, 5, 1.02, 0) },
      { opacity: 1, transform: tfAbout(g.cx, g.cy, 0, 0, 1, 0) },
    ];
    if (useBlur) {
      frames[0].filter = 'blur(9px)';
      frames[1].filter = 'blur(0px)';
      frames[2].filter = 'blur(0px)';
    }
    el.animate(frames, { duration: 820, delay: 120 + r * stag, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'both' });
  });
}

/* ---------- محرّك مشهد الجواب (يُستخدم في صفحات الجواب وفي المثال) ---------- */
function createAnswerController(root, entry, cfg = {}) {
  const svg = $('.answer-svg', root);
  const srcEls = $$('.ans-src .glyph', root);
  const tgtEls = $$('.ans-target', root);
  const targetsGroup = $('.ans-targets', root);
  const L = layoutEntry(entry);
  const { src, ans } = L;
  const nS = src.glyphs.length;
  const nA = ans.glyphs.length;
  const silent = !!cfg.silent;

  let run = null;
  let loopTimer = 0;
  let destroyed = false;

  function clearRun() {
    if (!run) return;
    run.timers.forEach((t) => clearTimeout(t));
    run.anims.forEach((a) => { try { a.cancel(); } catch (e) { /* تجاهل */ } });
    run = null;
  }

  function setFinal() {
    clearRun();
    clearTimeout(loopTimer);
    svg.classList.add('is-static', 'is-celebrating');
    srcEls.forEach((el) => el.classList.remove('hl-keep', 'hl-extra'));
    tgtEls.forEach((el) => el.classList.remove('is-flying'));
    if (cfg.onPhase) cfg.onPhase('arrive');
    if (!silent) sound.chime(0.8);
    if (cfg.onReveal) cfg.onReveal();
    if (cfg.onPhase) cfg.onPhase('done');
  }

  function play() {
    clearRun();
    clearTimeout(loopTimer);
    svg.classList.remove('is-celebrating', 'is-static');
    srcEls.forEach((el) => el.classList.remove('hl-keep', 'hl-extra'));
    tgtEls.forEach((el) => el.classList.remove('is-flying'));

    if (REDUCED) { setFinal(); return; }

    run = { anims: [], timers: [] };
    const anims = run.anims;
    const timers = run.timers;
    const at = (ms, fn) => timers.push(setTimeout(fn, Math.max(0, ms)));
    const animate = (el, frames, opts) => {
      const a = el.animate(frames, Object.assign({ fill: 'both' }, opts));
      anims.push(a);
      return a;
    };

    /* ---- الخط الزمني ---- */
    const T_HL = 760;
    const arrStag = nS > 1 ? Math.min(11, 200 / (nS - 1)) : 0;
    const keep = [];
    const extras = [];
    src.glyphs.forEach((g, i) => (g.state === 'extra' ? extras : keep).push(i));
    keep.sort((a, b) => b - a); // الأيمن أولًا
    const extraOrder = extras.slice();
    shuffleInPlace(extraOrder, seededRandom(entry.id * 7919 + 17));

    const hlStag = 26;
    const keepSpread = hlStag * Math.max(0, keep.length - 1);
    const exHlStag = extras.length > 1 ? Math.min(40, 320 / (extras.length - 1)) : 0;
    const exHlSpread = exHlStag * Math.max(0, extras.length - 1);
    const T_VAN = Math.max(T_HL + keepSpread, T_HL + 90 + exHlSpread) + 440;
    const vStag = extras.length > 1 ? Math.min(46, 470 / (extras.length - 1)) : 0;
    const vSpread = vStag * Math.max(0, extras.length - 1);
    const T_HAND = T_VAN + vSpread + 420;
    const popStag = 26;
    const T_FLY = T_HAND + popStag * Math.max(0, nA - 1) + 220;
    const flyStag = 32;
    const FLY_DUR = 740;
    const lastFlyEnd = T_FLY + flyStag * Math.max(0, nA - 1) + FLY_DUR;
    const T_CELEB = Math.max(lastFlyEnd + 70, T_FLY + 900);

    /* ---- 1) وصول العبارة ---- */
    srcEls.forEach((el, i) => {
      const g = src.glyphs[i];
      const r = nS - 1 - i;
      const sign = r % 2 ? 1 : -1;
      animate(el, [
        { opacity: 0, transform: tfAbout(g.cx, g.cy, sign * 7, -46, 0.84, sign * (2.5 + (r % 3))) },
        { opacity: 1, offset: 0.58, transform: tfAbout(g.cx, g.cy, 0, 5, 1.02, 0) },
        { opacity: 1, transform: tfAbout(g.cx, g.cy, 0, 0, 1) },
      ], { duration: 700, delay: r * arrStag, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
    });

    /* ---- 2) إضاءة الحروف الباقية وتهدئة الزوائد ---- */
    keep.forEach((gi, idx) => {
      const el = srcEls[gi];
      const g = src.glyphs[gi];
      const t = T_HL + idx * hlStag;
      at(t, () => el.classList.add('hl-keep'));
      animate(el, [
        { transform: tfAbout(g.cx, g.cy, 0, 0, 1) },
        { transform: tfAbout(g.cx, g.cy, 0, -4, 1.036) },
      ], { duration: 480, delay: t, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'forwards' });
    });
    extraOrder.forEach((gi, idx) => {
      const el = srcEls[gi];
      const g = src.glyphs[gi];
      const t = T_HL + 90 + idx * exHlStag;
      at(t, () => el.classList.add('hl-extra'));
      animate(el, [
        { transform: tfAbout(g.cx, g.cy, 0, 0, 1) },
        { transform: tfAbout(g.cx, g.cy, 0, 2, 0.955) },
      ], { duration: 400, delay: t, easing: 'ease-out', fill: 'forwards' });
    });

    /* ---- 3) اختفاء الزوائد كهمسة ---- */
    const vanishRot = [7, -6, 5, -8, 6, -5, 8, -4];
    const useVanishBlur = extras.length <= 12;
    extraOrder.forEach((gi, idx) => {
      const el = srcEls[gi];
      const g = src.glyphs[gi];
      const t = T_VAN + idx * vStag;
      const sign = idx % 2 ? 1 : -1;
      const rot = vanishRot[idx % vanishRot.length];
      const frames = [
        { opacity: 1, transform: tfAbout(g.cx, g.cy, 0, 2, 0.955), filter: 'blur(0px)' },
        { opacity: 0, transform: tfAbout(g.cx, g.cy, sign * 8, 30, 0.86, rot), filter: 'blur(5px)' },
      ];
      if (!useVanishBlur) { delete frames[0].filter; delete frames[1].filter; }
      animate(el, frames, { duration: 440, delay: t, easing: 'cubic-bezier(0.45, 0, 0.7, 0.3)', fill: 'forwards' });
      at(t + idx * 2, () => { if (!silent) sound.whisper(0.95); });
    });

    /* ---- 4) اجتماع الحروف الباقية في مكانها لتكوين الجواب ---- */
    const popStart = Array.from({ length: nA }, (_, j) => T_HAND + (nA - 1 - j) * popStag);
    const flyStart = Array.from({ length: nA }, (_, j) => T_FLY + (nA - 1 - j) * flyStag);
    const POP = 230;
    const POP_FADE = 310;

    // 4-أ) تلاشي الحروف الأصلية الباقية لحظة انبثاق نظيرتها
    src.glyphs.forEach((g, gi) => {
      if (g.state === 'extra') return;
      let t = Infinity;
      L.targets.forEach((tg) => {
        for (let c = g.c0; c <= g.c1; c++) {
          if (tg.from.includes(c)) { t = Math.min(t, popStart[tg.j]); break; }
        }
      });
      if (!isFinite(t)) t = T_HAND + 60;
      const el = srcEls[gi];
      animate(el, [
        { opacity: 1, transform: tfAbout(g.cx, g.cy, 0, -4, 1.036) },
        { opacity: 0, transform: tfAbout(g.cx, g.cy, 0, -14, 1.06) },
      ], { duration: POP_FADE, delay: t, easing: 'cubic-bezier(0.4, 0, 0.6, 1)', fill: 'forwards' });
    });

    // 4-ب) انبثاق حروف الجواب ثم انسيابها إلى مكانها الجديد في المركز نفسه
    tgtEls.forEach((el, j) => {
      const tg = L.targets[j];
      const pS = popStart[j];
      const fS = flyStart[j];
      const fE = fS + FLY_DUR;
      const total = fE - pS;
      const k = L.k;
      const frames = [
        { opacity: 0, transform: tfAbout(tg.cx, tg.cy, tg.dx, tg.dy, k * 0.88), offset: 0 },
        { opacity: 1, transform: tfAbout(tg.cx, tg.cy, tg.dx, tg.dy, k * 1.07), offset: (POP * 0.58) / total },
        { opacity: 1, transform: tfAbout(tg.cx, tg.cy, tg.dx, tg.dy, k), offset: POP / total },
        { opacity: 1, transform: tfAbout(tg.cx, tg.cy, tg.dx, tg.dy, k), offset: (fS - pS) / total },
      ];
      const STEPS = 16;
      const liftBase = 22 + Math.abs(tg.dy) * 0.1;
      const dirX = clamp((tg.cx - 800) / 420, -1, 1);
      for (let s = 1; s <= STEPS; s++) {
        const u = s / STEPS;
        const e = easeInOutCubic(u);
        const bow = Math.sin(Math.PI * u);
        const ox = tg.dx * (1 - e) + bow * tg.dx * 0.05 + Math.sin(Math.PI * 2 * u) * 8 * dirX;
        const oy = tg.dy * (1 - e) - bow * liftBase;
        const sc = k + (1 - k) * e + bow * (0.06 + (1 - k) * 0.14);
        const rot = bow * dirX * 4.5;
        frames.push({
          opacity: 1,
          transform: tfAbout(tg.cx, tg.cy, ox, oy, sc, rot),
          offset: Math.min(1, (fS - pS + u * FLY_DUR) / total),
        });
      }
      animate(el, frames, { duration: total, delay: pS, fill: 'both', easing: 'linear' });
      at(fS, () => el.classList.add('is-flying'));
      at(fE - 34, () => el.classList.remove('is-flying'));
    });

    /* ---- 5) الصوت والمراحل ---- */
    if (!silent) {
      at(80, () => sound.glint(0.4, 0, 783.99));
      at(T_HL + 30, () => sound.glint(0.8, 0, 1174.66));
      at(T_HAND + 16, () => sound.glint(0.5, 0, 987.77));
    }
    if (cfg.onPhase) {
      at(0, () => cfg.onPhase('arrive'));
      at(T_HL, () => cfg.onPhase('scan'));
      at(T_VAN, () => cfg.onPhase('vanish'));
      at(T_HAND, () => cfg.onPhase('handoff'));
      at(T_FLY, () => cfg.onPhase('fly'));
    }

    /* ---- 6) اكتمال الجواب: دفعة هادئة ثم نغمة ---- */
    at(T_CELEB, () => {
      svg.classList.add('is-celebrating');
      if (!silent) sound.chime(1);
      if (cfg.onReveal) cfg.onReveal();
      if (cfg.onPhase) cfg.onPhase('done');
      if (targetsGroup) {
        animate(targetsGroup, [
          { transform: tfAbout(800, 450, 0, 0, 1) },
          { transform: tfAbout(800, 450, 0, 0, 1.022), offset: 0.45 },
          { transform: tfAbout(800, 450, 0, 0, 1) },
        ], { duration: 900, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' });
      }
    });

    if (cfg.loop) {
      loopTimer = setTimeout(() => {
        if (!destroyed) play();
      }, T_CELEB + 1000 + (cfg.loopPause || 2400));
    }
  }

  function stop() {
    clearRun();
    clearTimeout(loopTimer);
  }
  function destroy() {
    destroyed = true;
    stop();
  }

  return { play, stop, destroy, entry, layout: L };
}

/* ============================================================
   في بطنه/ا — عرض تفاعلي صافي
   التنقّل بالأسهم على الكمبيوتر وبالسحب على الآيباد والجوال
   الصوت مفعّل دائماً
   ============================================================ */
const DATA = window.__DATA__;
const ASSETS = window.__ASSETS__;
const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const ZWJ = '\u200D';
const NON_CONNECT_NEXT = new Set(['ا', 'أ', 'إ', 'آ', 'ء', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ة', 'ى']);

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

function splitWord(answer) {
  const ch = [...answer];
  const first = ch[0];
  const last = ch[ch.length - 1];
  const inner = ch.slice(1, -1).join('');
  const beforeLast = ch[ch.length - 2];

  const firstConnects = !NON_CONNECT_NEXT.has(first);
  const lastConnects = !NON_CONNECT_NEXT.has(beforeLast);
  const firstLamAlif = first === 'ل' && ['ا', 'أ', 'إ', 'آ'].includes(ch[1]);

  return {
    first,
    inner,
    last,
    len: ch.length,
    firstConnects,
    lastConnects,
    firstLamAlif,
    firstFly: firstConnects ? first + ZWJ : first,
    lastFly: lastConnects ? ZWJ + last : last,
  };
}

/* قياس قصّ دقيق للطبقة الملوّنة فوق نص عربي متصل غير مجزّأ — صفر تقطيع للحروف */
function computeInnerClip(baseEl, accentEl, answer) {
  const tn = baseEl.firstChild;
  if (!tn || tn.nodeType !== 3) return null;
  const ch = [...answer];
  const wRect = baseEl.getBoundingClientRect();
  if (!wRect.width) return null;

  const firstLamAlif = ch[0] === 'ل' && ['ا', 'أ', 'إ', 'آ'].includes(ch[1]);

  const rFirst = document.createRange();
  rFirst.setStart(tn, 0);
  rFirst.setEnd(tn, 1);
  const fRect = rFirst.getBoundingClientRect();

  const rInner = document.createRange();
  rInner.setStart(tn, 1);
  rInner.setEnd(tn, ch.length - 1);
  const iRect = rInner.getBoundingClientRect();

  const rLast = document.createRange();
  rLast.setStart(tn, ch.length - 1);
  rLast.setEnd(tn, ch.length);
  const lRect = rLast.getBoundingClientRect();

  let innerRight = iRect.right;
  let innerLeft = iRect.left;

  // معالجة وصلة «لا» (مثل: لازورد) حتى لا يُبتلع حرف الألف أو اللام
  if (firstLamAlif && (wRect.right - innerRight < 2 || innerRight <= innerLeft)) {
    const rLa = document.createRange();
    rLa.setStart(tn, 0);
    rLa.setEnd(tn, 2);
    const laRect = rLa.getBoundingClientRect();
    if (laRect.width > 0) {
      innerRight = laRect.right - laRect.width * 0.44;
    }
  }

  const clipRight = Math.max(0, wRect.right - innerRight);
  const clipLeft = Math.max(0, innerLeft - wRect.left);

  if (accentEl) {
    accentEl.style.clipPath = `inset(-20% ${clipRight.toFixed(1)}px -20% ${clipLeft.toFixed(1)}px)`;
  }

  return { wRect, fRect, iRect, lRect, innerRight, innerLeft };
}

/* ============================================================
   الصوت الهادئ — مفعّل دائماً
   ============================================================ */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 3;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (e) {
      this.ctx = null;
    }
  }

  pluck(freq, delay, dur, vol, type = 'sine') {
    this.ensure();
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(680, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.06);
  }

  seed() {
    this.pluck(392.0, 0, 0.9, 0.038, 'triangle');
    this.pluck(587.33, 0.05, 0.85, 0.024, 'sine');
  }

  attach() {
    this.pluck(220.0, 0, 1.5, 0.036, 'sine');
    this.pluck(329.63, 0.02, 1.3, 0.04, 'triangle');
    this.pluck(440.0, 0.09, 1.25, 0.042, 'triangle');
    this.pluck(554.37, 0.17, 1.15, 0.036, 'triangle');
    this.pluck(659.25, 0.25, 1.1, 0.028, 'sine');
  }
}

const sound = new SoundEngine();

/* ============================================================
   بناء قائمة الشرائح
   ============================================================ */
const SLIDES = [
  { type: 'title' },
  { type: 'explain' },
  { type: 'watch' },
];

DATA.questions.forEach((entry) => {
  SLIDES.push({ type: 'question', entry });
  SLIDES.push({ type: 'answer', entry });
});

SLIDES.push({ type: 'thanks' });

const LAST_INDEX = SLIDES.length - 1;

/* ============================================================
   ترقيم تحريري هادئ وأنيق (بلا كبسولات وبلا دوائر وبلا خلفيات ثقيلة)
   ============================================================ */
function questionSealHTML(num) {
  return `
    <div class="folio folio--q" aria-label="سؤال ${ar(num)}">
      <span class="folio__label">السؤال</span>
      <span class="folio__num">${ar(num)}</span>
    </div>`;
}

function questionCountSealHTML(length, cls = '') {
  return `
    <div class="folio folio--count ${cls}" aria-label="${ar(length)} أحرف">
      <span class="folio__num">${ar(length)}</span>
      <span class="folio__label">أحرف</span>
    </div>`;
}

function answerCountSealHTML(length) {
  return `
    <div class="folio folio--count-ans" aria-label="${ar(length)} أحرف">
      <span class="folio__num">${ar(length)}</span>
      <span class="folio__label">أحرف</span>
    </div>`;
}

/* ============================================================
   مسرح الالتصاق: نص عربي متصل ١٠٠٪ + طبقة قياس دقيقة (صفر تقطيع)
   ============================================================ */
function morphMarkup(answer) {
  const p = splitWord(answer);
  return `
    <div class="morph-stage" data-morph>
      <div class="morph-word" aria-label="${esc(answer)}">
        <span class="mw-base" data-mw-base>${esc(answer)}</span>
        <span class="mw-accent" data-mw-accent aria-hidden="true">${esc(answer)}</span>
      </div>
      <div class="morph-fly" aria-hidden="true">
        <span class="morph-fly__inner" data-fly-inner>${esc(p.inner)}</span>
        <span class="morph-fly__edge" data-fly-first>${esc(p.firstFly)}</span>
        <span class="morph-fly__edge" data-fly-last>${esc(p.lastFly)}</span>
      </div>
    </div>`;
}

function attachMorphController(stageEl, answer, opts = {}) {
  const p = splitWord(answer);
  const mwBase = $('[data-mw-base]', stageEl);
  const mwAccent = $('[data-mw-accent]', stageEl);
  const flyInner = $('[data-fly-inner]', stageEl);
  const flyFirst = $('[data-fly-first]', stageEl);
  const flyLast = $('[data-fly-last]', stageEl);
  const meaning = opts.meaning || null;
  const silent = !!opts.silent;
  const loop = !!opts.loop;

  const timers = [];
  let destroyed = false;

  const later = (fn, ms) => {
    const id = setTimeout(() => { if (!destroyed) fn(); }, ms);
    timers.push(id);
  };

  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers.length = 0;
  }

  function resetVisuals() {
    stageEl.classList.remove('is-joined');
    if (meaning) meaning.classList.remove('is-on');
    flyInner.textContent = p.inner;
    flyInner.style.transition = 'none';
    flyFirst.style.transition = 'none';
    flyLast.style.transition = 'none';
    flyInner.style.transform = 'translate3d(0, 0, 0) scale(1.06)';
    flyFirst.style.opacity = '0';
    flyLast.style.opacity = '0';
  }

  function alignEdges() {
    const sRect = stageEl.getBoundingClientRect();
    const m = computeInnerClip(mwBase, mwAccent, answer);
    if (!m) return;

    const firstRightEdge = p.firstLamAlif ? m.wRect.right : m.fRect.right;
    const targetFirstRight = Math.max(0, sRect.right - firstRightEdge);
    const targetLastLeft = Math.max(0, m.lRect.left - sRect.left);

    const stageCenter = sRect.width / 2;
    const innerFinalCenter = (m.innerLeft + m.innerRight) / 2 - sRect.left;
    const innerTargetShift = innerFinalCenter - stageCenter;

    flyFirst.style.left = 'auto';
    flyFirst.style.right = `${targetFirstRight.toFixed(1)}px`;
    flyFirst.style.transform = 'translate3d(78px, -50%, 0)';

    flyLast.style.right = 'auto';
    flyLast.style.left = `${targetLastLeft.toFixed(1)}px`;
    flyLast.style.transform = 'translate3d(-78px, -50%, 0)';

    flyInner.dataset.targetShift = innerTargetShift.toFixed(1);
    flyInner.style.transform = 'translate3d(0, 0, 0) scale(1.08)';
  }

  function play() {
    clearTimers();
    if (REDUCED) {
      computeInnerClip(mwBase, mwAccent, answer);
      stageEl.classList.add('is-joined');
      if (meaning) meaning.classList.add('is-on');
      return;
    }

    resetVisuals();
    if (!silent) sound.seed();

    const start = () => {
      if (destroyed) return;
      alignEdges();
      void flyFirst.offsetWidth;

      later(() => {
        const endShift = flyInner.dataset.targetShift || '0';
        flyInner.style.transition = 'transform 0.84s cubic-bezier(0.22, 1, 0.36, 1)';
        flyFirst.style.transition = 'transform 0.86s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.42s ease';
        flyLast.style.transition = 'transform 0.86s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.42s ease';

        flyInner.style.transform = `translate3d(${endShift}px, 0, 0) scale(1)`;
        flyFirst.style.opacity = '1';
        flyFirst.style.transform = 'translate3d(0, -50%, 0)';
        flyLast.style.opacity = '1';
        flyLast.style.transform = 'translate3d(0, -50%, 0)';
      }, loop ? 1050 : 860);

      // انتقال سلس إلى النص المتصل ١٠٠٪ عند التقاء الحرفين
      later(() => {
        computeInnerClip(mwBase, mwAccent, answer);
        stageEl.classList.add('is-joined');
        if (!silent) sound.attach();
      }, loop ? 1860 : 1660);

      later(() => {
        if (meaning) meaning.classList.add('is-on');
      }, loop ? 2160 : 1960);

      if (loop) later(play, 5200);
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestAnimationFrame(start));
    } else {
      requestAnimationFrame(start);
    }
  }

  function destroy() {
    destroyed = true;
    clearTimers();
  }

  return { play, destroy };
}

/* ============================================================
   ١. الصفحة الرئيسية — العنوان: في بطنه فقط (والعبور عبر فجوة الطاء)
   ============================================================ */
function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function toggleFullscreen() {
  try {
    if (isFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) {
        const res = exit.call(document);
        if (res && res.catch) res.catch(() => {});
      }
    } else {
      const root = document.documentElement;
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (req) {
        const res = req.call(root);
        if (res && res.catch) res.catch(() => {});
      }
    }
  } catch (e) {}
}

function syncFullscreenButtons() {
  const on = isFullscreen();
  $$('[data-fs-btn]').forEach((btn) => {
    btn.classList.toggle('is-fs', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'خروج من ملء الشاشة' : 'ملء الشاشة');
    const label = $('[data-fs-label]', btn);
    if (label) label.textContent = on ? 'خروج من ملء الشاشة' : 'ملء الشاشة';
  });
}

function fullscreenBtnHTML() {
  const on = isFullscreen();
  return `
    <button type="button" class="fs-btn${on ? ' is-fs' : ''}" data-fs-btn aria-pressed="${on ? 'true' : 'false'}" aria-label="${on ? 'خروج من ملء الشاشة' : 'ملء الشاشة'}">
      <svg class="fs-btn__icon fs-btn__icon--enter" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/>
      </svg>
      <svg class="fs-btn__icon fs-btn__icon--exit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 4v4a1 1 0 0 1-1 1H4M15 4v4a1 1 0 0 0 1 1h4M9 20v-4a1 1 0 0 0-1-1H4M15 20v-4a1 1 0 0 1 1-1h4"/>
      </svg>
      <span data-fs-label>${on ? 'خروج من ملء الشاشة' : 'ملء الشاشة'}</span>
    </button>`;
}

function bindFullscreenButton(scope) {
  const btn = $('[data-fs-btn]', scope);
  if (!btn) return;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFullscreen();
  });
}

document.addEventListener('fullscreenchange', syncFullscreenButtons);
document.addEventListener('webkitfullscreenchange', syncFullscreenButtons);

function buildTitleSlide() {
  const el = document.createElement('section');
  el.className = 'slide slide--title';
  el.setAttribute('aria-label', 'في بطنه');
  el.innerHTML = `
    <div class="hero-full">
      <img class="hero-full__photo" src="${ASSETS.hero}" alt="" decoding="async">
      <div class="hero-full__veil" aria-hidden="true"></div>
      <div class="hero-full__copy">
        <h1 class="hero-full__title anim" style="--d:.16s">في بطنه</h1>
        <p class="hero-full__sub anim" style="--d:.38s">كلمةٌ تتوارى في جوف كلمة</p>
      </div>
      <div class="hero-credit anim" style="--d:.52s">
        <img class="hero-credit__avatar" src="${ASSETS.rabie}" alt="">
        <span class="hero-credit__user">@rabieeliraqi</span>
      </div>
      ${fullscreenBtnHTML()}
    </div>`;
  bindFullscreenButton(el);
  return el;
}

/* حساب مركز الفجوة المغلقة داخل حرف «ط» في كلمة «بطنه» بدقة البكسل */
function findTaaHoleOrigin(titleEl) {
  const tRect = titleEl.getBoundingClientRect();
  const txt = titleEl.textContent || '';
  const idx = txt.indexOf('ط');
  const tn = titleEl.firstChild;

  let rangeRect = null;
  if (tn && tn.nodeType === 3 && idx >= 0) {
    try {
      const r = document.createRange();
      r.setStart(tn, idx);
      r.setEnd(tn, idx + 1);
      rangeRect = r.getBoundingClientRect();
    } catch (e) {}
  }

  // تحليل بكسلات الخط الفعلي لإيجاد الفجوة البيضاء المغلقة داخل «ط»
  try {
    const cs = getComputedStyle(titleEl);
    const fs = Math.min(220, Math.max(96, parseFloat(cs.fontSize) || 140));
    const pad = Math.ceil(fs * 0.4);
    const cv = document.createElement('canvas');
    cv.width = Math.ceil(fs * 4.8) + pad * 2;
    cv.height = Math.ceil(fs * 1.9) + pad * 2;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#000';
      const baseline = Math.round(fs * 1.25) + pad;
      ctx.fillText(txt, cv.width - pad, baseline);

      const { width: W, height: H } = cv;
      const img = ctx.getImageData(0, 0, W, H).data;
      const solid = new Uint8Array(W * H);
      let minX = W, maxX = 0, minY = H, maxY = 0;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (img[i * 4 + 3] > 110) {
            solid[i] = 1;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX > minX && maxY > minY) {
        const outside = new Uint8Array(W * H);
        const queue = new Int32Array(W * H);
        let head = 0, tail = 0;
        const push = (x, y) => {
          if (x < 0 || x >= W || y < 0 || y >= H) return;
          const idx2 = y * W + x;
          if (!solid[idx2] && !outside[idx2]) {
            outside[idx2] = 1;
            queue[tail++] = idx2;
          }
        };
        for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
        for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
        while (head < tail) {
          const cur = queue[head++];
          const cx = cur % W;
          const cy = (cur - cx) / W;
          push(cx - 1, cy);
          push(cx + 1, cy);
          push(cx, cy - 1);
          push(cx, cy + 1);
        }

        // نافذة حرف الطاء النسبية على امتداد الكلمة
        const inkW = maxX - minX;
        const taaMinRel = rangeRect ? (rangeRect.left - tRect.left) / tRect.width : 0.25;
        const taaMaxRel = rangeRect ? (rangeRect.right - tRect.left) / tRect.width : 0.56;
        const taaCenterRel = (taaMinRel + taaMaxRel) / 2;

        const seen = new Uint8Array(W * H);
        let best = null;
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            const start = y * W + x;
            if (solid[start] || outside[start] || seen[start]) continue;
            let qh = 0, qt = 0, sumX = 0, sumY = 0, cnt = 0;
            seen[start] = 1;
            queue[qt++] = start;
            while (qh < qt) {
              const p = queue[qh++];
              const px = p % W;
              const py = (p - px) / W;
              sumX += px; sumY += py; cnt++;
              const nb = [p - 1, p + 1, p - W, p + W];
              for (const n of nb) {
                if (n >= 0 && n < W * H && !solid[n] && !outside[n] && !seen[n]) {
                  seen[n] = 1;
                  queue[qt++] = n;
                }
              }
            }
            if (cnt >= 14) {
              const hx = sumX / cnt;
              const hy = sumY / cnt;
              const relX = (hx - minX) / inkW;
              const dist = Math.abs(relX - taaCenterRel);
              const score = cnt / (1 + dist * 12);
              if (!best || score > best.score) {
                best = { relX, relY: (hy - minY) / (maxY - minY), score };
              }
            }
          }
        }

        if (best) {
          // تحويل الإحداثي النسبي داخل مربع الحبر إلى إحداثي داخل عنصر العنوان
          return {
            x: tRect.width * best.relX,
            y: tRect.height * (0.14 + best.relY * 0.72),
          };
        }
      }
    }
  } catch (e) {}

  if (rangeRect && rangeRect.width > 0) {
    return {
      x: rangeRect.left + rangeRect.width * 0.5 - tRect.left,
      y: rangeRect.top + rangeRect.height * 0.55 - tRect.top,
    };
  }
  return { x: tRect.width * 0.36, y: tRect.height * 0.55 };
}

/* ============================================================
   ٢. صفحة شرح الفعالية
   ============================================================ */
function buildExplainSlide() {
  const d = DATA.demo;
  const el = document.createElement('section');
  el.className = 'slide slide--explain';
  el.setAttribute('aria-label', 'فكرة المسابقة');
  el.innerHTML = `
    <div class="explain-split">
      <div class="explain-split__copy">
        <h2 class="explain-split__title anim" style="--d:.08s">فكرة المسابقة</h2>
        <p class="explain-split__text anim" style="--d:.22s">
          نعطيك تلميحاً عن كلمةٍ مخبّأة داخل الإجابة… <b>أوجد الكلمة المطلوبة</b> ثم خمّن الحرف الأول والأخير لإيجاد الإجابة.
        </p>
      </div>

      <div class="demo-sheet anim" style="--d:.18s">
        <p class="demo-sheet__clue">${esc(d.question)}</p>
        ${questionCountSealHTML(d.length, 'folio--demo')}
        <div class="demo-sheet__stage">
          ${morphMarkup(d.answer)}
        </div>
        <p class="demo-sheet__meaning" data-demo-meaning><b>${esc(d.inner)}:</b> ${esc(d.explanation)}</p>
      </div>
    </div>`;

  const stage = $('[data-morph]', el);
  const meaning = $('[data-demo-meaning]', el);
  el._ctrl = attachMorphController(stage, d.answer, { meaning, silent: true, loop: true });
  return el;
}

/* ============================================================
   ٢ب. صفحة «إنتبه» — جدول واضح: مذكّر / مؤنّث، وعلى اليسار مفرد / مثنى / جمع
   ============================================================ */
function buildWatchOutSlide() {
  const el = document.createElement('section');
  el.className = 'slide slide--watch';
  el.setAttribute('aria-label', 'إنتبه');
  el.innerHTML = `
    <div class="watch-layout">
      <h2 class="watch-title anim" style="--d:.06s">إنتبه</h2>

      <div class="watch-table anim" style="--d:.2s" role="table" aria-label="صيغ السؤال">
        <div class="wt-corner" aria-hidden="true"></div>
        <div class="wt-head wt-sep-v" role="columnheader">مؤنّث</div>
        <div class="wt-head" role="columnheader">مذكّر</div>

        <div class="wt-rowhead wt-sep-h" role="rowheader">مفرد</div>
        <div class="wt-cell wt-sep-v wt-sep-h" role="cell">في بطنها</div>
        <div class="wt-cell wt-sep-h" role="cell">في بطنه</div>

        <div class="wt-rowhead wt-sep-h" role="rowheader">مثنى</div>
        <div class="wt-cell wt-sep-v wt-sep-h" role="cell">في بطنيهما</div>
        <div class="wt-cell wt-sep-h" role="cell">في بطنهما</div>

        <div class="wt-rowhead" role="rowheader">جمع</div>
        <div class="wt-cell wt-sep-v" role="cell">في بطنهن</div>
        <div class="wt-cell" role="cell">في بطنهم</div>
      </div>
    </div>`;
  return el;
}

/* ============================================================
   ٣. شريحة السؤال — حركة كاميرا سينمائية: رقم السؤال ← عدد الأحرف ← الصيغة ← السؤال ← (الصورة) ← المشهد الكامل
   ============================================================ */
function buildQuestionSlide(def) {
  const e = def.entry;
  const artSrc = e.image && ASSETS[e.image] ? ASSETS[e.image] : '';
  const isLogo = e.imageKind === 'logo';
  const pron = e.pronoun || '';
  const hasPronoun = pron && e.question.startsWith(pron);
  const rest = hasPronoun ? e.question.slice(pron.length).trim() : e.question;

  const clueHTML = hasPronoun
    ? `<span class="q-clue__pronoun" data-q-pronoun>${esc(pron)}</span>${rest ? ` <span class="q-clue__rest" data-q-rest>${esc(rest)}</span>` : ''}`
    : `<span class="q-clue__rest" data-q-rest>${esc(e.question)}</span>`;

  const el = document.createElement('section');
  el.className = 'slide slide--question';
  el.setAttribute('aria-label', `السؤال ${ar(e.id)}`);
  el.innerHTML = `
    <div class="q-cam" data-q-cam>
      <div class="q-layout">
        <header class="q-top">
          <div data-q-num>${questionSealHTML(e.id)}</div>
          <div data-q-count>${questionCountSealHTML(e.length)}</div>
        </header>
        ${artSrc ? `
        <div class="q-center q-center--with-art">
          <div class="q-art-copy">
            <h2 class="q-clue" data-q-clue>${clueHTML}</h2>
          </div>
          <div class="q-art${isLogo ? ' q-art--logo' : ''}" data-q-art aria-hidden="true">
            <img class="q-art__img${isLogo ? ' q-art__img--logo' : ''}" src="${artSrc}" alt="" decoding="async">
          </div>
        </div>` : `
        <div class="q-center">
          <h2 class="q-clue" data-q-clue>${clueHTML}</h2>
        </div>`}
        <div class="q-spacer" aria-hidden="true"></div>
      </div>
    </div>`;

  const cam = $('[data-q-cam]', el);
  const numEl = $('[data-q-num]', el);
  const countEl = $('[data-q-count]', el);
  const pronEl = $('[data-q-pronoun]', el);
  const restEl = $('[data-q-rest]', el);
  const artEl = $('[data-q-art]', el);

  const timers = [];
  const activeAnims = [];
  let destroyed = false;
  let settled = false;

  const clearCam = () => {
    timers.forEach((id) => clearTimeout(id));
    timers.length = 0;
    activeAnims.forEach((a) => { try { a.cancel(); } catch (err) {} });
    activeAnims.length = 0;
  };

  function revealAllInstant() {
    [numEl, countEl, pronEl, restEl, artEl].forEach((n) => {
      if (!n) return;
      n.style.opacity = '1';
      n.style.transition = '';
    });
    cam.style.transform = '';
    cam.style.transition = '';
    cam.style.willChange = 'auto';
  }

  function settle() {
    if (settled) return;
    settled = true;
    clearCam();
    revealAllInstant();
  }

  function camTarget(targetEl, desiredScale) {
    const slideRect = el.getBoundingClientRect();
    const camRect = cam.getBoundingClientRect();
    const r = targetEl.getBoundingClientRect();
    const scale = Math.min(
      desiredScale,
      (slideRect.width * 0.72) / Math.max(40, r.width),
      (slideRect.height * 0.62) / Math.max(40, r.height)
    );
    const s = Math.max(1.12, scale);
    const cx = r.left + r.width / 2 - camRect.left;
    const cy = r.top + r.height / 2 - camRect.top;
    const vx = slideRect.left + slideRect.width / 2 - camRect.left;
    const vy = slideRect.top + slideRect.height / 2 - camRect.top;
    const tx = vx - cx * s;
    const ty = vy - cy * s;
    return `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
  }

  function fadeIn(node, dur = 420) {
    if (!node) return;
    const a = node.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: dur, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
    );
    activeAnims.push(a);
  }

  function play() {
    clearCam();
    settled = false;
    if (REDUCED) {
      settle();
      return;
    }

    // إخفاء كل العناصر قبل انطلاق حركة الكاميرا
    [numEl, countEl, pronEl, restEl, artEl].forEach((n) => {
      if (n) n.style.opacity = '0';
    });

    const start = () => {
      if (destroyed || settled) return;
      cam.style.transform = 'none';
      cam.style.willChange = 'transform';

      const stops = [];
      if (numEl) stops.push({ node: numEl, tf: camTarget(numEl, 2.35), move: 0, hold: 700 });
      if (countEl) stops.push({ node: countEl, tf: camTarget(countEl, 2.35), move: 640, hold: 620 });
      if (pronEl) stops.push({ node: pronEl, tf: camTarget(pronEl, 1.9), move: 680, hold: 640 });
      if (restEl) stops.push({ node: restEl, tf: camTarget(restEl, 1.48), move: 620, hold: 620 });
      if (artEl) stops.push({ node: artEl, tf: camTarget(artEl, isLogo ? 1.6 : 1.36), move: 660, hold: 780 });

      let t = 0;
      let curTf = stops[0] ? stops[0].tf : 'translate3d(0px, 0px, 0) scale(1)';
      cam.style.transform = curTf;

      stops.forEach((st, idx) => {
        if (idx === 0) {
          timers.push(setTimeout(() => {
            if (!destroyed && !settled) fadeIn(st.node, 360);
          }, 40));
          t += st.hold;
        } else {
          const fromTf = curTf;
          const startMove = t;
          timers.push(setTimeout(() => {
            if (destroyed || settled) return;
            const mv = cam.animate(
              [{ transform: fromTf }, { transform: st.tf }],
              { duration: st.move, easing: 'cubic-bezier(0.32, 0.08, 0.22, 1)', fill: 'forwards' }
            );
            activeAnims.push(mv);
            timers.push(setTimeout(() => {
              if (!destroyed && !settled) fadeIn(st.node, 380);
            }, Math.round(st.move * 0.45)));
          }, startMove));
          curTf = st.tf;
          t += st.move + st.hold;
        }
      });

      // تصغير الكاميرا أخيراً لكشف الصفحة كاملة
      const finalFrom = curTf;
      timers.push(setTimeout(() => {
        if (destroyed || settled) return;
        const pull = cam.animate(
          [{ transform: finalFrom }, { transform: 'translate3d(0px, 0px, 0) scale(1)' }],
          { duration: 860, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
        );
        activeAnims.push(pull);
        pull.finished.then(() => {
          if (!destroyed && !settled) settle();
        }).catch(() => {});
      }, t));
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestAnimationFrame(start));
    } else {
      requestAnimationFrame(start);
    }
  }

  function destroy() {
    destroyed = true;
    clearCam();
  }

  el._ctrl = { play, settle, destroy };
  return el;
}

/* ============================================================
   ٤. شريحة الإجابة — بلا خطوط فاصلة، إجابة ضخمة وواضحة، بلا أي تكرار
   ============================================================ */
function buildAnswerSlide(def) {
  const e = def.entry;
  const el = document.createElement('section');
  el.className = 'slide slide--answer';
  el.setAttribute('aria-label', `إجابة السؤال ${ar(e.id)}`);
  el.innerHTML = `
    <div class="q-layout">
      <header class="q-top">
        ${questionSealHTML(e.id)}
        ${answerCountSealHTML(e.length)}
      </header>
      <div class="a-center">
        ${morphMarkup(e.answer)}
        ${e.explanation ? `<p class="a-meaning" data-a-meaning>${esc(e.explanation)}</p>` : ''}
      </div>
      <div class="q-spacer" aria-hidden="true"></div>
    </div>`;

  const stage = $('[data-morph]', el);
  const meaning = $('[data-a-meaning]', el);
  el._ctrl = attachMorphController(stage, e.answer, { meaning, silent: false, loop: false });
  return el;
}

/* ============================================================
   ٥. صفحة الختام — ترتيب سليم وكلمات متزامنة واحدة تلو الأخرى مع الصوت
   ============================================================ */
const THANKS_LINES = [
  [
    { w: 'للمبدع', t: 0.25 },
    { logo: true, t: 0.81 },
    { w: 'على', t: 1.05 },
    { w: 'استضافة', t: 1.43 },
    { w: 'هذه', t: 2.08 },
    { w: 'الفعالية،', t: 2.51 },
  ],
  [
    { w: 'وكل', t: 3.33 },
    { w: 'من', t: 3.49 },
    { w: 'ساهم', t: 3.55 },
    { w: 'وشارك', t: 4.05 },
    { w: 'فيها..', t: 4.91 },
  ],
  [
    { w: 'حظّاً', t: 5.77 },
    { w: 'موفّقاً', t: 6.03 },
    { w: 'جميعاً!', t: 6.54 },
  ],
];
const THANKS_SIGN = { who: { w: 'صديقكم', t: 7.69 }, name: { w: 'ربيع', t: 8.54 }, avatar: 8.88 };
const THANKS_DONE_T = 9.03;

function buildThanksSlide() {
  const lines = THANKS_LINES.map((toks) =>
    `<p class="tline">${toks.map((tok) => {
      const t = tok.t.toFixed(2);
      if (tok.logo) return `<span class="tw tw--logo" data-t="${t}"><img class="tline__logo" src="${ASSETS.afkar}" alt="وسام"></span>`;
      return `<span class="tw" data-t="${t}">${esc(tok.w)}</span>`;
    }).join('')}</p>`
  ).join('');

  const sign = `<p class="tline tline--sign"><span class="tw" data-t="${THANKS_SIGN.who.t.toFixed(2)}">${THANKS_SIGN.who.w}</span><span class="tw tw--name" data-t="${THANKS_SIGN.name.t.toFixed(2)}">${THANKS_SIGN.name.w}</span><span class="tw tline__avatar" data-t="${THANKS_SIGN.avatar.toFixed(2)}" data-quiet><img src="${ASSETS.rabie}" alt=""></span></p>`;

  const el = document.createElement('section');
  el.className = 'slide slide--thanks';
  el.setAttribute('aria-label', 'الختام');
  el.innerHTML = `
    <div class="thanks-full">
      <img class="thanks-full__bg" src="${ASSETS.closing}" alt="" decoding="async">
      <div class="thanks-full__light" aria-hidden="true"></div>
      <div class="thanks-full__inner">
        <h2 class="thanks-full__title">شكرًا</h2>
        <div class="thanks-full__narration">
          ${lines}
          ${sign}
        </div>
      </div>
      ${fullscreenBtnHTML()}
    </div>
    <audio preload="auto" src="${ASSETS.audio}"></audio>`;

  bindFullscreenButton(el);
  const audio = $('audio', el);
  const narration = $('.thanks-full__narration', el);
  const tokens = $$('.tw', el).map((node) => ({
    el: node,
    t: parseFloat(node.dataset.t) || 0,
    quiet: node.hasAttribute('data-quiet'),
  }));
  const words = tokens.filter((k) => !k.quiet);

  let destroyed = false;
  let raf = 0;
  let usingAudio = false;
  let t0 = performance.now();

  function paint(t) {
    let activeIdx = -1;
    for (let i = 0; i < words.length; i++) if (t >= words[i].t) activeIdx = i;
    words.forEach((k, i) => {
      k.el.classList.toggle('is-on', i <= activeIdx);
      k.el.classList.toggle('is-active', i === activeIdx);
    });
    tokens.forEach((k) => { if (k.quiet) k.el.classList.toggle('is-on', t >= k.t); });
    narration.classList.toggle('is-done', t >= THANKS_DONE_T);
  }

  function tick() {
    if (destroyed) return;
    const t = usingAudio ? audio.currentTime : (performance.now() - t0) / 1000;
    paint(t);
    raf = requestAnimationFrame(tick);
  }

  function tryPlay() {
    if (destroyed) return;
    try {
      const p = audio.play();
      if (p && p.then) p.then(() => { if (!destroyed) usingAudio = true; }).catch(() => {});
      else usingAudio = true;
    } catch (e) {}
  }

  function retry() {
    if (!destroyed && !usingAudio) tryPlay();
  }

  audio.addEventListener('play', () => { usingAudio = true; });
  audio.addEventListener('ended', () => { usingAudio = true; paint(audio.currentTime); });

  el._ctrl = {
    play() {
      usingAudio = false;
      t0 = performance.now();
      paint(-1);
      try { audio.currentTime = 0; } catch (e) {}
      window.addEventListener('pointerdown', retry, { passive: true });
      window.addEventListener('keydown', retry);
      tryPlay();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
      try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (e) {}
    },
  };
  return el;
}

function buildSlide(index) {
  const def = SLIDES[index];
  if (def.type === 'title') return buildTitleSlide();
  if (def.type === 'explain') return buildExplainSlide();
  if (def.type === 'watch') return buildWatchOutSlide();
  if (def.type === 'question') return buildQuestionSlide(def);
  if (def.type === 'answer') return buildAnswerSlide(def);
  return buildThanksSlide();
}

/* ============================================================
   محرّك التنقّل الصافي (مع انتقال الدخول عبر فجوة حرف الطاء)
   ============================================================ */
const app = $('#app');
const deck = $('#deck');
const announcer = $('#announcer');

let cur = -1;
let activeEl = null;
let transition = null;
let drag = null;

function announce(text) {
  announcer.textContent = '';
  requestAnimationFrame(() => { announcer.textContent = text; });
}

function disposeEl(el) {
  if (!el) return;
  if (el._ctrl && el._ctrl.destroy) el._ctrl.destroy();
  if (el.parentNode) el.parentNode.removeChild(el);
}

function settleTransition() {
  if (!transition) return;
  const t = transition;
  transition = null;
  t.anims.forEach((a) => { try { a.cancel(); } catch (e) {} });
  if (t.incoming) t.incoming.style.zIndex = '';
  disposeEl(t.old);
}

function goTo(target, opts = {}) {
  target = clamp(target, 0, LAST_INDEX);
  if (target === cur) return;
  const prevIdx = cur;
  const dir = opts.dir != null ? opts.dir : (target > cur ? 1 : -1);
  const instant = !!opts.instant || REDUCED;
  const prevEl = activeEl;

  settleTransition();
  cur = target;

  const nextEl = buildSlide(target);
  deck.appendChild(nextEl);
  activeEl = nextEl;
  app.dataset.type = SLIDES[target].type;

  if (nextEl._ctrl && nextEl._ctrl.play) nextEl._ctrl.play();

  const def = SLIDES[target];
  if (def.type === 'question') announce(`السؤال ${ar(def.entry.id)}: ${def.entry.question}`);
  else if (def.type === 'answer') announce(`إجابة السؤال ${ar(def.entry.id)}: ${def.entry.answer}`);
  else if (def.type === 'explain') announce('فكرة المسابقة');
  else if (def.type === 'watch') announce('إنتبه');
  else if (def.type === 'thanks') announce('شكرًا');

  if (!prevEl || instant) {
    disposeEl(prevEl);
    return;
  }

  // دخول الكاميرا عبر فجوة حرف الطاء: من الصفحة الأولى للثانية، ومن كل سؤال إلى جوابه
  function runTaaPortal(worldEl, taaEl, photoEl) {
    if (!worldEl || !taaEl) return false;
    const hole = findTaaHoleOrigin(taaEl);
    const worldRect = worldEl.getBoundingClientRect();
    const taaRect = taaEl.getBoundingClientRect();
    const ox = taaRect.left + hole.x - worldRect.left;
    const oy = taaRect.top + hole.y - worldRect.top;

    if (photoEl) {
      const curTransform = getComputedStyle(photoEl).transform;
      photoEl.style.animation = 'none';
      photoEl.style.transform = curTransform;
    }

    worldEl.style.willChange = 'transform, opacity';
    worldEl.style.transformOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
    prevEl.style.zIndex = '2';
    nextEl.style.zIndex = '1';

    const anims = [];
    anims.push(worldEl.animate([
      { transform: 'scale(1)', opacity: 1 },
      { transform: 'scale(1.6)', opacity: 1, offset: 0.24 },
      { transform: 'scale(16)', opacity: 1, offset: 0.62 },
      { transform: 'scale(54)', opacity: 0 },
    ], { duration: 900, easing: 'cubic-bezier(0.55, 0, 0.2, 1)', fill: 'both' }));

    const inAnim = nextEl.animate([
      { transform: 'scale(0.95)', opacity: 0.08 },
      { transform: 'scale(0.97)', opacity: 0.48, offset: 0.45 },
      { transform: 'scale(1)', opacity: 1 },
    ], { duration: 900, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
    anims.push(inAnim);

    transition = { anims, old: prevEl, incoming: nextEl };
    inAnim.finished.then(() => {
      if (!transition || transition.incoming !== nextEl) return;
      transition = null;
      anims.forEach((a) => { try { a.cancel(); } catch (e) {} });
      nextEl.style.zIndex = '';
      disposeEl(prevEl);
    }).catch(() => {});
    return true;
  }

  if (prevIdx === 0 && target === 1) {
    if (runTaaPortal($('.hero-full', prevEl), $('.hero-full__title', prevEl), $('.hero-full__photo', prevEl))) return;
  }

  if (SLIDES[prevIdx] && SLIDES[prevIdx].type === 'question' && SLIDES[target] && SLIDES[target].type === 'answer') {
    if (prevEl._ctrl && prevEl._ctrl.settle) prevEl._ctrl.settle();
    const qWorld = $('[data-q-cam]', prevEl) || $('.q-layout', prevEl);
    const qPron = $('[data-q-pronoun]', prevEl);
    if (runTaaPortal(qWorld, qPron, null)) return;
  }

  const dist = Math.min(140, Math.max(46, window.innerWidth * 0.1));
  nextEl.style.zIndex = '2';
  prevEl.style.zIndex = '1';

  const inAnim = nextEl.animate([
    { transform: `translate3d(${dir * dist}px, 0, 0)`, opacity: 0 },
    { opacity: 1, offset: 0.6 },
    { transform: 'translate3d(0, 0, 0)', opacity: 1 },
  ], { duration: 500, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', fill: 'both' });

  const outFrames = opts.fromShift != null
    ? [
        { transform: `translate3d(${opts.fromShift.toFixed(1)}px, 0, 0)`, opacity: opts.fromOp != null ? opts.fromOp : 1 },
        { transform: `translate3d(${(opts.fromShift - dir * dist).toFixed(1)}px, 0, 0)`, opacity: 0 },
      ]
    : [
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        { transform: `translate3d(${-dir * dist * 0.72}px, 0, 0)`, opacity: 0 },
      ];

  const outAnim = prevEl.animate(outFrames, { duration: 340, easing: 'cubic-bezier(0.4, 0, 0.8, 0.3)', fill: 'both' });

  transition = { anims: [inAnim, outAnim], old: prevEl, incoming: nextEl };
  inAnim.finished.then(() => {
    if (!transition || transition.incoming !== nextEl) return;
    transition = null;
    try { inAnim.cancel(); outAnim.cancel(); } catch (e) {}
    nextEl.style.zIndex = '';
    disposeEl(prevEl);
  }).catch(() => {});
}

const unlock = () => sound.ensure();
window.addEventListener('pointerdown', unlock, { passive: true });
window.addEventListener('keydown', unlock);

window.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const k = e.key;
  const onBtn = e.target && e.target.closest && e.target.closest('button');
  if ((k === ' ' || k === 'Enter') && onBtn) return;
  if (k === 'ArrowLeft' || k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'Enter') {
    e.preventDefault();
    goTo(cur + 1, { dir: 1 });
  } else if (k === 'ArrowRight' || k === 'ArrowUp' || k === 'PageUp') {
    e.preventDefault();
    goTo(cur - 1, { dir: -1 });
  } else if (k === 'Home') {
    e.preventDefault();
    goTo(0, { dir: -1 });
  } else if (k === 'End') {
    e.preventDefault();
    goTo(LAST_INDEX, { dir: 1 });
  }
});

deck.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' || transition || !activeEl) return;
  if (e.target && e.target.closest && e.target.closest('button')) return;
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, axis: null, t0: performance.now() };
});

deck.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x0;
  const dy = e.clientY - drag.y0;
  if (!drag.axis) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (Math.abs(dx) > Math.abs(dy) * 1.2) {
      drag.axis = 'x';
      try { deck.setPointerCapture(e.pointerId); } catch (err) {}
    } else {
      drag.axis = 'y';
      return;
    }
  }
  if (drag.axis !== 'x') return;
  if (e.cancelable) e.preventDefault();
  drag.dx = dx;
  const shift = clamp(dx, -window.innerWidth * 0.28, window.innerWidth * 0.28) * 0.4;
  activeEl.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
  activeEl.style.opacity = (1 - Math.min(0.28, Math.abs(shift) / 480)).toFixed(3);
}, { passive: false });

function finishDrag(e, cancelled) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (d.axis !== 'x' || !activeEl) return;
  const shift = clamp(d.dx, -window.innerWidth * 0.28, window.innerWidth * 0.28) * 0.4;
  const op = 1 - Math.min(0.28, Math.abs(shift) / 480);
  const dur = performance.now() - d.t0;
  const threshold = Math.max(44, Math.min(90, window.innerWidth * 0.065));
  const commit = !cancelled && (Math.abs(d.dx) > threshold || (Math.abs(d.dx) > 26 && dur < 240));
  const target = cur + (d.dx < 0 ? 1 : -1);

  activeEl.style.transform = '';
  activeEl.style.opacity = '';

  if (commit && target >= 0 && target <= LAST_INDEX) {
    goTo(target, { dir: d.dx < 0 ? 1 : -1, fromShift: shift, fromOp: op });
    return;
  }
  activeEl.animate([
    { transform: `translate3d(${shift.toFixed(1)}px, 0, 0)`, opacity: op },
    { transform: 'translate3d(0, 0, 0)', opacity: 1 },
  ], { duration: 220, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' });
}

deck.addEventListener('pointerup', (e) => finishDrag(e, false));
deck.addEventListener('pointercancel', (e) => finishDrag(e, true));

goTo(0, { instant: true });

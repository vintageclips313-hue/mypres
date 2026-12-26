/* ============================================================
   العمليات الحسابية ← رموز الرياضيات
   عرض تفاعلي مزدوج صافي بملف HTML واحد
   التنقّل: الأسهم / Space / Enter على الكمبيوتر · السحب على الآيباد والجوال
   ============================================================ */
const DATA = window.__DATA__;
const ASSETS = window.__ASSETS__;
const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

const app = $('#app');
const deck = $('#deck');
const announcer = $('#announcer');
const glitchVeil = $('#glitchVeil');
const lightBgImg = $('#lightBgImg');
if (lightBgImg && ASSETS.paperBg) lightBgImg.src = ASSETS.paperBg;

/* ============================================================
   محرك الصوت المدمج (Web Audio API) — مكمل للتسجيل الصوتي المرفق
   ============================================================ */
class MathSound {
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
      this.master.gain.value = 0.62;
      this.master.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (e) {
      this.ctx = null;
    }
  }

  tone(freq, delay, dur, vol, type = 'sine', slideTo = null) {
    this.ensure();
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  tick(urgent = false) {
    this.tone(urgent ? 980 : 620, 0, 0.06, urgent ? 0.075 : 0.032, urgent ? 'triangle' : 'sine');
  }

  glitchDrop() {
    this.tone(240, 0, 0.14, 0.075, 'sawtooth', 82);
    this.tone(540, 0.05, 0.12, 0.045, 'square', 180);
    this.tone(128, 0.16, 0.45, 0.085, 'triangle', 46);
  }

  voiceCue() {
    this.tone(330, 0, 0.22, 0.042, 'sine', 440);
    this.tone(440, 0.2, 0.26, 0.042, 'sine', 523.25);
  }

  camPulse() {
    this.tone(293.66, 0, 0.42, 0.022, 'sine');
    this.tone(440, 0.05, 0.48, 0.018, 'triangle');
  }

  reveal() {
    this.tone(261.63, 0, 0.9, 0.034, 'sine');
    this.tone(329.63, 0.07, 0.9, 0.034, 'triangle');
    this.tone(392.0, 0.14, 0.95, 0.038, 'triangle');
    this.tone(523.25, 0.22, 1.0, 0.03, 'sine');
  }
}

const sound = new MathSound();

/* ============================================================
   خلفية الرموز الرياضية المنسابة (عالم الهكرز الأزرق الراقي)
   ============================================================ */
(function initSymbolRain() {
  const cv = $('#symRain');
  if (!cv || REDUCED) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const glyphs = ['∑', '∫', 'π', '∞', '√', 'Δ', 'θ', '≠', '≈', '≤', '≥', '∈', '∅', '∂', '∇', '∏', '∀', '∃', '⊥', '∥', '≡', '∝', '∮', '⊕', '⊗', 'ℝ', 'ℂ', '0', '1'];
  let w = 0, h = 0, cols = [];
  const step = 42;
  let running = false;
  let raf = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = window.innerWidth;
    h = window.innerHeight;
    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.max(12, Math.floor(w / step));
    cols = Array.from({ length: n }, (_, i) => ({
      x: i * step + step * 0.5,
      y: Math.random() * h,
      speed: 16 + Math.random() * 24,
      char: glyphs[Math.floor(Math.random() * glyphs.length)],
      alpha: 0.06 + Math.random() * 0.19,
      size: 13 + Math.floor(Math.random() * 11),
      flipAt: Math.random() * 90,
      ticks: 0,
    }));
  }

  let last = performance.now();
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    ctx.fillStyle = 'rgba(4, 11, 24, 0.13)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const c of cols) {
      c.y += c.speed * dt;
      c.ticks++;
      if (c.ticks > c.flipAt) {
        c.char = glyphs[Math.floor(Math.random() * glyphs.length)];
        c.ticks = 0;
        c.flipAt = 38 + Math.random() * 82;
      }
      if (c.y > h + 30) {
        c.y = -24;
        c.speed = 16 + Math.random() * 24;
        c.alpha = 0.06 + Math.random() * 0.19;
      }
      ctx.font = `${c.size}px "Cambria Math", "STIX Two Math", "DejaVu Serif", serif`;
      ctx.fillStyle = `rgba(56, 189, 248, ${c.alpha.toFixed(3)})`;
      ctx.fillText(c.char, c.x, c.y);
    }

    raf = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();

  window.__setRainActive = (on) => {
    if (on === running) return;
    running = on;
    if (running) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, w, h);
    }
  };
})();

/* ============================================================
   ملء الشاشة (الصفحة الأولى والأخيرة فقط)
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

function fullscreenBtnHTML(variant = 'dark') {
  const on = isFullscreen();
  return `
    <button type="button" class="fs-btn fs-btn--${variant}${on ? ' is-fs' : ''}" data-fs-btn aria-pressed="${on ? 'true' : 'false'}" aria-label="${on ? 'خروج من ملء الشاشة' : 'ملء الشاشة'}">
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

function splitWordsHTML(text, cls = '') {
  return String(text).split(/\s+/).filter(Boolean)
    .map((w) => `<span class="kword ${cls}">${esc(w)}</span>`)
    .join(' ');
}

function animateWords(container, delayStart = 0, stepMs = 110) {
  const ws = $$('.kword', container);
  const timers = [];
  ws.forEach((w, i) => {
    const id = setTimeout(() => w.classList.add('is-on'), delayStart + i * stepMs);
    timers.push(id);
  });
  return timers;
}

function fireGlitch() {
  if (!glitchVeil || REDUCED) return;
  glitchVeil.classList.remove('is-fire');
  void glitchVeil.offsetWidth;
  glitchVeil.classList.add('is-fire');
}

function setAct(act) {
  app.dataset.act = act;
  if (window.__setRainActive) window.__setRainActive(act === 'dark');
}

/* ============================================================
   بناء الشرائح (35 سؤالاً: 5 سهلة ثم 30 مبعثرة عشوائياً)
   ============================================================ */
const SLIDES = [
  { type: 'fake-title', act: 'light' },
  { type: 'fake-explain', act: 'light' },
  { type: 'trap', act: 'light' },
  { type: 'real-title', act: 'dark' },
  { type: 'real-explain', act: 'dark' },
];

DATA.questions.forEach((entry) => {
  SLIDES.push({ type: 'question', act: 'dark', entry });
  SLIDES.push({ type: 'answer', act: 'dark', entry });
});

SLIDES.push({ type: 'wisdom', act: 'dark' });
SLIDES.push({ type: 'closing', act: 'dark' });

const LAST_INDEX = SLIDES.length - 1;

/* ============================================================
   ١. الصفحة الأولى — العمليات الحسابية
   ============================================================ */
function buildFakeTitleSlide() {
  const el = document.createElement('section');
  el.className = 'slide slide--fake-title';
  el.setAttribute('aria-label', DATA.fakeTitle);
  el.innerHTML = `
    <div class="fake-hero">
      <div class="fake-hero__copy">
        <h1 class="fake-hero__title anim" style="--d:.12s">${esc(DATA.fakeTitle)}</h1>
        <p class="fake-hero__sub anim" style="--d:.3s">${esc(DATA.fakeSubtitle)}</p>
      </div>
      <div class="corner-credit anim" style="--d:.44s">
        <img class="corner-credit__avatar" src="${ASSETS.rabie}" alt="">
        <span class="corner-credit__user">${esc(DATA.creditHandle)}</span>
      </div>
      ${fullscreenBtnHTML('light')}
    </div>`;
  bindFullscreenButton(el);
  return el;
}

/* ============================================================
   ٢. الصفحة الثانية — جد الناتج + مثال ترتيب العمليات
   ============================================================ */
function buildFakeExplainSlide() {
  const d = DATA.fakeDemo;
  const el = document.createElement('section');
  el.className = 'slide slide--fake-explain';
  el.setAttribute('aria-label', DATA.fakeExplainTitle);
  el.innerHTML = `
    <div class="explain-grid">
      <div class="explain-grid__copy">
        <h2 class="explain-grid__title anim" style="--d:.08s">${esc(DATA.fakeExplainTitle)}</h2>
        <p class="explain-grid__text anim" style="--d:.22s">${esc(DATA.fakeExplainText)}</p>
      </div>
      <div class="eq-card anim" style="--d:.18s">
        <span class="eq-card__kicker">مثال</span>
        <div class="eq-card__expr">${esc(d.expr)}</div>
        <div class="eq-card__steps">
          <div class="eq-step" data-step="1">${esc(d.step1)}</div>
          <div class="eq-step eq-step--final" data-step="2">${esc(d.step2)}</div>
        </div>
      </div>
    </div>`;

  const s1 = $('[data-step="1"]', el);
  const s2 = $('[data-step="2"]', el);
  const timers = [];
  let destroyed = false;

  el._ctrl = {
    play() {
      timers.forEach(clearTimeout);
      timers.length = 0;
      if (REDUCED) {
        s1.classList.add('is-on');
        s2.classList.add('is-on');
        return;
      }
      const cycle = () => {
        if (destroyed) return;
        s1.classList.remove('is-on');
        s2.classList.remove('is-on');
        timers.push(setTimeout(() => { if (!destroyed) s1.classList.add('is-on'); }, 900));
        timers.push(setTimeout(() => { if (!destroyed) s2.classList.add('is-on'); }, 1900));
        timers.push(setTimeout(cycle, 5400));
      };
      cycle();
    },
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
    },
  };
  return el;
}

/* ============================================================
   محرّك الانسياب الحبري السلس — بدون تقطّع ميكانيكي أو مؤشر كمبيوتر
   ============================================================ */
function smoothStepFluid(a, b, x) {
  const k = clamp((x - a) / Math.max(0.0001, b - a), 0, 1);
  return k * k * (3 - 2 * k);
}

function buildFluidUnits(words, fallbackEnd = null) {
  const units = [];
  for (let i = 0; i < words.length; i++) {
    const tok = words[i];
    const nextT = (i + 1 < words.length)
      ? words[i + 1].t
      : (fallbackEnd != null ? fallbackEnd : tok.t + Math.max(0.45, tok.w.length * 0.08));
    const dur = clamp((nextT - tok.t) * 1.08, 0.42, 0.92);
    units.push({
      w: tok.w,
      t: tok.t,
      dur,
      hl: !!tok.hl,
    });
  }
  return units;
}

function mountFluidLine(container, units, hlClass = 'prank-hl') {
  container.textContent = '';
  const items = units.map((u, idx) => {
    const span = document.createElement('span');
    span.className = 'flow-word' + (u.hl ? ' ' + hlClass : '');
    span.textContent = u.w;
    container.appendChild(span);
    if (idx < units.length - 1) {
      container.appendChild(document.createTextNode(' '));
    }
    return {
      el: span,
      t: u.t,
      dur: u.dur,
      hl: u.hl,
      state: -1, // 0 = مخفي، 1 = قيد الانسياب، 2 = مكتمل ومستقر
    };
  });

  const last = items[items.length - 1];
  return {
    el: container,
    startT: items.length ? items[0].t : 0,
    endT: last ? last.t + last.dur : 0,
    update(t) {
      let any = false;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const el = it.el;
        if (t <= it.t) {
          if (it.state !== 0) {
            it.state = 0;
            el.style.opacity = '0';
            el.style.transform = 'translate3d(0, 10px, 0) scale(0.975)';
            el.style.filter = 'blur(4.2px)';
            el.style.maskImage = '';
            el.style.webkitMaskImage = '';
          }
          continue;
        }
        any = true;
        if (t >= it.t + it.dur) {
          if (it.state !== 2) {
            it.state = 2;
            el.style.opacity = '1';
            el.style.transform = '';
            el.style.filter = '';
            el.style.maskImage = '';
            el.style.webkitMaskImage = '';
          }
          continue;
        }
        it.state = 1;
        const u = (t - it.t) / it.dur;
        const e = 1 - Math.pow(1 - u, 2.75);
        const op = smoothStepFluid(0, 0.56, u);
        const dy = (1 - e) * 10;
        const sc = 0.975 + 0.025 * e;
        const bl = (1 - smoothStepFluid(0, 0.84, u)) * 4.2;

        el.style.opacity = op.toFixed(3);
        el.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
        el.style.filter = bl > 0.04 ? `blur(${bl.toFixed(2)}px)` : '';

        // قناع انسياب حبري مائل بزاوية القلم العربي (252 درجة من اليمين لليسار)
        const solid = (-44 + e * 154).toFixed(1);
        const fade = (parseFloat(solid) + 44).toFixed(1);
        const ang = it.hl ? '0deg' : '252deg';
        const mask = `linear-gradient(${ang}, #000 0%, #000 ${solid}%, transparent ${fade}%, transparent 100%)`;
        el.style.maskImage = mask;
        el.style.webkitMaskImage = mask;
      }
      return any;
    },
  };
}

/* ============================================================
   ٣. الصفحة الثالثة — السؤال الوهمي + عداد 20 ثانية + كتابة حيّة حرفاً بحرف مع الصوت السعودي
   ============================================================ */
function buildTrapSlide() {
  const fq = DATA.fakeQuestion;
  const totalSec = fq.seconds || 20;
  const R = 54;
  const C = 2 * Math.PI * R;

  const el = document.createElement('section');
  el.className = 'slide slide--trap';
  el.setAttribute('aria-label', 'السؤال الأول');
  el.innerHTML = `
    <div class="trap-stage">
      <div class="trap-quiz" data-trap-quiz>
        <div class="trap-meta anim" style="--d:.06s">
          <span class="trap-meta__label">السؤال</span>
          <span class="trap-meta__num">${fq.number}</span>
        </div>
        <h2 class="trap-expr anim" style="--d:.16s">${esc(fq.expr)}</h2>
        <div class="timer-wrap anim" style="--d:.28s">
          <button type="button" class="timer-ring-btn" data-timer-btn aria-label="العداد التنازلي — اضغط للتوقف المؤقت أو المتابعة">
            <svg class="timer-svg" viewBox="0 0 128 128" aria-hidden="true">
              <circle class="timer-track" cx="64" cy="64" r="${R}"/>
              <circle class="timer-arc" data-timer-arc cx="64" cy="64" r="${R}" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="0"/>
            </svg>
            <span class="timer-num" data-timer-num>${totalSec}</span>
          </button>
          <button type="button" class="timer-skip" data-timer-skip>تخطي العداد</button>
        </div>
      </div>

      <div class="prank-reveal" data-prank-reveal aria-live="polite"></div>
    </div>
    <audio preload="auto" src="${ASSETS.prankVoice}" data-prank-audio></audio>`;

  const quizEl = $('[data-trap-quiz]', el);
  const prankEl = $('[data-prank-reveal]', el);
  const audio = $('[data-prank-audio]', el);
  const arcEl = $('[data-timer-arc]', el);
  const numEl = $('[data-timer-num]', el);
  const timerBtn = $('[data-timer-btn]', el);
  const skipBtn = $('[data-timer-skip]', el);

  const typedLines = DATA.prankLines.map((ln, idx) => {
    const p = document.createElement('p');
    p.className = `prank-line${ln.cls ? ' ' + ln.cls : ''}`;
    prankEl.appendChild(p);
    const nextStart = (idx + 1 < DATA.prankLines.length && DATA.prankLines[idx + 1].words.length)
      ? DATA.prankLines[idx + 1].words[0].t
      : DATA.prankDoneT;
    const units = buildFluidUnits(ln.words, nextStart);
    return mountFluidLine(p, units, 'prank-hl');
  });

  let destroyed = false;
  let revealed = false;
  let paused = false;
  let raf = 0;
  let prankRaf = 0;
  let remaining = totalSec * 1000;
  let lastTick = 0;
  let lastSecShown = totalSec;
  let usingAudio = false;
  let t0 = 0;
  const timers = [];

  function paintTimer(ms) {
    const frac = clamp(ms / (totalSec * 1000), 0, 1);
    arcEl.setAttribute('stroke-dashoffset', (C * (1 - frac)).toFixed(2));
    const sec = Math.max(0, Math.ceil(ms / 1000));
    if (sec !== lastSecShown) {
      lastSecShown = sec;
      numEl.textContent = String(sec);
      timerBtn.classList.toggle('is-urgent', sec <= 5 && sec > 0);
      if (sec > 0 && sec <= 5) sound.tick(true);
      else if (sec > 5 && sec < totalSec) sound.tick(false);
    }
  }

  function paintPrank(t) {
    typedLines.forEach((ln) => ln.update(t));
    prankEl.classList.toggle('is-done', t >= DATA.prankDoneT);
  }

  function prankLoop() {
    if (destroyed) return;
    const t = usingAudio ? audio.currentTime : (performance.now() - t0) / 1000;
    paintPrank(t);
    prankRaf = requestAnimationFrame(prankLoop);
  }

  function tryPlayPrankVoice() {
    if (destroyed || !audio) return;
    try {
      const p = audio.play();
      if (p && p.then) p.then(() => { if (!destroyed) usingAudio = true; }).catch(() => {});
      else usingAudio = true;
    } catch (e) {}
  }

  function retryVoice() {
    if (!destroyed && revealed && !usingAudio) tryPlayPrankVoice();
  }

  audio.addEventListener('play', () => { usingAudio = true; });
  audio.addEventListener('ended', () => { usingAudio = true; paintPrank(DATA.prankDoneT + 1); });

  function triggerPrank() {
    if (revealed || destroyed) return;
    revealed = true;
    cancelAnimationFrame(raf);
    paintTimer(0);

    quizEl.classList.add('is-shaking');
    sound.glitchDrop();
    fireGlitch();

    timers.push(setTimeout(() => {
      if (destroyed) return;
      setAct('dark');
      quizEl.classList.add('is-gone');
      prankEl.classList.add('is-on');
      announcer.textContent = 'شايفك يا اللي كتبت 35. فعاليتنا اليوم أبعد من الجمع والطرح، نبي اليوم نعلمكم رموز الرياضيات منجد ونرجعكم الصف العاشر واللي يغلط يا ويله.';

      usingAudio = false;
      t0 = performance.now();
      paintPrank(0);
      try { audio.currentTime = 0; } catch (e) {}
      window.addEventListener('pointerdown', retryVoice, { passive: true });
      window.addEventListener('keydown', retryVoice);
      tryPlayPrankVoice();
      cancelAnimationFrame(prankRaf);
      prankRaf = requestAnimationFrame(prankLoop);
    }, 340));
  }

  function loop(now) {
    if (destroyed || revealed) return;
    if (!paused) {
      const dt = now - lastTick;
      remaining = Math.max(0, remaining - dt);
      paintTimer(remaining);
      if (remaining <= 0) {
        triggerPrank();
        return;
      }
    }
    lastTick = now;
    raf = requestAnimationFrame(loop);
  }

  timerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (revealed) return;
    paused = !paused;
    timerBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    lastTick = performance.now();
  });

  skipBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerPrank();
  });

  el._ctrl = {
    play() {
      remaining = totalSec * 1000;
      lastSecShown = totalSec;
      paused = false;
      revealed = false;
      lastTick = performance.now();
      paintTimer(remaining);
      if (REDUCED) {
        numEl.textContent = '0';
        setAct('dark');
        quizEl.classList.add('is-gone');
        prankEl.classList.add('is-on');
        paintPrank(DATA.prankDoneT + 1);
        return;
      }
      raf = requestAnimationFrame(loop);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(prankRaf);
      timers.forEach(clearTimeout);
      window.removeEventListener('pointerdown', retryVoice);
      window.removeEventListener('keydown', retryVoice);
      try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (e) {}
    },
  };
  return el;
}

/* ============================================================
   ٤. العنوان الحقيقي — رموز الرياضيات
   ============================================================ */
function buildRealTitleSlide() {
  const el = document.createElement('section');
  el.className = 'slide slide--real-title';
  el.setAttribute('aria-label', DATA.realTitle);
  el.innerHTML = `
    <div class="real-hero">
      <img class="real-hero__bg" src="${ASSETS.heroReal}" alt="" decoding="async">
      <div class="real-hero__veil" aria-hidden="true"></div>
      <div class="real-hero__copy">
        <h1 class="real-hero__title" data-kblock>${splitWordsHTML(DATA.realTitle)}</h1>
        <p class="real-hero__sub anim" style="--d:.56s">${esc(DATA.realSubtitle)}</p>
      </div>
    </div>`;

  const timers = [];
  el._ctrl = {
    play() {
      timers.push(...animateWords($('[data-kblock]', el), 120, 190));
    },
    destroy() {
      timers.forEach(clearTimeout);
    },
  };
  return el;
}

/* ============================================================
   ٥. الصفحة الخامسة — فكرة الفعالية الحقيقية والمطلوب
   ============================================================ */
function buildRealExplainSlide() {
  const d = DATA.realDemo;
  const el = document.createElement('section');
  el.className = 'slide slide--real-explain';
  el.setAttribute('aria-label', DATA.realExplainTitle);
  el.innerHTML = `
    <div class="intro-stage">
      <div class="real-explain is-on" data-real-explain>
        <div class="real-explain__copy">
          <h2 class="real-explain__title anim" style="--d:.08s">${esc(DATA.realExplainTitle)}</h2>
          <p class="real-explain__text anim" style="--d:.24s">${esc(DATA.realExplainText)}</p>
        </div>
        <div class="demo-panel anim" style="--d:.22s">
          <span class="demo-panel__label">مثال</span>
          <div class="demo-panel__sym">${esc(d.symbol)}</div>
          <div class="demo-panel__ans" data-demo-ans>${esc(d.answer)}</div>
          <div class="demo-panel__ex" data-demo-ex>${esc(d.example)}</div>
        </div>
      </div>
    </div>`;

  const ansEl = $('[data-demo-ans]', el);
  const exEl = $('[data-demo-ex]', el);

  let destroyed = false;
  const timers = [];

  el._ctrl = {
    play() {
      announcer.textContent = DATA.realExplainTitle + ': ' + DATA.realExplainText;
      if (REDUCED) {
        ansEl.classList.add('is-on');
        exEl.classList.add('is-on');
        return;
      }
      const demoLoop = () => {
        if (destroyed) return;
        ansEl.classList.remove('is-on');
        exEl.classList.remove('is-on');
        timers.push(setTimeout(() => { if (!destroyed) ansEl.classList.add('is-on'); }, 950));
        timers.push(setTimeout(() => { if (!destroyed) exEl.classList.add('is-on'); }, 1500));
        timers.push(setTimeout(demoLoop, 5000));
      };
      demoLoop();
    },
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
    },
  };
  return el;
}

/* ============================================================
   ٦. شريحة السؤال — بلا مستويات، حركة كاميرا سينمائية + إطار هندسي مرسوم بـ SVG
   ============================================================ */
function buildQuestionSlide(def) {
  const e = def.entry;
  const isWide = [...e.symbol].length > 1;
  const el = document.createElement('section');
  el.className = 'slide slide--question';
  el.setAttribute('aria-label', `السؤال ${e.id}`);
  el.innerHTML = `
    <div class="q-cam" data-q-cam>
      <div class="q-layout">
        <header class="q-top">
          <div class="folio" data-q-num>
            <span class="folio__label">السؤال</span>
            <span class="folio__num">${e.id}</span>
          </div>
        </header>

        <div class="q-center">
          <h2 class="q-prompt" data-q-prompt>${splitWordsHTML(e.prompt)}</h2>
          <div class="sym-reticle" data-q-sym>
            <svg class="sym-reticle__svg" viewBox="0 0 320 300" aria-hidden="true">
              <circle class="reticle-ring" cx="160" cy="150" r="134"/>
              <circle class="reticle-ring reticle-ring--inner" cx="160" cy="150" r="102"/>
              <path class="reticle-bracket" d="M22 62 L22 22 L62 22"/>
              <path class="reticle-bracket" d="M258 22 L298 22 L298 62"/>
              <path class="reticle-bracket" d="M22 238 L22 278 L62 278"/>
              <path class="reticle-bracket" d="M258 278 L298 278 L298 238"/>
            </svg>
            <span class="sym-glyph${isWide ? ' sym-glyph--wide' : ''}" data-sym-glyph>${esc(e.symbol)}</span>
          </div>
        </div>

        <div class="q-spacer" aria-hidden="true"></div>
      </div>
    </div>`;

  const cam = $('[data-q-cam]', el);
  const numEl = $('[data-q-num]', el);
  const promptEl = $('[data-q-prompt]', el);
  const symEl = $('[data-q-sym]', el);

  const timers = [];
  const activeAnims = [];
  let destroyed = false;
  let settled = false;

  const clearCam = () => {
    timers.forEach(clearTimeout);
    timers.length = 0;
    activeAnims.forEach((a) => { try { a.cancel(); } catch (err) {} });
    activeAnims.length = 0;
  };

  function revealAllInstant() {
    [numEl, promptEl, symEl].forEach((n) => {
      if (!n) return;
      n.style.opacity = '1';
      n.style.transition = '';
    });
    symEl.classList.add('is-drawn');
    $$('.kword', promptEl).forEach((w) => w.classList.add('is-on'));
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
    return `translate3d(${(vx - cx * s).toFixed(1)}px, ${(vy - cy * s).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
  }

  function fadeIn(node, dur = 400) {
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

    [numEl, promptEl, symEl].forEach((n) => {
      if (n) n.style.opacity = '0';
    });

    const start = () => {
      if (destroyed || settled) return;
      cam.style.transform = 'none';
      cam.style.willChange = 'transform';
      sound.camPulse();

      const stops = [
        { node: numEl, tf: camTarget(numEl, 2.25), move: 0, hold: 640 },
        { node: promptEl, tf: camTarget(promptEl, 1.48), move: 680, hold: 780, isPrompt: true },
        { node: symEl, tf: camTarget(symEl, 1.54), move: 680, hold: 960, isSym: true },
      ];

      let t = 0;
      let curTf = stops[0].tf;
      cam.style.transform = curTf;

      stops.forEach((st, idx) => {
        if (idx === 0) {
          timers.push(setTimeout(() => {
            if (!destroyed && !settled) fadeIn(st.node, 380);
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
              if (destroyed || settled) return;
              if (st.isPrompt) {
                st.node.style.opacity = '1';
                timers.push(...animateWords(st.node, 0, 95));
              } else {
                fadeIn(st.node, 440);
                if (st.isSym) st.node.classList.add('is-drawn');
              }
            }, Math.round(st.move * 0.4)));
          }, startMove));
          curTf = st.tf;
          t += st.move + st.hold;
        }
      });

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
   ٧. شريحة الإجابة — موجة ضوئية متسعة + كشف سلس متصل للحروف
   ============================================================ */
function buildAnswerSlide(def) {
  const e = def.entry;
  const el = document.createElement('section');
  el.className = 'slide slide--answer';
  el.setAttribute('aria-label', `إجابة السؤال ${e.id}`);
  el.innerHTML = `
    <div class="q-layout">
      <header class="q-top">
        <div class="folio">
          <span class="folio__label">السؤال</span>
          <span class="folio__num">${e.id}</span>
        </div>
      </header>

      <div class="a-center">
        <div class="a-sym-stage">
          <span class="a-shockwave" data-a-wave aria-hidden="true"></span>
          <div class="a-sym" data-a-sym>${esc(e.symbol)}</div>
        </div>
        <div class="a-word-wrap">
          <h2 class="a-word" data-a-word>${esc(e.answer)}</h2>
        </div>
        <p class="a-explain" data-a-explain>${esc(e.explanation)}</p>
        ${e.example ? `<div class="a-example" data-a-ex>${esc(e.example)}</div>` : ''}
      </div>

      <div class="q-spacer" aria-hidden="true"></div>
    </div>`;

  const waveEl = $('[data-a-wave]', el);
  const symEl = $('[data-a-sym]', el);
  const wordEl = $('[data-a-word]', el);
  const expEl = $('[data-a-explain]', el);
  const exEl = $('[data-a-ex]', el);
  const timers = [];
  let destroyed = false;

  el._ctrl = {
    play() {
      if (REDUCED) {
        [symEl, wordEl, expEl, exEl].forEach((n) => { if (n) n.classList.add('is-on'); });
        return;
      }
      timers.push(setTimeout(() => {
        if (destroyed) return;
        symEl.classList.add('is-on');
        waveEl.classList.add('is-on');
      }, 110));
      timers.push(setTimeout(() => {
        if (destroyed) return;
        wordEl.classList.add('is-on');
        sound.reveal();
      }, 400));
      timers.push(setTimeout(() => { if (!destroyed) expEl.classList.add('is-on'); }, 840));
      if (exEl) timers.push(setTimeout(() => { if (!destroyed) exEl.classList.add('is-on'); }, 1080));
    },
    destroy() {
      destroyed = true;
      timers.forEach(clearTimeout);
    },
  };
  return el;
}

/* ============================================================
   ٧ب. صفحة الحكمة والحديث — فيلم أنميشن سينمائي احترافي بالكود 60fps + كتابة حيّة حرفاً بحرف بخط ثمانية
   ============================================================ */
function buildWisdomSlide() {
  const w = DATA.wisdom;
  const el = document.createElement('section');
  el.className = 'slide slide--wisdom';
  el.setAttribute('aria-label', 'خاطرة وحديث نبوي');
  el.innerHTML = `
    <div class="wisdom-stage" data-w-stage>
      <canvas class="wisdom-film" data-w-film aria-hidden="true"></canvas>
      <div class="wisdom-copy-zone" data-w-copy aria-live="polite"></div>
    </div>
    <audio preload="auto" src="${ASSETS.wisdomVoice}" data-w-audio></audio>`;

  const stageEl = $('[data-w-stage]', el);
  const canvas = $('[data-w-film]', el);
  const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
  const copyZone = $('[data-w-copy]', el);
  const audio = $('[data-w-audio]', el);

  // تحميل مخطوطة «محمد رسول الله» المزهرة المرفقة لاستخدامها في مشهد الرسول ﷺ
  const prophetImg = new Image();
  let prophetImgReady = false;
  prophetImg.onload = () => { prophetImgReady = true; };
  if (ASSETS.wisdomProphet) prophetImg.src = ASSETS.wisdomProphet;

  // بناء طبقات الكتابة الحيّة حرفاً بحرف بخط ثمانية (بدون أي خطوط أو زخرفة تحت النص)
  const captionControllers = w.captions.map((cap) => {
    const cls = cap.hadith
      ? 'wisdom-caption wisdom-caption--hadith'
      : cap.scene === 'prophet'
        ? 'wisdom-caption wisdom-caption--prophet'
        : 'wisdom-caption';
    const wrap = document.createElement('div');
    wrap.className = cls;
    copyZone.appendChild(wrap);

    const phases = (cap.phases || []).map((ph) => {
      const phDiv = document.createElement('div');
      phDiv.className = 'wisdom-phase';
      wrap.appendChild(phDiv);

      const lineCtrls = (ph.lines || []).map((lineTokens, li) => {
        const p = document.createElement('p');
        p.className = 'tw-line';
        phDiv.appendChild(p);
        const nextLineStart = (li + 1 < ph.lines.length && ph.lines[li + 1].length)
          ? ph.lines[li + 1][0].t
          : Math.min(ph.end, (cap.hadith ? 36.9 : ph.end));
        const units = buildFluidUnits(lineTokens, nextLineStart);
        return mountFluidLine(p, units);
      });

      return { start: ph.start, end: ph.end, el: phDiv, lines: lineCtrls };
    });

    return { start: cap.start, end: cap.end, hadith: !!cap.hadith, el: wrap, phases };
  });

  /* ============================================================
     أدوات مساعدة للرسم السينمائي والحساب العكسي (2-Bone IK)
     ============================================================ */
  const smooth = (a, b, x) => {
    const k = clamp((x - a) / Math.max(0.0001, b - a), 0, 1);
    return k * k * (3 - 2 * k);
  };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const lerp = (a, b, k) => a + (b - a) * k;
  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  // حل حركة مفصل الكوع طبيعياً (Inverse Kinematics)
  function solveIK(ax, ay, bx, by, L1, L2, flip = 1) {
    const dx = bx - ax;
    const dy = by - ay;
    const rawD = Math.hypot(dx, dy);
    const d = clamp(rawD, Math.abs(L1 - L2) + 0.001, L1 + L2 - 0.001);
    const ang = Math.atan2(dy, dx);
    const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const elbowAng = ang + flip * Math.acos(cosA);
    return {
      ex: ax + Math.cos(elbowAng) * L1,
      ey: ay + Math.sin(elbowAng) * L1,
      hx: rawD > L1 + L2 ? ax + (dx / rawD) * (L1 + L2 - 0.001) : bx,
      hy: rawD > L1 + L2 ? ay + (dy / rawD) * (L1 + L2 - 0.001) : by,
    };
  }

  function roundRect(x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  // خامة حبيبات فيلمية خفيفة جداً لإعطاء عمق سينمائي حقيقي بسرعة 60fps
  let grainPattern = null;
  if (ctx) {
    try {
      const gc = document.createElement('canvas');
      gc.width = 128;
      gc.height = 128;
      const gctx = gc.getContext('2d');
      const img = gctx.createImageData(128, 128);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(hash(i * 0.13) * 255);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 10;
      }
      gctx.putImageData(img, 0, 0);
      grainPattern = ctx.createPattern(gc, 'repeat');
    } catch (e) {}
  }

  // بيانات عشوائية ثابتة (حتمية بدون اهتزاز) لجميع المؤثرات البيئية
  const stars = Array.from({ length: 96 }, (_, i) => ({
    x: hash(i * 1.7 + 3),
    y: hash(i * 2.3 + 11) * 0.88,
    r: 0.6 + hash(i * 3.1 + 7) * 1.5,
    ph: hash(i * 4.9) * Math.PI * 2,
    col: i % 9 === 0 ? '254, 240, 138' : i % 3 === 0 ? '186, 230, 253' : '240, 249, 255',
  }));

  const dustMotes = Array.from({ length: 42 }, (_, i) => ({
    x: hash(i * 5.7 + 1),
    y: hash(i * 8.3 + 2),
    r: 1.0 + hash(i * 2.9 + 5) * 2.4,
    sp: 0.008 + hash(i * 4.1 + 9) * 0.018,
    ph: hash(i * 6.7) * Math.PI * 2,
  }));

  const petals = Array.from({ length: 28 }, (_, i) => ({
    x: hash(i * 9.3 + 4),
    y: hash(i * 3.7 + 8),
    r: 4.5 + hash(i * 7.1 + 1) * 8.5,
    sp: 0.045 + hash(i * 2.1 + 6) * 0.065,
    drift: 0.018 + hash(i * 5.3 + 3) * 0.032,
    rot: hash(i * 6.1) * Math.PI * 2,
    vrot: (hash(i * 4.7) - 0.5) * 1.7,
    flipSp: 1.1 + hash(i * 2.7) * 1.8,
    ph: hash(i * 8.9) * Math.PI * 2,
    leaf: i % 4 === 0,
    col: i % 4 === 0 ? '#7fa582' : i % 3 === 0 ? '#f0a6c3' : '#fbd7e4',
  }));

  const rainDrops = Array.from({ length: 92 }, (_, i) => ({
    x: hash(i * 4.3 + 19),
    y: hash(i * 6.9 + 23),
    layer: i % 3, // 0 بعيد، 1 وسط، 2 قريب سريع
    len: 0.035 + (i % 3) * 0.025 + hash(i * 2.2) * 0.02,
    sp: 0.62 + (i % 3) * 0.34 + hash(i * 5.1) * 0.2,
    a: 0.08 + (i % 3) * 0.075,
  }));

  const soilClods = Array.from({ length: 28 }, (_, i) => ({
    vx: (hash(i * 3.3 + 1) - 0.5) * 1.65,
    vy: -0.45 - hash(i * 5.5 + 2) * 0.9,
    r: 2.0 + hash(i * 7.7 + 3) * 4.2,
    delay: hash(i * 2.9 + 4) * 0.65,
    col: i % 3 === 0 ? '#4b3b2d' : i % 2 === 0 ? '#36291f' : '#65503d',
  }));

  // شعيرات لحية وشارب دقيقة موزّعة تشريحياً حول الفك والذقن والشفة العليا
  const beardStubble = Array.from({ length: 170 }, (_, i) => {
    const u = (hash(i * 2.13 + 7) - 0.5) * 2; // -1 إلى 1
    const v = hash(i * 4.31 + 3); // 0 أعلى الخد -> 1 أسفل الذقن
    const ang = (Math.PI * 0.1) + (Math.PI * 0.8) * (u * 0.5 + 0.5);
    const rx = 43.5 + hash(i * 1.7) * 5.5;
    const ry = 46 + hash(i * 3.1) * 7.5;
    const x = Math.cos(ang) * rx * (0.64 + v * 0.36);
    const y = 8 + Math.sin(ang) * ry * (0.48 + v * 0.56);
    return {
      x,
      y,
      len: 2.2 + v * 3.4,
      ang: Math.atan2(y - 8, x) * 0.32 + Math.PI * 0.5,
      a: (0.28 + v * 0.36) * (0.65 + 0.35 * hash(i * 6.7)),
      w: 0.65 + v * 0.45,
    };
  });

  const mustacheHairs = Array.from({ length: 42 }, (_, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    const k = Math.floor(i / 2) / 20; // 0 قرب المنتصف -> 1 طرف الشارب
    const x = side * (2.5 + k * 17.5);
    const y = 21.8 + k * k * 4.2 + (hash(i * 3.7) - 0.5) * 1.4;
    return {
      x,
      y,
      dx: side * (2.8 + hash(i * 2.1) * 1.4),
      dy: 2.4 + k * 1.5,
      a: 0.42 + (1 - k * 0.35) * 0.38,
    };
  });

  // قارات مبسطة وأنيقة فوق الكرة الأرضية الهولوغرافية
  const worldBlobs = [
    // أفريقيا والجزيرة العربية
    [[0.02, -0.05], [0.16, -0.06], [0.22, 0.08], [0.16, 0.25], [0.06, 0.42], [-0.02, 0.28], [-0.08, 0.08]],
    [[0.18, -0.14], [0.34, -0.10], [0.38, 0.02], [0.26, 0.08], [0.18, 0.02]],
    // أوروبا وآسيا
    [[-0.08, -0.34], [0.12, -0.44], [0.42, -0.42], [0.68, -0.26], [0.58, -0.04], [0.36, -0.12], [0.16, -0.18], [-0.04, -0.18]],
    // الأمريكتان
    [[-0.68, -0.36], [-0.46, -0.44], [-0.36, -0.20], [-0.44, -0.02], [-0.56, -0.06], [-0.66, -0.20]],
    [[-0.48, 0.04], [-0.32, 0.12], [-0.30, 0.36], [-0.42, 0.50], [-0.48, 0.26]],
    // أستراليا
    [[0.58, 0.24], [0.76, 0.22], [0.78, 0.38], [0.60, 0.40]],
  ];

  const mathSyms = ['∑', 'π', '∫', '∞', '√', 'Δ'];
  const hobbyIcons = ['gear', 'pad', 'note', 'brush'];

  /* ============================================================
     رسم النظارات الطبية الفاخرة (إطار تيتانيوم/هافانا + عدسات مضادة للانعكاس + أذرع)
     ============================================================ */
  function drawGlassesShape(cx, cy, s, opts = {}) {
    const glintProg = opts.glint != null ? opts.glint : -1;
    const frameCol = opts.frameCol || '#141926';
    const innerRim = opts.innerRim || 'rgba(130, 92, 54, 0.55)';
    const showArms = opts.showArms !== false;
    const armPerspective = opts.armPerspective || 0; // 0 مرتداة، 1 مرفوعة باليد
    const lensW = 19.5 * s;
    const lensH = 16.5 * s;
    const gap = 12 * s;

    ctx.save();
    ctx.translate(cx, cy);

    // ظل ناعم خفيف على الخد والأنف عند ارتدائها
    if (opts.castShadow) {
      ctx.save();
      ctx.fillStyle = 'rgba(28, 16, 10, 0.22)';
      [-1, 1].forEach((dir) => {
        const lx = dir * (lensW + gap * 0.5);
        ctx.beginPath();
        ctx.ellipse(lx + 1.5 * s, 5.2 * s, lensW * 0.96, lensH * 0.88, dir * 0.04, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    // أذرع النظارة الجانبية
    if (showArms) {
      ctx.strokeStyle = frameCol;
      ctx.lineWidth = Math.max(1.8, 3.0 * s);
      ctx.lineCap = 'round';
      [-1, 1].forEach((dir) => {
        const hx = dir * (lensW * 2 + gap * 0.5);
        ctx.beginPath();
        ctx.moveTo(hx, -2.5 * s);
        if (armPerspective > 0.1) {
          ctx.lineTo(hx + dir * 4 * s, -12 * s - armPerspective * 18 * s);
        } else {
          ctx.lineTo(hx + dir * 10 * s, -1.5 * s);
        }
        ctx.stroke();
      });
    }

    // العدستان (شكل بانتو عصري أنيق)
    [-1, 1].forEach((dir) => {
      const lx = dir * (lensW + gap * 0.5);
      const drawLensPath = () => {
        ctx.beginPath();
        ctx.moveTo(lx - lensW, -3.5 * s);
        ctx.bezierCurveTo(lx - lensW, -lensH * 1.12, lx + lensW, -lensH * 1.12, lx + lensW, -3.5 * s);
        ctx.bezierCurveTo(lx + lensW * 0.98, lensH * 1.18, lx - lensW * 0.98, lensH * 1.18, lx - lensW, -3.5 * s);
        ctx.closePath();
      };

      // طبقة زجاجية بانعكاس أزرق-زمردي رقيق
      const lGrad = ctx.createLinearGradient(lx - lensW, -lensH, lx + lensW, lensH);
      lGrad.addColorStop(0, 'rgba(186, 230, 253, 0.22)');
      lGrad.addColorStop(0.55, 'rgba(224, 242, 254, 0.06)');
      lGrad.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
      drawLensPath();
      ctx.fillStyle = lGrad;
      ctx.fill();

      // ومضة ضوئية مزدوجة حادة عابرة على العدسة
      if (glintProg >= 0 && glintProg <= 1) {
        ctx.save();
        drawLensPath();
        ctx.clip();
        const gx = lx - lensW * 1.8 + glintProg * lensW * 3.6;
        const gGrad = ctx.createLinearGradient(gx - 12 * s, -lensH, gx + 12 * s, lensH);
        gGrad.addColorStop(0, 'rgba(255,255,255,0)');
        gGrad.addColorStop(0.32, 'rgba(255,255,255,0.68)');
        gGrad.addColorStop(0.48, 'rgba(255,255,255,0.08)');
        gGrad.addColorStop(0.66, 'rgba(224,242,254,0.85)');
        gGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gGrad;
        ctx.fillRect(lx - lensW * 1.2, -lensH * 1.2, lensW * 2.4, lensH * 2.4);
        ctx.restore();
      } else {
        // انعكاس استوديو هادئ طبيعي
        ctx.save();
        drawLensPath();
        ctx.clip();
        ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
        ctx.beginPath();
        ctx.ellipse(lx - lensW * 0.44, -lensH * 0.44, lensW * 0.34, lensH * 0.16, -0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // الإطار المزدوج (داخلي دافئ + خارجي داكن لامع)
      drawLensPath();
      ctx.strokeStyle = innerRim;
      ctx.lineWidth = Math.max(1.8, 4.4 * s);
      ctx.stroke();

      drawLensPath();
      ctx.strokeStyle = frameCol;
      ctx.lineWidth = Math.max(1.8, 3.1 * s);
      ctx.stroke();

      // مسمار مفصلي ذهبي/فضي صغير في الزاوية الخارجية
      const pinX = lx + dir * (lensW + 1.2 * s);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(pinX, -4.5 * s, 2.2 * s, 1.1 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // وسادة أنف شفافة صغيرة
      ctx.fillStyle = 'rgba(226, 232, 240, 0.5)';
      ctx.beginPath();
      ctx.ellipse(lx - dir * (lensW - 2.6 * s), 0.5 * s, 1.8 * s, 3.4 * s, dir * -0.25, 0, Math.PI * 2);
      ctx.fill();
    });

    // الجسر الأوسط المقوس
    ctx.strokeStyle = frameCol;
    ctx.lineWidth = Math.max(1.8, 3.3 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-gap * 0.54, -4.2 * s);
    ctx.quadraticCurveTo(0, -8.5 * s, gap * 0.54, -4.2 * s);
    ctx.stroke();

    // لمعة معدنية دقيقة فوق الجسر
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
    ctx.lineWidth = Math.max(0.8, 1.2 * s);
    ctx.beginPath();
    ctx.moveTo(-gap * 0.32, -6.2 * s);
    ctx.quadraticCurveTo(0, -8.1 * s, gap * 0.32, -6.2 * s);
    ctx.stroke();

    ctx.restore();
  }

  /* ============================================================
     رسم اليد والذراع بأسلوب فني مصقول وانسيابي دون مفاصل متقطعة
     ============================================================ */
  function drawGracefulHand(x, y, s, pose = 'holdGlasses', dir = 1, rot = 0, opts = {}) {
    const skinLit = opts.skinLit || '#e8bc96';
    const skinBase = opts.skinBase || '#d59c72';
    const skinShade = opts.skinShade || '#b2774f';
    const dirtTint = opts.dirt || 0;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    const pg = ctx.createLinearGradient(-dir * 12 * s, -12 * s, dir * 12 * s, 14 * s);
    pg.addColorStop(0, skinLit);
    pg.addColorStop(0.55, skinBase);
    pg.addColorStop(1, skinShade);
    ctx.fillStyle = pg;

    if (pose === 'holdGlasses') {
      // كف أملس أنيق يمسك طرف النظارة بإصبعين رقيقين دون حواف حادة
      ctx.beginPath();
      ctx.moveTo(dir * -6 * s, 15 * s);
      ctx.bezierCurveTo(dir * -11 * s, 5 * s, dir * -10 * s, -7 * s, dir * -2 * s, -13 * s);
      ctx.quadraticCurveTo(dir * 5 * s, -17 * s, dir * 10 * s, -8 * s);
      ctx.bezierCurveTo(dir * 12 * s, -2 * s, dir * 9 * s, 10 * s, dir * 5 * s, 16 * s);
      ctx.closePath();
      ctx.fill();

      // السبابة المنسابة نحو إطار النظارة
      ctx.fillStyle = skinLit;
      ctx.beginPath();
      ctx.moveTo(dir * -1 * s, -10 * s);
      ctx.quadraticCurveTo(dir * -11 * s, -16 * s, dir * -17 * s, -10 * s);
      ctx.quadraticCurveTo(dir * -13 * s, -4 * s, dir * -3 * s, -4 * s);
      ctx.closePath();
      ctx.fill();

      // إبهام ناعم يسند من الداخل
      ctx.fillStyle = skinBase;
      ctx.beginPath();
      ctx.moveTo(dir * -5 * s, 4 * s);
      ctx.quadraticCurveTo(dir * -14 * s, 1 * s, dir * -14 * s, -4 * s);
      ctx.quadraticCurveTo(dir * -8 * s, -5 * s, dir * -2 * s, 2 * s);
      ctx.closePath();
      ctx.fill();

      // خط ثنية خفيف وحيد داخل الكف
      ctx.strokeStyle = 'rgba(116, 68, 42, 0.25)';
      ctx.lineWidth = Math.max(0.8, 1.2 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dir * -1 * s, 3 * s);
      ctx.quadraticCurveTo(dir * 3 * s, -1 * s, dir * 5 * s, -6 * s);
      ctx.stroke();
    } else if (pose === 'cupSapling') {
      // كف حنون مجمّع يحتضن قاعدة الفسيلة بانسيابية موحدة
      ctx.beginPath();
      ctx.moveTo(dir * -8 * s, 16 * s);
      ctx.bezierCurveTo(dir * -13 * s, 5 * s, dir * -12 * s, -9 * s, dir * -2 * s, -15 * s);
      ctx.bezierCurveTo(dir * 8 * s, -19 * s, dir * 16 * s, -11 * s, dir * 14 * s, 1 * s);
      ctx.bezierCurveTo(dir * 13 * s, 10 * s, dir * 8 * s, 16 * s, dir * 3 * s, 17 * s);
      ctx.closePath();
      ctx.fill();

      // كتلة أصابع متحدة منحنية حول الساق (بدون صناديق أو أظافر متقطعة)
      ctx.fillStyle = skinLit;
      ctx.beginPath();
      ctx.moveTo(dir * -2 * s, -12 * s);
      ctx.bezierCurveTo(dir * -11 * s, -16 * s, dir * -19 * s, -8 * s, dir * -16 * s, 2 * s);
      ctx.bezierCurveTo(dir * -12 * s, 6 * s, dir * -5 * s, 3 * s, dir * -2 * s, -3 * s);
      ctx.closePath();
      ctx.fill();

      // خطان رقيقان يوحِيان بتقوس الأصابع برقة
      ctx.strokeStyle = 'rgba(116, 68, 42, 0.26)';
      ctx.lineWidth = Math.max(0.8, 1.15 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dir * -7 * s, -8 * s);
      ctx.quadraticCurveTo(dir * -12 * s, -6 * s, dir * -14 * s, -2 * s);
      ctx.moveTo(dir * -6 * s, -2 * s);
      ctx.quadraticCurveTo(dir * -11 * s, 0, dir * -13 * s, 3 * s);
      ctx.stroke();
    } else {
      // 'pressSoil': كف مفرود هادئ يضغط التربة برفق حول الجذور
      ctx.beginPath();
      ctx.moveTo(dir * -9 * s, 13 * s);
      ctx.bezierCurveTo(dir * -14 * s, 4 * s, dir * -14 * s, -7 * s, dir * -4 * s, -12 * s);
      ctx.bezierCurveTo(dir * 7 * s, -15 * s, dir * 16 * s, -7 * s, dir * 14 * s, 4 * s);
      ctx.bezierCurveTo(dir * 12 * s, 11 * s, dir * 6 * s, 14 * s, dir * 1 * s, 14 * s);
      ctx.closePath();
      ctx.fill();

      // امتداد الأصابع المترابطة نحو التربة
      ctx.fillStyle = skinLit;
      ctx.beginPath();
      ctx.moveTo(dir * -5 * s, -9 * s);
      ctx.quadraticCurveTo(dir * -15 * s, -13 * s, dir * -18 * s, -4 * s);
      ctx.quadraticCurveTo(dir * -13 * s, 3 * s, dir * -4 * s, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(116, 68, 42, 0.24)';
      ctx.lineWidth = Math.max(0.8, 1.15 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dir * -8 * s, -5 * s);
      ctx.quadraticCurveTo(dir * -13 * s, -4 * s, dir * -15 * s, -1 * s);
      ctx.stroke();
    }

    // أثر ترابي رقيق للغاية عند ملامسة الأرض
    if (dirtTint > 0.02) {
      ctx.fillStyle = `rgba(68, 47, 32, ${(0.34 * dirtTint).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(dir * -5 * s, -4 * s, 8.5 * s, 4.5 * s, dir * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // رسم ذراع تشريحية بموضع كوع طبيعي مباشر (يتدلى لأسفل دون انقلابات)
  function drawGracefulArm(sx, sy, ex, ey, hx, hy, s, pose, dir, handRot, opts = {}) {
    const sleeveCol = opts.sleeveCol || '#132a4e';
    const sleeveDark = opts.sleeveDark || '#0a1930';
    const rimCol = opts.rimCol || 'rgba(125, 211, 252, 0.30)';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // ظل/جسم الكم الخارجي
    ctx.strokeStyle = sleeveDark;
    ctx.lineWidth = Math.max(12, 26 * s);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.stroke();

    // سطح القماش الأملس
    ctx.strokeStyle = sleeveCol;
    ctx.lineWidth = Math.max(10, 21 * s);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(ex, ey, hx, hy);
    ctx.stroke();

    // إضاءة حافة خفيفة على طول الذراع
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = Math.max(0.9, 1.6 * s);
    ctx.beginPath();
    ctx.moveTo(sx + dir * 4 * s, sy - 5 * s);
    ctx.quadraticCurveTo(ex + dir * 4 * s, ey - 3 * s, hx + dir * 2.5 * s, hy - 2.5 * s);
    ctx.stroke();

    // ثنية قماش ناعمة عند الكوع
    const wristAng = Math.atan2(hy - ey, hx - ex);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(wristAng);
    ctx.strokeStyle = 'rgba(4, 10, 22, 0.36)';
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(-3 * s, -6.5 * s);
    ctx.quadraticCurveTo(2 * s, 0, -3 * s, 6.5 * s);
    ctx.stroke();
    ctx.restore();

    // سوار الكنزة الصوفية متصل بسلاسة بالمعصم
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(wristAng);
    ctx.fillStyle = '#264163';
    roundRect(-9 * s, -8.5 * s, 9 * s, 17 * s, 3.5 * s);
    ctx.fill();
    ctx.restore();

    drawGracefulHand(hx, hy, s, pose, dir, handRot, opts);
    ctx.restore();
  }

  /* ============================================================
     الشخصية الموحدة فائقة التفاصيل (بورتريه واقعي متكامل بنفس الملامح في كل المشاهد)
     ============================================================ */
  function drawCharacter(cx, cy, s, opts = {}) {
    const t = opts.t || 0;
    const wind = opts.wind || 0;
    const breath = Math.sin(t * 2.05) * 2.8 * s;
    const headBob = Math.sin(t * 1.4 + 0.5) * 2.0 * s;
    const blinkCycle = t % 4.3;
    const blink = (blinkCycle > 4.14 || (blinkCycle > 4.24 && blinkCycle < 4.28)) ? 0.08 : 1;
    const headTilt = opts.headTilt || 0;
    const lookX = opts.lookX || 0;
    const lookY = opts.lookY || 0;
    const smile = opts.smile != null ? opts.smile : 0.65;
    const browRaise = opts.browRaise || 0;
    const rimCol = opts.rimCol || 'rgba(125, 211, 252, 0.58)';
    const warmRim = opts.warmRim || 'rgba(253, 224, 71, 0.28)';
    const flash = opts.lightningFlash || 0;
    const lean = opts.lean || 0;
    const yaw = opts.yaw || 0;

    ctx.save();
    ctx.translate(cx, cy + breath);
    if (lean) {
      ctx.translate(0, 145 * s);
      ctx.rotate(lean);
      ctx.translate(0, -145 * s);
    }

    // ——— المعطف الكحلي الصوفي المفصّل والكنزة ذات الياقة العالية ———
    ctx.save();
    const coatFlap = wind * (14 + Math.sin(t * 9.8) * 7.5) * s;
    const coatGrad = ctx.createLinearGradient(-115 * s, 60 * s, 118 * s, 275 * s);
    coatGrad.addColorStop(0, '#102446');
    coatGrad.addColorStop(0.45, '#19345f');
    coatGrad.addColorStop(0.85, '#0e1f3b');
    coatGrad.addColorStop(1, '#071124');
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.moveTo(-104 * s, 98 * s);
    ctx.quadraticCurveTo(-128 * s - coatFlap * 0.4, 160 * s, -120 * s - coatFlap, 272 * s);
    ctx.lineTo(124 * s - coatFlap * 0.35, 272 * s);
    ctx.quadraticCurveTo(128 * s, 160 * s, 104 * s, 98 * s);
    ctx.quadraticCurveTo(60 * s, 72 * s, 0, 70 * s);
    ctx.quadraticCurveTo(-60 * s, 72 * s, -104 * s, 98 * s);
    ctx.closePath();
    ctx.fill();

    // تظليل ثنيات الكتف والصدر
    ctx.strokeStyle = 'rgba(4, 10, 22, 0.45)';
    ctx.lineWidth = Math.max(1.2, 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(-98 * s, 106 * s);
    ctx.quadraticCurveTo(-82 * s, 148 * s, -88 * s - coatFlap * 0.25, 212 * s);
    ctx.moveTo(98 * s, 106 * s);
    ctx.quadraticCurveTo(82 * s, 148 * s, 88 * s - coatFlap * 0.15, 212 * s);
    ctx.stroke();

    // جيب الصدر (Welt Pocket)
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(46 * s, 162 * s);
    ctx.lineTo(80 * s, 167 * s);
    ctx.stroke();

    // إضاءة حواف الكتفين السينمائية + وميض برق إن وجد
    ctx.strokeStyle = flash > 0.05 ? `rgba(224, 242, 254, ${(0.55 + flash * 0.45).toFixed(2)})` : rimCol;
    ctx.lineWidth = Math.max(1.6, 2.8 * s);
    ctx.beginPath();
    ctx.moveTo(-108 * s, 152 * s);
    ctx.quadraticCurveTo(-102 * s, 94 * s, -36 * s, 75 * s);
    ctx.stroke();
    ctx.strokeStyle = warmRim;
    ctx.lineWidth = Math.max(1.2, 2.0 * s);
    ctx.beginPath();
    ctx.moveTo(36 * s, 75 * s);
    ctx.quadraticCurveTo(100 * s, 94 * s, 108 * s, 146 * s);
    ctx.stroke();

    // كنزة بياقة عالية محبوكة (Ribbed Turtleneck)
    const neckGrad = ctx.createLinearGradient(-34 * s, 46 * s, 34 * s, 160 * s);
    neckGrad.addColorStop(0, '#3e628b');
    neckGrad.addColorStop(0.55, '#254266');
    neckGrad.addColorStop(1, '#14263f');
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.moveTo(-36 * s, 68 * s);
    ctx.lineTo(36 * s, 68 * s);
    ctx.lineTo(29 * s, 198 * s);
    ctx.lineTo(-29 * s, 198 * s);
    ctx.closePath();
    ctx.fill();

    // خطوط الحياكة العمودية + طيات الياقة
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.11)';
    ctx.lineWidth = Math.max(0.8, 1.1 * s);
    for (let x = -24; x <= 24; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x * s, 74 * s);
      ctx.lineTo(x * 0.92 * s, 186 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(7, 16, 32, 0.42)';
    ctx.lineWidth = Math.max(1.1, 1.8 * s);
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-30 * s, (86 + k * 13) * s);
      ctx.quadraticCurveTo(0, (96 + k * 13) * s, 30 * s, (86 + k * 13) * s);
      ctx.stroke();
    }

    // ياقتا المعطف المزدوجتان بخياطة دقيقة
    [-1, 1].forEach((dir) => {
      ctx.fillStyle = '#0c1c36';
      ctx.beginPath();
      ctx.moveTo(dir * 34 * s, 71 * s);
      ctx.lineTo(dir * 62 * s, 114 * s);
      ctx.lineTo(dir * 45 * s, 128 * s);
      ctx.lineTo(dir * 52 * s, 146 * s);
      ctx.lineTo(dir * 12 * s, 206 * s);
      ctx.lineTo(dir * 24 * s, 76 * s);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.lineWidth = Math.max(0.9, 1.3 * s);
      ctx.beginPath();
      ctx.moveTo(dir * 58 * s, 115 * s);
      ctx.lineTo(dir * 15 * s, 198 * s);
      ctx.stroke();
    });
    ctx.restore();

    // ——— الرقبة بتفاصيل العضلات وظل الفك ———
    const throatGrad = ctx.createLinearGradient(-22 * s, 40 * s, 22 * s, 82 * s);
    throatGrad.addColorStop(0, '#c78c62');
    throatGrad.addColorStop(0.5, '#d49a6f');
    throatGrad.addColorStop(1, '#a96e47');
    ctx.fillStyle = throatGrad;
    ctx.beginPath();
    ctx.moveTo(-21 * s, 42 * s);
    ctx.lineTo(21 * s, 42 * s);
    ctx.quadraticCurveTo(25 * s, 68 * s, 32 * s, 78 * s);
    ctx.lineTo(-32 * s, 78 * s);
    ctx.quadraticCurveTo(-25 * s, 68 * s, -21 * s, 42 * s);
    ctx.closePath();
    ctx.fill();

    // ظل عضلتي الرقبة
    ctx.fillStyle = 'rgba(92, 48, 28, 0.24)';
    ctx.beginPath();
    ctx.moveTo(-19 * s, 48 * s);
    ctx.lineTo(-6 * s, 76 * s);
    ctx.lineTo(-22 * s, 76 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(19 * s, 48 * s);
    ctx.lineTo(6 * s, 76 * s);
    ctx.lineTo(22 * s, 76 * s);
    ctx.closePath();
    ctx.fill();

    // ظل الفك تحت الذقن
    ctx.fillStyle = 'rgba(54, 26, 14, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 50 * s, 22 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // ——— الرأس بتفاصيل بورتريه واقعية متكاملة ———
    ctx.save();
    ctx.translate(0, headBob);
    ctx.rotate(headTilt);

    // الأذنان بتفاصيل الصيوان والتجويف الداخلي (تتكيّفان مع التفاتة الرأس)
    [-1, 1].forEach((dir) => {
      if (yaw > 0.25 && dir === 1) return;
      ctx.save();
      const earX = (dir * 52.5 + yaw * 10) * s;
      ctx.translate(earX, -3 * s);
      ctx.rotate(dir * 0.08);
      if (yaw && dir === 1) ctx.scale(Math.max(0.35, 1 - yaw * 1.4), 1);
      ctx.fillStyle = dir === -1 ? '#cb9066' : '#b77b53';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5 * s, 16.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // تجويف الأذن الداخلي
      ctx.fillStyle = 'rgba(110, 58, 34, 0.38)';
      ctx.beginPath();
      ctx.ellipse(dir * -1 * s, 1 * s, 4.5 * s, 9.5 * s, dir * -0.1, 0, Math.PI * 2);
      ctx.fill();
      // حافة الأذن العليا
      ctx.strokeStyle = 'rgba(244, 206, 174, 0.35)';
      ctx.lineWidth = Math.max(0.8, 1.4 * s);
      ctx.beginPath();
      ctx.arc(dir * 1.5 * s, -2 * s, 6.8 * s, dir === -1 ? Math.PI * 0.65 : -Math.PI * 0.35, dir === -1 ? Math.PI * 1.45 : Math.PI * 0.45);
      ctx.stroke();
      ctx.restore();
    });

    // حدود الوجه الرجولية المتوازنة (جبين عريض، عظام وجنتين، فك محدّد، ذقن متوازن)
    const defineFacePath = () => {
      ctx.beginPath();
      ctx.moveTo(-49 * s, -24 * s);
      ctx.bezierCurveTo(-51 * s, -66 * s, -28 * s, -79 * s, 0, -79 * s);
      ctx.bezierCurveTo(28 * s, -79 * s, 51 * s, -66 * s, 49 * s, -24 * s);
      ctx.bezierCurveTo(49 * s, -2 * s, 46 * s, 18 * s, 35 * s, 35 * s);
      ctx.bezierCurveTo(24 * s, 50 * s, 12 * s, 57 * s, 0, 57.5 * s);
      ctx.bezierCurveTo(-12 * s, 57 * s, -24 * s, 50 * s, -35 * s, 35 * s);
      ctx.bezierCurveTo(-46 * s, 18 * s, -49 * s, -2 * s, -49 * s, -24 * s);
      ctx.closePath();
    };

    // تدرج البشرة الأساسية مع إضاءة دافئة يساراً وظل ناعم يميناً
    const faceGrad = ctx.createLinearGradient(-48 * s, -62 * s, 50 * s, 52 * s);
    faceGrad.addColorStop(0, '#eac09b');
    faceGrad.addColorStop(0.42, '#dca67b');
    faceGrad.addColorStop(0.78, '#c5895e');
    faceGrad.addColorStop(1, '#a96d46');
    defineFacePath();
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // تظليل تشريحي داخل قناع الوجه
    ctx.save();
    defineFacePath();
    ctx.clip();

    // إضاءة الجبين وعظمتي الوجنتين الدافئة
    const fhGlow = ctx.createRadialGradient(-10 * s, -46 * s, 4 * s, -4 * s, -44 * s, 42 * s);
    fhGlow.addColorStop(0, 'rgba(255, 232, 208, 0.34)');
    fhGlow.addColorStop(1, 'rgba(255, 232, 208, 0)');
    ctx.fillStyle = fhGlow;
    ctx.fillRect(-55 * s, -82 * s, 110 * s, 145 * s);

    [-27 * s, 27 * s].forEach((chx, idx) => {
      const ch = ctx.createRadialGradient(chx, 6 * s, 2 * s, chx, 8 * s, 22 * s);
      ch.addColorStop(0, idx === 0 ? 'rgba(232, 138, 108, 0.22)' : 'rgba(204, 112, 86, 0.16)');
      ch.addColorStop(1, 'rgba(204, 112, 86, 0)');
      ctx.fillStyle = ch;
      ctx.beginPath();
      ctx.arc(chx, 8 * s, 22 * s, 0, Math.PI * 2);
      ctx.fill();
    });

    // ظل لطيف تحت العينين وعلى جانبي الأنف لتعميق الملامح
    [-21 * s, 21 * s].forEach((ex) => {
      const es = ctx.createRadialGradient(ex, -7 * s, 4 * s, ex, -9 * s, 18 * s);
      es.addColorStop(0, 'rgba(116, 62, 38, 0.24)');
      es.addColorStop(1, 'rgba(116, 62, 38, 0)');
      ctx.fillStyle = es;
      ctx.beginPath();
      ctx.ellipse(ex, -9 * s, 18 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // لمسة ضوء حادة على الجانب المقابل للضوء أو عند وميض البرق
    if (flash > 0.05) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(flash * 0.24).toFixed(3)})`;
      ctx.fillRect(-55 * s, -82 * s, 110 * s, 145 * s);
    }

    // أساس لحية متدرّج ناعم (تحديد الفك)
    const beardFade = ctx.createLinearGradient(0, -2 * s, 0, 58 * s);
    beardFade.addColorStop(0, 'rgba(22, 20, 24, 0)');
    beardFade.addColorStop(0.32, 'rgba(24, 22, 26, 0.24)');
    beardFade.addColorStop(0.75, 'rgba(18, 17, 22, 0.56)');
    beardFade.addColorStop(1, 'rgba(12, 12, 16, 0.72)');
    ctx.fillStyle = beardFade;
    ctx.beginPath();
    ctx.moveTo(-48 * s, -8 * s);
    ctx.bezierCurveTo(-48 * s, 32 * s, -28 * s, 58 * s, 0, 58 * s);
    ctx.bezierCurveTo(28 * s, 58 * s, 48 * s, 32 * s, 48 * s, -8 * s);
    ctx.lineTo(42 * s, -4 * s);
    ctx.quadraticCurveTo(38 * s, 26 * s, 20 * s, 30 * s);
    ctx.quadraticCurveTo(0, 36 * s, -20 * s, 30 * s);
    ctx.quadraticCurveTo(-38 * s, 26 * s, -42 * s, -4 * s);
    ctx.closePath();
    ctx.fill();

    // شعيرات لحية حقيقية دقيقة (تحولها من ظل مسطح إلى لحية عربية مهندمة!)
    ctx.lineCap = 'round';
    beardStubble.forEach((st) => {
      ctx.strokeStyle = `rgba(18, 16, 20, ${st.a.toFixed(2)})`;
      ctx.lineWidth = Math.max(0.55, st.w * s);
      ctx.beginPath();
      ctx.moveTo(st.x * s, st.y * s);
      ctx.lineTo((st.x + Math.cos(st.ang) * st.len) * s, (st.y + Math.sin(st.ang) * st.len) * s);
      ctx.stroke();
    });

    // حافة إضاءة سينمائية رفيعة على خدّ الوجه
    ctx.strokeStyle = flash > 0.05 ? `rgba(224,242,254,${(flash * 0.85).toFixed(2)})` : 'rgba(186, 230, 253, 0.42)';
    ctx.lineWidth = Math.max(1.0, 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(-48 * s, -22 * s);
    ctx.bezierCurveTo(-48 * s, 14 * s, -34 * s, 38 * s, -16 * s, 50 * s);
    ctx.stroke();
    ctx.restore();

    // تدوير ملامح الوجه نحو اليمين عند النظر للفسيلة (منظور ثلاثي الأرباع طبيعي)
    ctx.save();
    if (yaw) {
      ctx.translate(yaw * 22 * s, 0);
      ctx.scale(1 - Math.abs(yaw) * 0.14, 1);
    }

    // ——— الأنف المنحوت (جسر + جانب مظلل + أرنبة + فتحتان + نثرة علوية) ———
    ctx.save();
    // ظل جانب الأنف الأيمن
    ctx.fillStyle = 'rgba(116, 66, 38, 0.24)';
    ctx.beginPath();
    ctx.moveTo(2 * s, -14 * s);
    ctx.quadraticCurveTo(9.5 * s, 0, 10.5 * s, 10.5 * s);
    ctx.quadraticCurveTo(5 * s, 14.5 * s, 0, 14 * s);
    ctx.lineTo(-1 * s, -12 * s);
    ctx.closePath();
    ctx.fill();

    // ظل صغير أسفل أرنبة الأنف
    ctx.fillStyle = 'rgba(84, 42, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 14.2 * s, 8.8 * s, 3.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // جناحا الأنف والفتحتان الطبيعيتان
    ctx.fillStyle = 'rgba(66, 30, 16, 0.56)';
    ctx.beginPath();
    ctx.ellipse(-5.2 * s, 13.4 * s, 2.8 * s, 1.5 * s, -0.22, 0, Math.PI * 2);
    ctx.ellipse(5.2 * s, 13.4 * s, 2.8 * s, 1.5 * s, 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(118, 66, 40, 0.48)';
    ctx.lineWidth = Math.max(0.8, 1.4 * s);
    ctx.beginPath();
    ctx.moveTo(-10.5 * s, 9.5 * s);
    ctx.quadraticCurveTo(-12.2 * s, 13.2 * s, -7.2 * s, 14.2 * s);
    ctx.moveTo(10.5 * s, 9.5 * s);
    ctx.quadraticCurveTo(12.2 * s, 13.2 * s, 7.2 * s, 14.2 * s);
    ctx.stroke();

    // لمعة جسر الأنف وأرنبته
    ctx.fillStyle = 'rgba(255, 232, 212, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-1.4 * s, -1 * s, 2.0 * s, 10.5 * s, -0.05, 0, Math.PI * 2);
    ctx.ellipse(-0.8 * s, 9.5 * s, 4.4 * s, 2.9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // تجويف بسيط فوق الشفة العليا (Philtrum)
    ctx.fillStyle = 'rgba(128, 76, 48, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 18.8 * s, 3.0 * s, 3.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ——— العيون المعبّرة فائقة التفاصيل (قزحية بنية عسلية + انعكاسان + رموش + جفن) ———
    [-21.5 * s, 21.5 * s].forEach((ex, sideIdx) => {
      const sideDir = sideIdx === 0 ? -1 : 1;
      const ey = -11 * s;
      ctx.save();
      ctx.translate(ex, ey);

      // ثنية الجفن العلوي
      ctx.strokeStyle = 'rgba(92, 48, 28, 0.48)';
      ctx.lineWidth = Math.max(0.8, 1.35 * s);
      ctx.beginPath();
      ctx.moveTo(-10.8 * s, -5.8 * s);
      ctx.quadraticCurveTo(0, -10.8 * s, 10.8 * s, -5.2 * s);
      ctx.stroke();

      ctx.save();
      ctx.scale(1, blink);

      // شكل العين اللوزي الطبيعي
      const eyePath = () => {
        ctx.beginPath();
        ctx.moveTo(-11.2 * s, 0.6 * s);
        ctx.bezierCurveTo(-5.5 * s, -7.8 * s, 5.5 * s, -7.8 * s, 11.2 * s, 0.6 * s);
        ctx.bezierCurveTo(5.8 * s, 6.4 * s, -5.8 * s, 6.4 * s, -11.2 * s, 0.6 * s);
        ctx.closePath();
      };

      eyePath();
      ctx.fillStyle = '#f2ede8';
      ctx.fill();

      ctx.save();
      eyePath();
      ctx.clip();

      // ظل الجفن العلوي فوق بياض العين
      const sclGrad = ctx.createLinearGradient(0, -7 * s, 0, 3 * s);
      sclGrad.addColorStop(0, 'rgba(110, 96, 90, 0.36)');
      sclGrad.addColorStop(1, 'rgba(110, 96, 90, 0)');
      ctx.fillStyle = sclGrad;
      ctx.fillRect(-13 * s, -8 * s, 26 * s, 12 * s);

      // زاوية الدمع الوردية الدقيقة
      ctx.fillStyle = 'rgba(196, 112, 104, 0.65)';
      ctx.beginPath();
      ctx.arc(-sideDir * 9.8 * s, 0.8 * s, 2.0 * s, 0, Math.PI * 2);
      ctx.fill();

      // القزحية (عسلي داكن بحلقة خارجية وألياف شعاعية)
      const ix = lookX * 3.4 * s;
      const iy = lookY * 2.2 * s;
      const ir = 5.4 * s;
      const irisGrad = ctx.createRadialGradient(ix, iy, ir * 0.2, ix, iy, ir);
      irisGrad.addColorStop(0, '#140c08');
      irisGrad.addColorStop(0.45, '#59371f');
      irisGrad.addColorStop(0.84, '#3d2415');
      irisGrad.addColorStop(1, '#1b1009');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.arc(ix, iy, ir, 0, Math.PI * 2);
      ctx.fill();

      // ألياف قزحية خفيفة
      ctx.strokeStyle = 'rgba(180, 128, 82, 0.32)';
      ctx.lineWidth = Math.max(0.45, 0.65 * s);
      for (let k = 0; k < 10; k++) {
        const ka = (k * Math.PI * 2) / 10;
        ctx.beginPath();
        ctx.moveTo(ix + Math.cos(ka) * ir * 0.36, iy + Math.sin(ka) * ir * 0.36);
        ctx.lineTo(ix + Math.cos(ka) * ir * 0.82, iy + Math.sin(ka) * ir * 0.82);
        ctx.stroke();
      }

      // البؤبؤ العميق
      ctx.fillStyle = '#09090d';
      ctx.beginPath();
      ctx.arc(ix, iy, ir * 0.44, 0, Math.PI * 2);
      ctx.fill();

      // لمعتا الإضاءة الحيتان في العين (Catchlights)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.arc(ix - 1.9 * s, iy - 1.9 * s, 1.55 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(186, 230, 253, 0.7)';
      ctx.beginPath();
      ctx.arc(ix + 1.8 * s, iy + 1.5 * s, 0.75 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // خط الرموش العلوي السميك والسفلي الرقيق
      ctx.strokeStyle = '#18141a';
      ctx.lineWidth = Math.max(1.4, 2.5 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11.4 * s, 0.4 * s);
      ctx.bezierCurveTo(-5.5 * s, -7.8 * s, 5.5 * s, -7.8 * s, 11.4 * s, 0.4 * s);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(42, 28, 22, 0.36)';
      ctx.lineWidth = Math.max(0.7, 1.0 * s);
      ctx.beginPath();
      ctx.moveTo(-9.5 * s, 1.8 * s);
      ctx.bezierCurveTo(-4 * s, 6.2 * s, 4 * s, 6.2 * s, 9.5 * s, 1.8 * s);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    });

    // ——— الحواجب المنحوتة بشعيرات مرسومة اتجاهياً ———
    [-1, 1].forEach((dir) => {
      ctx.save();
      const raise = browRaise * 4.5;
      ctx.fillStyle = '#19161d';
      ctx.beginPath();
      ctx.moveTo(dir * 8.5 * s, (-22.5 - raise * 0.45) * s);
      ctx.quadraticCurveTo(dir * 22 * s, (-30.5 - raise) * s, dir * 36 * s, (-24.5 - raise * 0.65) * s);
      ctx.quadraticCurveTo(dir * 24 * s, (-24.5 - raise * 0.7) * s, dir * 8.5 * s, (-19.2 - raise * 0.35) * s);
      ctx.closePath();
      ctx.fill();

      // شعيرات حاجب دقيقة
      ctx.strokeStyle = 'rgba(10, 9, 14, 0.65)';
      ctx.lineWidth = Math.max(0.65, 1.1 * s);
      for (let h = 0; h < 9; h++) {
        const f = h / 8;
        const bx = dir * (9.5 + f * 24) * s;
        const by = (-21 - Math.sin(f * Math.PI) * 5 - raise * (0.4 + f * 0.35)) * s;
        ctx.beginPath();
        ctx.moveTo(bx, by + 2.2 * s);
        ctx.lineTo(bx + dir * 2.4 * s, by - 2.6 * s);
        ctx.stroke();
      }
      ctx.restore();
    });

    // ——— الشفتان المنحوتتان مع قوس كيوبيد والابتسامة الدافئة ———
    const smY = smile * 7.5;
    // ظل صغير أسفل الشفة السفلى
    ctx.fillStyle = 'rgba(72, 34, 22, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, (37.5 + smY * 0.45) * s, 9.5 * s, 2.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // الشفة العليا
    ctx.fillStyle = '#9c5a4d';
    ctx.beginPath();
    ctx.moveTo(-14.5 * s, 29.8 * s);
    ctx.quadraticCurveTo(-6 * s, (27.4 + smY * 0.08) * s, 0, 29.0 * s);
    ctx.quadraticCurveTo(6 * s, (27.4 + smY * 0.08) * s, 14.5 * s, 29.8 * s);
    ctx.quadraticCurveTo(0, (31.8 + smY * 0.45) * s, -14.5 * s, 29.8 * s);
    ctx.closePath();
    ctx.fill();

    // الشفة السفلى (أكثر امتلاءً وإضاءة)
    ctx.fillStyle = '#b97262';
    ctx.beginPath();
    ctx.moveTo(-12.5 * s, (30.5 + smY * 0.25) * s);
    ctx.quadraticCurveTo(0, (32.4 + smY * 0.5) * s, 12.5 * s, (30.5 + smY * 0.25) * s);
    ctx.quadraticCurveTo(0, (37.8 + smY * 0.72) * s, -12.5 * s, (30.5 + smY * 0.25) * s);
    ctx.closePath();
    ctx.fill();

    // لمعة رقيقة وسط الشفة السفلى + خط الفم الطبيعي
    ctx.fillStyle = 'rgba(255, 220, 210, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, (33.4 + smY * 0.46) * s, 5.2 * s, 1.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#602d25';
    ctx.lineWidth = Math.max(1.0, 1.6 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-15.5 * s, (29.8 - smY * 0.08) * s);
    ctx.quadraticCurveTo(0, (31.4 + smY * 0.55) * s, 15.5 * s, (29.8 - smY * 0.08) * s);
    ctx.stroke();

    // شارب عربي مهندم فوق الشفة العليا بشعيرات متناسقة
    ctx.lineCap = 'round';
    mustacheHairs.forEach((mh) => {
      ctx.strokeStyle = `rgba(18, 16, 20, ${mh.a.toFixed(2)})`;
      ctx.lineWidth = Math.max(0.75, 1.25 * s);
      ctx.beginPath();
      ctx.moveTo(mh.x * s, mh.y * s);
      ctx.lineTo((mh.x + mh.dx) * s, (mh.y + mh.dy) * s);
      ctx.stroke();
    });
    ctx.restore();

    // ——— الشعر الداكن المصقول ثابت الموضع على الجمجمة (مع حركة ناعمة لخصلة أمامية في الريح فقط) ———
    const frontFlutter = wind * Math.sin(t * 4.2) * 3.0 * s;
    const hairGrad = ctx.createLinearGradient(-54 * s, -104 * s, 54 * s, -18 * s);
    hairGrad.addColorStop(0, '#0f1729');
    hairGrad.addColorStop(0.42, '#222f43');
    hairGrad.addColorStop(0.78, '#141b29');
    hairGrad.addColorStop(1, '#090d15');
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.moveTo(-51 * s, -12 * s);
    ctx.bezierCurveTo(-57 * s, -52 * s, -46 * s, -84 * s, -20 * s, -97 * s);
    ctx.bezierCurveTo(6 * s, -108 * s, 40 * s, -96 * s, 53 * s, -48 * s);
    ctx.quadraticCurveTo(55 * s, -24 * s, 51 * s, -10 * s);
    ctx.bezierCurveTo(45 * s, -42 * s, 30 * s, -53 * s, 8 * s, -49 * s);
    ctx.bezierCurveTo(-15 * s, -46 * s, -34 * s, -55 * s, -51 * s, -12 * s);
    ctx.closePath();
    ctx.fill();

    // خصلة أمامية طبيعية تتمايل برقة في الريح دون فك ارتباط التاج
    ctx.beginPath();
    ctx.moveTo(-14 * s, -52 * s);
    ctx.quadraticCurveTo(-2 * s - frontFlutter * 0.5, -62 * s, 12 * s - frontFlutter, -48 * s);
    ctx.quadraticCurveTo(0, -44 * s, -14 * s, -52 * s);
    ctx.closePath();
    ctx.fill();

    // السوالف المندمجة طبيعياً مع اللحية
    ctx.fillStyle = 'rgba(20, 20, 28, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-50 * s, -14 * s);
    ctx.lineTo(-46 * s, 10 * s);
    ctx.lineTo(-41 * s, -6 * s);
    ctx.closePath();
    ctx.moveTo(50 * s, -14 * s);
    ctx.lineTo(46 * s, 10 * s);
    ctx.lineTo(41 * s, -6 * s);
    ctx.closePath();
    ctx.fill();

    // تدرج لمعان حريري ناعم على انحناءة الشعر بدلاً من الخطوط الحادة
    const sheenGrad = ctx.createLinearGradient(-34 * s, -84 * s, 28 * s, -72 * s);
    sheenGrad.addColorStop(0, 'rgba(148, 197, 240, 0)');
    sheenGrad.addColorStop(0.5, 'rgba(148, 197, 240, 0.16)');
    sheenGrad.addColorStop(1, 'rgba(148, 197, 240, 0)');
    ctx.strokeStyle = sheenGrad;
    ctx.lineWidth = Math.max(3, 6.5 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-30 * s, -74 * s);
    ctx.quadraticCurveTo(-2 * s, -93 * s, 26 * s, -80 * s);
    ctx.stroke();

    // لمعة حافة الشعر السينمائية الثابتة على الجمجمة
    ctx.strokeStyle = flash > 0.05 ? `rgba(224,242,254,${(flash * 0.65).toFixed(2)})` : rimCol;
    ctx.lineWidth = Math.max(1.1, 2.0 * s);
    ctx.beginPath();
    ctx.moveTo(-34 * s, -77 * s);
    ctx.quadraticCurveTo(-2 * s, -101 * s, 28 * s, -89 * s);
    ctx.stroke();

    // إذا كانت النظارات موضوعة على الأنف مباشرة (تتبع التفاتة الوجه بسلاسة)
    if (opts.glassesOn) {
      ctx.save();
      if (yaw) {
        ctx.translate(yaw * 20 * s, 0);
        ctx.scale(1 - Math.abs(yaw) * 0.14, 1);
      }
      drawGlassesShape(0, -10.5 * s, s * 1.02, {
        glint: opts.glint != null ? opts.glint : -1,
        castShadow: true,
        showArms: true,
      });
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  /* ============================================================
     تأثيرات سينمائية عامة (بوكيه + حبيبات فيلمية)
     ============================================================ */
  function drawDustMotes(W, H, t, col = '186, 230, 253', alphaScale = 1) {
    dustMotes.forEach((m) => {
      const x = ((m.x + Math.sin(t * 0.4 + m.ph) * 0.03) % 1 + 1) % 1 * W;
      const y = ((m.y - t * m.sp) % 1 + 1) % 1 * H;
      const a = (0.14 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.5 + m.ph))) * alphaScale;
      ctx.fillStyle = `rgba(${col}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawVignetteAndGrain(W, H, strength = 0.52) {
    const v = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, `rgba(2, 6, 14, ${strength.toFixed(2)})`);
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
    if (grainPattern) {
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ============================================================
     المشهد ١ — محاولة لبس النظارة ثم ارتداؤها ولمعة العدسة (0 → 6.0s)
     ============================================================ */
  function drawSceneGlasses(W, H, t, isNarrow) {
    const cx = isNarrow ? W * 0.5 : W * 0.31;
    const cy = isNarrow ? H * 0.44 : H * 0.54;
    const s = Math.min(W, H) / (isNarrow ? 670 : 600);

    // استوديو/مكتبة كحلية دافئة بعمق ميدان ناعم
    const bg = ctx.createRadialGradient(cx, cy - 30 * s, 20, cx, cy, Math.max(W, H) * 0.9);
    bg.addColorStop(0, '#14335e');
    bg.addColorStop(0.5, '#081a34');
    bg.addColorStop(1, '#020914');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // أرفف كتب خلفية ضبابية توحي بمكان هادئ مثقف
    ctx.fillStyle = 'rgba(4, 12, 26, 0.36)';
    for (let sh = 0; sh < 4; sh++) {
      const sy = H * (0.2 + sh * 0.19);
      ctx.fillRect(0, sy, W * 0.55, 6 * s);
      for (let b = 0; b < 11; b++) {
        const bx = b * 48 * s + 20 * s;
        const bh = (32 + hash(sh * 20 + b) * 34) * s;
        ctx.fillStyle = b % 4 === 0 ? 'rgba(30, 58, 95, 0.25)' : 'rgba(12, 28, 52, 0.32)';
        ctx.fillRect(bx, sy - bh, 32 * s, bh);
      }
    }

    // دوائر بوكيه دافئة وباردة ناعمة
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 0.213 + Math.sin(t * 0.28 + i) * 0.025) % 1) * W;
      const by = ((i * 0.291 - t * 0.012) % 1 + 1) % 1 * H;
      const br = (16 + (i % 4) * 18) * s;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(253, 224, 71, 0.10)' : 'rgba(56, 189, 248, 0.09)');
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    drawDustMotes(W, H, t, '224, 242, 254', 0.75);

    // حركة النظارة والذراعين السلسة:
    // 0→2.45 يرفع النظارة بهدوء نحو وجهه متأملاً، 2.45→3.65 يضعها على أنفه برفق،
    // 3.65→4.55 تلمع العدستان، 3.75→4.95 تهبط اليدان بانسيابية متماثلة إلى الأسفل
    const putProgress = smooth(2.45, 3.65, t);
    const hoverY = (Math.sin(t * 2.4) * 5 + Math.cos(t * 1.2) * 2.5) * s * (1 - putProgress);
    const hoverTilt = Math.sin(t * 1.8) * 0.045 * (1 - putProgress);
    const armOut = smooth(3.75, 4.95, t);
    const glassesOn = putProgress >= 0.96;
    const glint = (t >= 3.68 && t <= 4.65) ? (t - 3.68) / 0.97 : -1;

    drawCharacter(cx, cy, s, {
      t,
      smile: lerp(0.45, 0.92, smooth(2.7, 4.4, t)),
      browRaise: Math.sin(t * 1.8) * 0.25 + (1 - putProgress) * 0.45,
      headTilt: Math.sin(t * 0.95) * 0.025 + (1 - putProgress) * 0.035,
      lookX: lerp(0.06, 0, putProgress),
      lookY: lerp(0.55, 0, putProgress),
      glassesOn,
      glint,
      rimCol: 'rgba(125, 211, 252, 0.56)',
      warmRim: 'rgba(253, 224, 71, 0.32)',
    });

    const gx = cx;
    const gy = lerp(cy + 58 * s + hoverY, cy - 10.5 * s, putProgress) + Math.sin(t * 1.9) * 2.2 * s;
    const gs = lerp(1.16, 1.02, putProgress) * s;

    if (!glassesOn) {
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(hoverTilt);
      drawGlassesShape(0, 0, gs, { showArms: true, armPerspective: 1 - putProgress, glint: -1 });
      ctx.restore();
    }

    // الذراعان بموضع كوع طبيعي يتدلى لأسفل برزانة وتماثل تام
    const handAlpha = 1 - smooth(4.65, 5.35, t);
    if (handAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = handAlpha;
      const shY = cy + 124 * s;
      [-1, 1].forEach((dir) => {
        const sx = cx + dir * 100 * s;
        const hx = gx + dir * (48 * gs + armOut * 58 * s);
        const hy = gy + 4 * s + armOut * 182 * s;
        const ex = cx + dir * lerp(124, 114, putProgress) * s + dir * armOut * 18 * s;
        const ey = lerp(cy + 198 * s, cy + 162 * s, putProgress) + armOut * 66 * s;
        const handRot = -dir * (0.20 - armOut * 0.14);
        drawGracefulArm(sx, shY, ex, ey, hx, hy, s, 'holdGlasses', dir, handRot, {
          rimCol: dir < 0 ? 'rgba(125, 211, 252, 0.42)' : 'rgba(253, 224, 71, 0.30)',
        });
      });
      ctx.restore();
    }

    drawVignetteAndGrain(W, H, 0.46);
  }

  /* ============================================================
     المشهد ٢ — الكرة الأرضية والقارات الدوّارة والعلوم (6.0 → 11.92s)
     ============================================================ */
  function drawSceneWorld(W, H, t, isNarrow) {
    const local = t - 6.0;
    const gx = isNarrow ? W * 0.5 : W * 0.30;
    const gy = isNarrow ? H * 0.38 : H * 0.46;
    const s = Math.min(W, H) / (isNarrow ? 690 : 610);

    const bg = ctx.createRadialGradient(gx, gy, 30, W * 0.44, H * 0.5, Math.max(W, H) * 0.92);
    bg.addColorStop(0, '#0f3366');
    bg.addColorStop(0.5, '#05152e');
    bg.addColorStop(1, '#020712');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // نجوم الفضاء المتلألئة
    stars.forEach((st) => {
      const a = 0.24 + 0.58 * (0.5 + 0.5 * Math.sin(t * 2.0 + st.ph));
      ctx.fillStyle = `rgba(${st.col}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x * W, st.y * H, st.r * s, 0, Math.PI * 2);
      ctx.fill();
    });

    const gr = Math.min(W, H) * (isNarrow ? 0.23 : 0.27);
    ctx.save();
    ctx.translate(gx, gy);

    // هالة غلاف جوي فريسنل متدرجة
    const aura = ctx.createRadialGradient(0, 0, gr * 0.65, 0, 0, gr * 1.48);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
    aura.addColorStop(0.55, 'rgba(37, 99, 235, 0.12)');
    aura.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, gr * 1.48, 0, Math.PI * 2);
    ctx.fill();

    // جسم الكوكب مقصوصاً داخل دائرة
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, gr, 0, Math.PI * 2);
    ctx.clip();

    const orb = ctx.createRadialGradient(-gr * 0.34, -gr * 0.34, gr * 0.08, 0, 0, gr * 1.05);
    orb.addColorStop(0, '#1e68b4');
    orb.addColorStop(0.5, '#0c3a74');
    orb.addColorStop(1, '#041229');
    ctx.fillStyle = orb;
    ctx.fillRect(-gr, -gr, gr * 2, gr * 2);

    // قارات دوّارة بتأثير التفاف كروي + نقاط مدن مضيئة
    const rotOffset = ((local * 0.14) % 2) - 1;
    [-2, 0, 2].forEach((rep) => {
      worldBlobs.forEach((poly, bi) => {
        ctx.beginPath();
        poly.forEach(([px, py], pi) => {
          const sx = (px + rotOffset + rep) * gr;
          const sy = py * gr * 1.1;
          if (pi === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.38)';
        ctx.lineWidth = Math.max(0.8, 1.2 * s);
        ctx.stroke();

        // وميض مدينة مضيئة
        const [cx0, cy0] = poly[0];
        const mx = (cx0 + 0.12 + rotOffset + rep) * gr;
        const my = (cy0 + 0.08) * gr * 1.1;
        ctx.fillStyle = `rgba(253, 224, 71, ${(0.5 + 0.45 * Math.sin(t * 3.1 + bi)).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(mx, my, 2.2 * s, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // شبكة خطوط الطول والعرض الدقيقة
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.20)';
    ctx.lineWidth = Math.max(0.8, 1.1 * s);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0, i * gr * 0.32, Math.sqrt(Math.max(0.01, 1 - Math.pow(i * 0.32, 2))) * gr, gr * 0.10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const ang = local * 0.36 + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.abs(Math.cos(ang)) * gr, gr, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // ظل الليل الكروي الناعم على جانب الكوكب
    const night = ctx.createRadialGradient(gr * 0.52, gr * 0.32, gr * 0.15, gr * 0.25, gr * 0.1, gr * 1.05);
    night.addColorStop(0, 'rgba(2, 6, 18, 0.62)');
    night.addColorStop(1, 'rgba(2, 6, 18, 0)');
    ctx.fillStyle = night;
    ctx.fillRect(-gr, -gr, gr * 2, gr * 2);
    ctx.restore();

    // حافة الكوكب المضيئة
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.68)';
    ctx.lineWidth = Math.max(1.3, 2.2 * s);
    ctx.beginPath();
    ctx.arc(0, 0, gr, 0, Math.PI * 2);
    ctx.stroke();

    // 3 مدارات علمية مائلة مع ذرّات/أقمار وذيول ضوئية
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(-0.44 + i * 0.58 + local * 0.07 * (i % 2 ? -1 : 1));
      const rx = gr * (1.28 + i * 0.13);
      const ry = gr * 0.32;
      ctx.strokeStyle = i === 1 ? 'rgba(253, 224, 71, 0.44)' : 'rgba(56, 189, 248, 0.52)';
      ctx.lineWidth = Math.max(1.1, 1.7 * s);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      const pa = local * (0.98 + i * 0.32) + i * 2.1;
      for (let tr = 5; tr >= 0; tr--) {
        const ta = pa - tr * 0.08;
        const px = Math.cos(ta) * rx;
        const py = Math.sin(ta) * ry;
        const a = (1 - tr / 6) * 0.85;
        ctx.fillStyle = i === 1 ? `rgba(253, 224, 71, ${a.toFixed(2)})` : `rgba(125, 211, 252, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, ((6 - tr * 0.6) * s), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // رموز علمية تتوهج برقة حول الكوكب
    ctx.font = `700 ${Math.round(25 * s)}px "Cambria Math", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    mathSyms.forEach((sym, idx) => {
      const ang = local * 0.34 + (idx * Math.PI * 2) / 6;
      const sx = Math.cos(ang) * gr * 1.48;
      const sy = Math.sin(ang) * gr * 0.88;
      ctx.fillStyle = `rgba(224, 242, 254, ${(0.55 + 0.38 * Math.sin(t * 2.1 + idx)).toFixed(2)})`;
      ctx.fillText(sym, sx, sy);
    });
    ctx.restore();

    // الشخصية في المقدمة تراقب العلوم بابتسامة وإعجاب
    drawCharacter(gx - (isNarrow ? 0 : gr * 0.66), isNarrow ? H * 0.64 : H * 0.72, s * 0.70, {
      t,
      glassesOn: true,
      lookX: 0.48,
      lookY: -0.62,
      smile: 0.8,
      rimCol: 'rgba(125, 211, 252, 0.78)',
      warmRim: 'rgba(253, 224, 71, 0.30)',
    });

    drawVignetteAndGrain(W, H, 0.48);
  }

  /* ============================================================
     المشهد ٣ — مكتب العمل والتعلم الليلي المريح (11.92 → 17.0s)
     ============================================================ */
  function drawSceneWork(W, H, t, isNarrow) {
    const local = t - 11.92;
    const cx = isNarrow ? W * 0.5 : W * 0.32;
    const deskY = isNarrow ? H * 0.68 : H * 0.75;
    const s = Math.min(W, H) / (isNarrow ? 700 : 600);

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#040d1f');
    bg.addColorStop(0.68, '#091c3a');
    bg.addColorStop(1, '#050e20');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // نافذة ليلية ناعمة بعيدة مع قطرات مطر هادئة
    const winX = cx - 260 * s;
    const winY = deskY - 350 * s;
    const winW = 190 * s;
    const winH = 220 * s;
    ctx.save();
    roundRect(winX, winY, winW, winH, 8 * s);
    ctx.fillStyle = '#07162d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      const rx = winX + hash(i * 7.3) * winW;
      const ry = winY + ((hash(i * 3.9) + t * 0.18) % 1) * winH;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4 * s, ry + 18 * s);
      ctx.stroke();
    }
    ctx.restore();

    // مصباح معماري دافئ مع مخروط ضوئي حجمي ناعم
    const lampX = cx - 178 * s;
    const lampY = deskY - 224 * s;
    const cone = ctx.createRadialGradient(lampX + 10 * s, lampY + 12 * s, 8, cx - 20 * s, deskY - 30 * s, 290 * s);
    cone.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
    cone.addColorStop(0.45, 'rgba(253, 224, 71, 0.09)');
    cone.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lampX, lampY);
    ctx.lineTo(cx - 240 * s, deskY + 16 * s);
    ctx.lineTo(cx + 210 * s, deskY + 16 * s);
    ctx.closePath();
    ctx.fill();

    // ذراع ورأس المصباح المعدني
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(4, 6.5 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lampX - 48 * s, deskY);
    ctx.lineTo(lampX - 72 * s, lampY + 86 * s);
    ctx.lineTo(lampX - 6 * s, lampY);
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(lampX - 24 * s, lampY + 10 * s);
    ctx.lineTo(lampX + 18 * s, lampY - 12 * s);
    ctx.lineTo(lampX + 32 * s, lampY + 12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(lampX + 8 * s, lampY + 12 * s, 7.5 * s, 0, Math.PI * 2);
    ctx.fill();

    drawDustMotes(W, H, t, '254, 240, 138', 0.55);

    // الشخصية مركّزة ومنهمكة في التعلم والتفكير
    drawCharacter(cx - 42 * s, deskY - 126 * s, s * 0.80, {
      t,
      glassesOn: true,
      headTilt: 0.065 + Math.sin(t * 1.7) * 0.015,
      lookX: 0.65,
      lookY: 0.34,
      smile: 0.56,
      rimCol: 'rgba(125, 211, 252, 0.55)',
      warmRim: 'rgba(253, 224, 71, 0.48)',
    });

    // سطح المكتب الخشبي الداكن بانعكاس خافت
    const dGrad = ctx.createLinearGradient(0, deskY, 0, H);
    dGrad.addColorStop(0, '#142a4b');
    dGrad.addColorStop(0.18, '#0e1f3a');
    dGrad.addColorStop(1, '#050c19');
    ctx.fillStyle = dGrad;
    ctx.fillRect(0, deskY, W, H - deskY);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.30)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, deskY);
    ctx.lineTo(W, deskY);
    ctx.stroke();

    // كومة كتب بجانب المصباح
    [
      { w: 72, h: 14, col: '#1e3a5f', dx: -222, dy: 0 },
      { w: 62, h: 12, col: '#314b6e', dx: -218, dy: -14 },
    ].forEach((bk) => {
      ctx.fillStyle = bk.col;
      roundRect(cx + bk.dx * s, deskY + (bk.dy - bk.h) * s, bk.w * s, bk.h * s, 2.5 * s);
      ctx.fill();
      ctx.fillStyle = 'rgba(226, 232, 240, 0.42)';
      ctx.fillRect(cx + (bk.dx + 4) * s, deskY + (bk.dy - bk.h + 3) * s, (bk.w - 8) * s, (bk.h - 6) * s);
    });

    // اللابتوب المعدني المتوهج على سطح المكتب
    const lapX = cx + 78 * s;
    const lapY = deskY - 14 * s;
    const scrGlow = ctx.createRadialGradient(lapX, lapY - 52 * s, 10, lapX, lapY - 52 * s, 150 * s);
    scrGlow.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    scrGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = scrGlow;
    ctx.beginPath();
    ctx.arc(lapX, lapY - 52 * s, 150 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#243c5e';
    roundRect(lapX - 80 * s, lapY, 160 * s, 14 * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = '#0a1c38';
    ctx.beginPath();
    ctx.moveTo(lapX - 64 * s, lapY);
    ctx.lineTo(lapX - 42 * s, lapY - 84 * s);
    ctx.lineTo(lapX + 78 * s, lapY - 84 * s);
    ctx.lineTo(lapX + 60 * s, lapY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = Math.max(1.5, 2.2 * s);
    ctx.stroke();

    // لوحة زجاجية هولوغرافية طافية فوق اللابتوب تعرض منحنى وأكواداً حية
    const scrX = cx + 64 * s;
    const scrY = deskY - 266 * s + Math.sin(t * 2.1) * 5 * s;
    const scrW = 200 * s;
    const scrH = 118 * s;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 29, 60, 0.76)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.56)';
    ctx.lineWidth = Math.max(1.2, 1.8 * s);
    roundRect(scrX - scrW / 2, scrY, scrW, scrH, 12 * s);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1.6, 2.5 * s);
    ctx.beginPath();
    const prog = smooth(0.15, 2.5, local % 3.4);
    const pts = Math.max(2, Math.floor(prog * 38));
    for (let i = 0; i < pts; i++) {
      const f = i / 37;
      const px = scrX - scrW * 0.4 + f * scrW * 0.8;
      const py = scrY + scrH * 0.70 - Math.sin(f * Math.PI * 2 + local * 1.45) * 18 * s - f * 20 * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    for (let b = 0; b < 3; b++) {
      const bw = scrW * (0.28 + 0.16 * (0.5 + 0.5 * Math.sin(local * 2.4 + b * 1.7)));
      ctx.fillStyle = b === 0 ? 'rgba(253, 224, 71, 0.65)' : 'rgba(125, 211, 252, 0.48)';
      roundRect(scrX - scrW * 0.4, scrY + (16 + b * 13) * s, bw, 5.5 * s, 3 * s);
      ctx.fill();
    }
    ctx.restore();

    // كوب قهوة خزفي بمقبض وبخار ناعم متصاعد
    const mugX = cx - 144 * s;
    const mugY = deskY - 36 * s;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = Math.max(2, 3.2 * s);
    ctx.beginPath();
    ctx.arc(mugX + 26 * s, mugY + 16 * s, 8 * s, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    roundRect(mugX, mugY, 27 * s, 35 * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
    ctx.lineWidth = Math.max(1.2, 2 * s);
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      const base = mugX + (6 + k * 7.5) * s;
      ctx.moveTo(base, mugY - 5 * s);
      ctx.bezierCurveTo(
        base + Math.sin(t * 2.6 + k * 1.9) * 10 * s, mugY - 20 * s,
        base - Math.sin(t * 2.1 + k * 1.3) * 10 * s, mugY - 34 * s,
        base + Math.sin(t * 1.7 + k) * 6 * s, mugY - 52 * s
      );
      ctx.stroke();
    }

    drawVignetteAndGrain(W, H, 0.48);
  }

  /* ============================================================
     المشهد ٤ — دمج الهواية مع رموز الرياضيات (17.0 → 23.95s)
     ============================================================ */
  function drawHobbyGlyph(kind, r) {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.fillStyle = 'rgba(253, 224, 71, 0.16)';
    ctx.lineWidth = Math.max(1.6, r * 0.13);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (kind === 'gear') {
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 4);
        ctx.fillRect(-r * 0.16, -r, r * 0.32, r * 0.34);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
      ctx.stroke();
    } else if (kind === 'pad') {
      roundRect(-r * 0.9, -r * 0.48, r * 1.8, r * 0.96, r * 0.42);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.48, 0); ctx.lineTo(-r * 0.2, 0);
      ctx.moveTo(-r * 0.34, -r * 0.14); ctx.lineTo(-r * 0.34, r * 0.14);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(r * 0.34, -r * 0.1, r * 0.1, 0, Math.PI * 2);
      ctx.arc(r * 0.5, r * 0.08, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'note') {
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, r * 0.42, r * 0.28, r * 0.2, -0.3, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.05, r * 0.38);
      ctx.lineTo(-r * 0.05, -r * 0.72);
      ctx.lineTo(r * 0.58, -r * 0.46);
      ctx.lineTo(r * 0.58, r * 0.16);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, r * 0.58);
      ctx.quadraticCurveTo(0, 0, r * 0.62, -r * 0.62);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(-r * 0.66, r * 0.62, r * 0.26, r * 0.16, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSceneHobby(W, H, t, isNarrow) {
    const local = t - 17.0;
    const cx = isNarrow ? W * 0.5 : W * 0.31;
    const cy = isNarrow ? H * 0.43 : H * 0.50;
    const s = Math.min(W, H) / (isNarrow ? 690 : 600);

    const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(W, H) * 0.9);
    bg.addColorStop(0, '#103468');
    bg.addColorStop(0.54, '#071836');
    bg.addColorStop(1, '#020814');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    drawDustMotes(W, H, t, '253, 224, 71', 0.45);

    const orbitR = Math.min(W, H) * (isNarrow ? 0.24 : 0.28);
    ctx.save();
    ctx.translate(cx, cy);
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      ctx.rotate(local * (ring ? -0.35 : 0.28));
      ctx.strokeStyle = ring ? 'rgba(253, 224, 71, 0.34)' : 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = Math.max(1.2, 2 * s);
      ctx.setLineDash([12 * s, 10 * s]);
      ctx.beginPath();
      ctx.ellipse(0, 0, orbitR * (1 + ring * 0.16), orbitR * (0.62 - ring * 0.08), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // أيقونات الهوايات مع ذيول نورانية رقيقة
    hobbyIcons.forEach((kind, i) => {
      const a = local * 0.65 + (i * Math.PI) / 2;
      const ox = Math.cos(a) * orbitR;
      const oy = Math.sin(a) * orbitR * 0.56;
      ctx.save();
      ctx.translate(ox, oy);
      drawHobbyGlyph(kind, 21 * s);
      ctx.restore();
    });

    ctx.font = `700 ${Math.round(33 * s)}px "Cambria Math", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    mathSyms.forEach((sym, i) => {
      const a = -local * 0.52 + (i * Math.PI * 2) / mathSyms.length;
      const ox = Math.cos(a) * orbitR * 1.18;
      const oy = Math.sin(a) * orbitR * 0.72;
      ctx.fillStyle = '#7dd3fc';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.fillText(sym, ox, oy);
      ctx.shadowBlur = 0;
    });
    ctx.restore();

    drawCharacter(cx, cy + 56 * s, s * 0.78, {
      t,
      glassesOn: true,
      smile: 0.96,
      browRaise: 0.32,
      rimCol: 'rgba(125, 211, 252, 0.62)',
      warmRim: 'rgba(253, 224, 71, 0.44)',
    });

    drawVignetteAndGrain(W, H, 0.44);
  }

  /* ============================================================
     المشهد ٥ — مخطوطة «محمد رسول الله» المزهرة في سكون وهيبة وصفاء (بلا صخب)
     ============================================================ */
  function drawSceneProphet(W, H, t) {
    const cx = W * 0.5;
    const cy = H * 0.41;
    const s = Math.min(W, H) / 680;

    const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(W, H) * 0.92);
    bg.addColorStop(0, '#163b32');
    bg.addColorStop(0.50, '#091c26');
    bg.addColorStop(1, '#020812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // هالة نور ذهبية واحدة ساكنة تتنفس ببطء خلف المخطوطة
    const pulse = 1 + Math.sin(t * 1.1) * 0.04;
    const haloR = Math.min(W, H) * 0.36 * pulse;
    const halo = ctx.createRadialGradient(cx, cy, haloR * 0.16, cx, cy, haloR * 1.15);
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.30)');
    halo.addColorStop(0.55, 'rgba(134, 239, 172, 0.09)');
    halo.addColorStop(1, 'rgba(134, 239, 172, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // مخطوطة «محمد رسول الله» المزهرة المرفقة عائمة بسكينة (دون أي نص تحتها!)
    if (prophetImgReady) {
      const floatY = Math.sin(t * 0.95) * 4.5 * s;
      const artH = Math.min(H * 0.49, W * 0.56, 448);
      const artW = artH * (552 / 514);
      ctx.save();
      ctx.translate(cx, cy + floatY);
      ctx.shadowColor = 'rgba(254, 240, 138, 0.28)';
      ctx.shadowBlur = 24;
      ctx.drawImage(prophetImg, -artW / 2, -artH / 2, artW, artH);
      ctx.restore();
    }

    // 6 ذرّات نور ذهبية هادئة للغاية فقط
    for (let i = 0; i < 6; i++) {
      const mx = ((0.18 + i * 0.13 + Math.sin(t * 0.35 + i * 1.7) * 0.025) % 1) * W;
      const my = ((0.76 - ((t * 0.03 + i * 0.17) % 0.65))) * H;
      const ma = 0.20 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.2 + i * 2.1));
      ctx.fillStyle = `rgba(254, 240, 138, ${ma.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, (1.8 + (i % 2) * 0.8) * s, 0, Math.PI * 2);
      ctx.fill();
    }

    drawVignetteAndGrain(W, H, 0.40);
  }

  /* ============================================================
     سماء الغسق المهيبة الهادئة (بدون وميض برق صاخب أو فوضى)
     ============================================================ */
  function drawStormSky(W, H, t, intensity = 1, hopeDawn = 0, hopeX = W * 0.35) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#040812');
    sky.addColorStop(0.52, '#0d1a2f');
    sky.addColorStop(0.82, hopeDawn > 0.02 ? '#34323b' : '#1b2231');
    sky.addColorStop(1, '#0c0b10');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // انبلاج فجر دافئ هادئ في الأفق عند موضع الفسيلة
    if (hopeDawn > 0.01) {
      const hg = ctx.createRadialGradient(hopeX, H * 0.64, 12, hopeX, H * 0.56, Math.max(W, H) * 0.58);
      hg.addColorStop(0, `rgba(253, 224, 71, ${(hopeDawn * 0.22).toFixed(3)})`);
      hg.addColorStop(0.48, `rgba(74, 222, 128, ${(hopeDawn * 0.12).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, W, H);
    }

    // طبقتان من الغيوم الثقيلة المنسابة بوقار وبطء
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 6; i++) {
        const cx = (((i * 0.23 - t * (0.018 + layer * 0.018)) % 1.35) + 1.35) % 1.35 * W - W * 0.18;
        const cy = H * (0.10 + layer * 0.13 + Math.sin(i * 1.7 + t * 0.35) * 0.02);
        const rx = W * (0.21 + (i % 3) * 0.04);
        const ry = H * (0.095 + (i % 2) * 0.03);
        const cg = ctx.createRadialGradient(cx, cy - ry * 0.2, rx * 0.1, cx, cy, rx);
        if (layer === 0) {
          cg.addColorStop(0, 'rgba(15, 23, 42, 0.66)');
          cg.addColorStop(1, 'rgba(15, 23, 42, 0)');
        } else {
          cg.addColorStop(0, 'rgba(30, 41, 59, 0.44)');
          cg.addColorStop(1, 'rgba(30, 41, 59, 0)');
        }
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // خيوط نسيم وريح أفقية ناعمة جداً ومنخفضة الشفافية (6 خيوط فقط)
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const sp = 0.22 + (i % 3) * 0.08;
      const wx = (((0.18 * i - t * sp * intensity) % 1.25) + 1.25) % 1.25 * W;
      const wy = H * (0.24 + i * 0.10 + Math.sin(t * 0.9 + i) * 0.015);
      const wlen = W * (0.14 + (i % 2) * 0.07);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.09)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + wlen * 0.5, wy - 6, wx + wlen, wy + 2);
      ctx.stroke();
    }

    return 0;
  }

  function drawSceneHour(W, H, t) {
    drawStormSky(W, H, t, 0.85, 0);
    const gy = H * 0.77;
    const ground = ctx.createLinearGradient(0, gy, 0, H);
    ground.addColorStop(0, '#2c241e');
    ground.addColorStop(1, '#0b090b');
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.moveTo(0, gy + 12);
    ctx.quadraticCurveTo(W * 0.32, gy - 16, W * 0.60, gy + 6);
    ctx.quadraticCurveTo(W * 0.84, gy + 18, W, gy - 8);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    drawVignetteAndGrain(W, H, 0.48);
  }

  /* ============================================================
     فسيلة النخل الهادئة النبيلة (تمايل موحد رزين في النسيم)
     ============================================================ */
  function drawPinnateFrond(len, s, t, idx, spread, colMain, colTip) {
    ctx.save();
    const sway = Math.sin(t * 2.4 + idx * 0.45) * 0.045;
    ctx.rotate(sway);

    // انحناء عود السعفة الرئيسي
    const tipX = len * spread;
    const tipY = -len * 0.16 * spread;
    ctx.strokeStyle = '#3f6212';
    ctx.lineWidth = Math.max(1.8, 3.2 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.48 * spread, -len * 0.24 * spread, tipX, tipY);
    ctx.stroke();

    // ريشات السعفة الدقيقة على الجانبين (11 زوجاً)
    const pairs = 11;
    for (let i = 2; i <= pairs; i++) {
      const u = i / pairs;
      const px = (1 - u) * (1 - u) * 0 + 2 * (1 - u) * u * (len * 0.48 * spread) + u * u * tipX;
      const py = (1 - u) * (1 - u) * 0 + 2 * (1 - u) * u * (-len * 0.24 * spread) + u * u * tipY;
      const leafLen = Math.sin(u * Math.PI) * 16 * s * spread + 4 * s;
      const leafFlutter = Math.sin(t * 2.4 + i * 0.25 + idx * 0.4) * 0.04;
      ctx.fillStyle = u > 0.62 ? colTip : colMain;

      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(side * (0.72 - u * 0.28) + leafFlutter);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(leafLen * 0.5, -2.6 * s, leafLen, 0);
        ctx.quadraticCurveTo(leafLen * 0.5, 2.2 * s, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }
    ctx.restore();
  }

  function drawPalmSapling(x, y, s, t, plantedProg, flash = 0, baseTilt = -0.08) {
    const sway = Math.sin(t * 2.4) * 0.045 * (1 - plantedProg * 0.25);
    const spread = lerp(0.88, 1.12, plantedProg);
    ctx.save();
    ctx.translate(x, y);

    // هالة حياة خضراء دافئة تزداد بعد الغرس
    const aura = ctx.createRadialGradient(0, -40 * s, 4, 0, -40 * s, 96 * s);
    aura.addColorStop(0, `rgba(74, 222, 128, ${(0.18 + plantedProg * 0.24 + flash * 0.1).toFixed(3)})`);
    aura.addColorStop(0.55, `rgba(34, 197, 94, ${(0.07 + plantedProg * 0.08).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -40 * s, 96 * s, 0, Math.PI * 2);
    ctx.fill();

    // كرة التربة والجذور المتشعبة قبل اختفائها داخل الحفرة
    if (plantedProg < 0.94) {
      ctx.save();
      ctx.globalAlpha = 1 - smooth(0.45, 0.94, plantedProg);
      const rb = ctx.createRadialGradient(-3 * s, 5 * s, 2 * s, 0, 8 * s, 18 * s);
      rb.addColorStop(0, '#5a4332');
      rb.addColorStop(1, '#2a1e15');
      ctx.fillStyle = rb;
      ctx.beginPath();
      ctx.ellipse(0, 7 * s, 16 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#a47e56';
      ctx.lineCap = 'round';
      for (let r = -2; r <= 2; r++) {
        ctx.lineWidth = Math.max(0.9, (2.1 - Math.abs(r) * 0.35) * s);
        ctx.beginPath();
        ctx.moveTo(r * 3 * s, 8 * s);
        ctx.quadraticCurveTo(r * 8 * s + Math.sin(t * 2.4 + r) * 2 * s, 20 * s, r * 11 * s, 31 * s);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ساق النخلة الفتيّة بحراشف معيّنية (تدور بتناغم تام مع زاوية اليدين حتى تثبت منتصبة)
    ctx.rotate(baseTilt + sway);
    ctx.fillStyle = '#5c4128';
    ctx.beginPath();
    ctx.moveTo(-8.5 * s, 8 * s);
    ctx.quadraticCurveTo(-9.5 * s, -18 * s, -5.8 * s, -42 * s);
    ctx.lineTo(5.8 * s, -42 * s);
    ctx.quadraticCurveTo(9.5 * s, -18 * s, 8.5 * s, 8 * s);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#8b6540';
    ctx.lineWidth = Math.max(0.9, 1.4 * s);
    for (let k = 0; k < 5; k++) {
      const sy = (2 - k * 8.5) * s;
      ctx.beginPath();
      ctx.moveTo(-7.2 * s, sy);
      ctx.lineTo(0, sy - 5 * s);
      ctx.lineTo(7.2 * s, sy);
      ctx.stroke();
    }

    // تاج سعف النخيل المورق
    ctx.translate(0, -40 * s);
    const fronds = [
      { ang: -2.42, len: 42, c1: '#15803d', c2: '#4ade80' },
      { ang: -1.96, len: 52, c1: '#16a34a', c2: '#86efac' },
      { ang: -1.48, len: 58, c1: '#22c55e', c2: '#bbf7d0' },
      { ang: -1.00, len: 54, c1: '#16a34a', c2: '#86efac' },
      { ang: -0.52, len: 46, c1: '#15803d', c2: '#4ade80' },
      { ang: -2.18, len: 44, c1: '#166534', c2: '#4ade80' },
      { ang: -0.78, len: 48, c1: '#166534', c2: '#4ade80' },
    ];
    fronds.forEach((fr, idx) => {
      ctx.save();
      ctx.rotate(fr.ang);
      drawPinnateFrond(fr.len * s, s, t, idx, spread, fr.c1, fr.c2);
      ctx.restore();
    });

    ctx.restore();
  }

  /* ============================================================
     المشهد ٧ — لحظة غرس الفسيلة بتناغم تام بين انحناءة الغارس وميل الفسيلة ويديه
     ============================================================ */
  function drawSceneSapling(W, H, t, isNarrow) {
    // 32.12 → 33.70 يحمل الفسيلة المائلة برفق نحو صدره ويداه تحتضنان ساقها وقاعدتها؛
    // 33.70 → 34.95 يعتدل بالغرس فتدور الفسيلة باستقامة داخل الحفرة بتناغم مع يديه؛
    // 34.95 → 37.00 يثبت التربة حولها وتستقر قائمة في نور أمل هادئ!
    const pullBack = smooth(33.70, 35.15, t);
    const lowerProg = smooth(33.85, 34.95, t);
    const pressProg = smooth(34.95, 35.75, t);
    const easeBack = smooth(35.85, 36.85, t);
    const hopeDawn = smooth(35.15, 37.0, t);

    const camScale = lerp(1.78, 1.0, pullBack);
    const focusX = isNarrow ? W * 0.5 : W * 0.34;
    const focusY = H * 0.72;

    drawStormSky(W, H, t, 0.85, hopeDawn, focusX);

    ctx.save();
    ctx.translate(focusX, focusY);
    ctx.scale(camScale, camScale);
    ctx.translate(-focusX, -focusY);

    const s = Math.min(W, H) / (isNarrow ? 690 : 600);
    const gy = H * 0.77;

    // الأرض الداكنة بسكون ومهابة
    const ground = ctx.createLinearGradient(0, gy - 12, 0, H + 140);
    ground.addColorStop(0, '#382e26');
    ground.addColorStop(0.35, '#1f1915');
    ground.addColorStop(1, '#080708');
    ctx.fillStyle = ground;
    ctx.fillRect(-W, gy, W * 3, H);

    // موجة أمل خافتة وهادئة عند استقرار الفسيلة
    if (lowerProg > 0.6) {
      const rp = smooth(0.6, 1.0, lowerProg);
      const rr = easeOut(rp) * 185 * s;
      ctx.strokeStyle = `rgba(74, 222, 128, ${((1 - rp * 0.65) * 0.45).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(focusX, gy + 12 * s, rr, rr * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // الشخصية الجاثية تلتفت بانحناءة لطيفة نحو الفسيلة ويديها (منظور 3/4 متجه يميناً)
    const cxChar = focusX - 108 * s - easeBack * 8 * s;
    const cyChar = gy - 144 * s + lowerProg * 12 * s;
    drawCharacter(cxChar, cyChar, s * 0.76, {
      t,
      wind: 0.45,
      lean: 0.13,
      yaw: 0.40,
      glassesOn: true,
      headTilt: 0.18 + lowerProg * 0.04,
      lookX: 0.62,
      lookY: 0.72,
      smile: lerp(0.40, 0.72, hopeDawn),
      browRaise: 0.16,
      rimCol: 'rgba(134, 239, 172, 0.52)',
      warmRim: `rgba(253, 224, 71, ${(0.22 + hopeDawn * 0.42).toFixed(2)})`,
    });

    // حفرة الغرس المحفورة في الأرض
    ctx.fillStyle = '#120d0a';
    ctx.beginPath();
    ctx.ellipse(focusX, gy + 10 * s, 44 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // ميل الفسيلة يتبع حركة اليدين: تبدأ مائلة نحو الغارس (-0.24 rad) وتعتدل إلى 0 عند تمام الغرس!
    const sapY = lerp(gy - 26 * s, gy + 10 * s, lowerProg);
    const sapTilt = lerp(-0.24, 0.0, lowerProg);
    const sway = Math.sin(t * 2.4) * 0.045 * (1 - lowerProg * 0.25);
    const totalTilt = sapTilt + sway;
    drawPalmSapling(focusX, sapY, s * 1.18, t, lowerProg, 0, sapTilt);

    // تربة رطبة تجتمع برفق حول قاعدة الساق
    const moundSpread = lerp(42, 22, smooth(34.80, 36.10, t)) * s;
    const moundH = lerp(12, 21, smooth(34.80, 36.10, t)) * s;
    [-1, 1].forEach((dir) => {
      const mg = ctx.createRadialGradient(focusX + dir * moundSpread * 0.6, gy + 2 * s, 2, focusX + dir * moundSpread, gy + 10 * s, 38 * s);
      mg.addColorStop(0, '#5c4636');
      mg.addColorStop(1, '#261c15');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(focusX + dir * moundSpread, gy + 10 * s, 34 * s, moundH, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    });

    // حساب نقاط إمساك الساق والقاعدة بدقة هندسية مطابقة لميلان الفسيلة!
    const sapScale = 1.18 * s;
    const sapPt = (lx, ly) => ({
      x: focusX + (lx * Math.cos(totalTilt) - ly * Math.sin(totalTilt)) * sapScale,
      y: sapY + (lx * Math.sin(totalTilt) + ly * Math.cos(totalTilt)) * sapScale,
    });
    const gripL = sapPt(-11, -20);
    const gripR = sapPt(11, -5);

    const lhx = lerp(gripL.x, focusX - 29 * s, pressProg) - easeBack * 10 * s;
    const lhy = lerp(gripL.y, gy + 4 * s, pressProg) - easeBack * 8 * s;
    const rhx = lerp(gripR.x, focusX + 29 * s, pressProg) + easeBack * 10 * s;
    const rhy = lerp(gripR.y, gy + 5 * s, pressProg) - easeBack * 8 * s;

    const handPose = t >= 34.95 ? 'pressSoil' : 'cupSapling';
    const lHandRot = lerp(totalTilt + 0.14, 0.36, pressProg);
    const rHandRot = lerp(totalTilt - 0.14, -0.36, pressProg);
    const dirtAmt = smooth(34.3, 35.6, t) * (1 - easeBack * 0.25);

    // موضع الكتفين المطابق للالتفاتة والانحناءة نحو الفسيلة
    const shLeftX = cxChar + 42 * s;
    const shLeftY = cyChar + 81 * s;
    const shRightX = cxChar + 72 * s;
    const shRightY = cyChar + 88 * s;

    const lex = lerp(shLeftX, lhx, 0.50) - 16 * s;
    const ley = lerp(shLeftY, lhy, 0.50) + 34 * s;
    drawGracefulArm(shLeftX, shLeftY, lex, ley, lhx, lhy, s * 0.94, handPose, -1, lHandRot, {
      rimCol: 'rgba(134, 239, 172, 0.42)',
      dirt: dirtAmt,
    });

    const rex = lerp(shRightX, rhx, 0.50) + 8 * s;
    const rey = lerp(shRightY, rhy, 0.50) + 34 * s;
    drawGracefulArm(shRightX, shRightY, rex, rey, rhx, rhy, s * 0.94, handPose, 1, rHandRot, {
      rimCol: 'rgba(253, 224, 71, 0.32)',
      dirt: dirtAmt,
    });

    // 6 شرارات حياة ذهبية وخضراء هادئة صاعدة بعد الغرس فقط
    if (hopeDawn > 0.1) {
      for (let i = 0; i < 6; i++) {
        const lifeProg = (t * 0.32 + i * 0.17) % 1;
        const lx = focusX + Math.sin(t * 1.1 + i * 1.8) * 34 * s;
        const ly = sapY - 28 * s - lifeProg * 145 * s;
        const la = (1 - lifeProg) * hopeDawn * 0.62;
        ctx.fillStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${la.toFixed(3)})` : `rgba(134, 239, 172, ${la.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(lx, ly, (1.8 + (i % 2) * 0.7) * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
    drawVignetteAndGrain(W, H, 0.42);
  }

  function renderFilm(t) {
    if (!ctx || !canvas) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const isNarrow = W <= 1020;

    ctx.clearRect(0, 0, W, H);

    if (t < 6.0) {
      drawSceneGlasses(W, H, t, isNarrow);
    } else if (t < 11.92) {
      drawSceneWorld(W, H, t, isNarrow);
    } else if (t < 17.0) {
      drawSceneWork(W, H, t, isNarrow);
    } else if (t < 23.95) {
      drawSceneHobby(W, H, t, isNarrow);
    } else if (t < 29.06) {
      drawSceneProphet(W, H, t);
    } else if (t < 32.12) {
      drawSceneHour(W, H, t);
    } else {
      drawSceneSapling(W, H, t, isNarrow);
    }

    // مزج سينمائي ناعم بين المشاهد
    const cuts = [6.0, 11.92, 17.0, 23.95, 29.06, 32.12];
    for (let i = 0; i < cuts.length; i++) {
      const dist = Math.abs(t - cuts[i]);
      if (dist < 0.24) {
        const a = (1 - dist / 0.24) * 0.44;
        ctx.fillStyle = `rgba(3, 8, 18, ${a.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  }

  function resize() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let destroyed = false;
  let raf = 0;
  let usingAudio = false;
  let t0 = 0;

  function paint(t) {
    renderFilm(t);

    captionControllers.forEach((cap) => {
      const on = t >= cap.start && t < cap.end;
      cap.el.classList.toggle('is-active', on);
      if (on) {
        cap.phases.forEach((ph) => {
          const isCur = t >= ph.start && t < ph.end;
          const isPast = t >= ph.end;
          ph.el.classList.toggle('is-on', isCur || (cap.hadith && isPast));
          ph.el.classList.toggle('is-past', cap.hadith && isPast);
          if (isCur || (cap.hadith && isPast)) {
            ph.lines.forEach((ln) => ln.update(t));
          }
        });
      }
    });

    stageEl.classList.toggle('is-done', t >= w.doneT);
  }

  function tick(now) {
    if (destroyed) return;
    const t = usingAudio ? audio.currentTime : (now - t0) / 1000;
    paint(t);
    raf = requestAnimationFrame(tick);
  }

  function tryPlay() {
    if (destroyed || !audio) return;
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
  audio.addEventListener('ended', () => { usingAudio = true; paint(w.doneT + 1); });
  window.addEventListener('resize', resize);

  el._ctrl = {
    play() {
      usingAudio = false;
      t0 = performance.now();
      resize();
      if (REDUCED) {
        paint(w.doneT + 1);
        return;
      }
      paint(0);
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
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', retry);
      window.removeEventListener('keydown', retry);
      try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (e) {}
    },
  };
  return el;
}

/* ============================================================
   ٨. الصفحة الأخيرة — شكرًا لكم يا أبطال (مع زر ملء الشاشة)
   ============================================================ */
function buildClosingSlide() {
  const el = document.createElement('section');
  el.className = 'slide slide--closing';
  el.setAttribute('aria-label', DATA.closingTitle);
  el.innerHTML = `
    <div class="closing-full">
      <img class="closing-full__bg" src="${ASSETS.closingBg}" alt="" decoding="async">
      <div class="closing-full__veil" aria-hidden="true"></div>
      <div class="closing-full__inner">
        <h2 class="closing-full__title" data-kblock>${splitWordsHTML(DATA.closingTitle)}</h2>
        <p class="closing-full__sub anim" style="--d:.56s">${esc(DATA.closingSubtitle)}</p>
      </div>
      <div class="corner-credit corner-credit--dark anim" style="--d:.7s">
        <img class="corner-credit__avatar" src="${ASSETS.rabie}" alt="">
        <span class="corner-credit__user">${esc(DATA.creditHandle)}</span>
      </div>
      ${fullscreenBtnHTML('dark')}
    </div>`;

  bindFullscreenButton(el);
  const timers = [];
  el._ctrl = {
    play() {
      sound.reveal();
      timers.push(...animateWords($('[data-kblock]', el), 140, 170));
    },
    destroy() {
      timers.forEach(clearTimeout);
    },
  };
  return el;
}

function buildSlide(index) {
  const def = SLIDES[index];
  if (def.type === 'fake-title') return buildFakeTitleSlide();
  if (def.type === 'fake-explain') return buildFakeExplainSlide();
  if (def.type === 'trap') return buildTrapSlide();
  if (def.type === 'real-title') return buildRealTitleSlide();
  if (def.type === 'real-explain') return buildRealExplainSlide();
  if (def.type === 'question') return buildQuestionSlide(def);
  if (def.type === 'answer') return buildAnswerSlide(def);
  if (def.type === 'wisdom') return buildWisdomSlide();
  return buildClosingSlide();
}

/* ============================================================
   محرك التنقّل والعبور السينمائي عبر مركز الرمز الرياضي
   ============================================================ */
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

function runSymbolPortal(worldEl, anchorEl, prevEl, nextEl) {
  if (!worldEl || !anchorEl) return false;
  const wRect = worldEl.getBoundingClientRect();
  const aRect = anchorEl.getBoundingClientRect();
  const ox = aRect.left + aRect.width / 2 - wRect.left;
  const oy = aRect.top + aRect.height / 2 - wRect.top;

  worldEl.style.willChange = 'transform, opacity';
  worldEl.style.transformOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
  prevEl.style.zIndex = '2';
  nextEl.style.zIndex = '1';

  const anims = [];
  anims.push(worldEl.animate([
    { transform: 'scale(1)', opacity: 1 },
    { transform: 'scale(1.85)', opacity: 0.92, offset: 0.28 },
    { transform: 'scale(20)', opacity: 0 },
  ], { duration: 780, easing: 'cubic-bezier(0.55, 0, 0.2, 1)', fill: 'both' }));

  const inAnim = nextEl.animate([
    { transform: 'scale(0.94)', opacity: 0.08 },
    { transform: 'scale(1)', opacity: 1 },
  ], { duration: 780, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' });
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

function goTo(target, opts = {}) {
  target = clamp(target, 0, LAST_INDEX);
  if (target === cur) return;
  const prevIdx = cur;
  const dir = opts.dir != null ? opts.dir : (target > cur ? 1 : -1);
  const instant = !!opts.instant || REDUCED;
  const prevEl = activeEl;

  settleTransition();
  cur = target;

  const def = SLIDES[target];
  setAct(def.act);
  app.dataset.type = def.type;

  const nextEl = buildSlide(target);
  deck.appendChild(nextEl);
  activeEl = nextEl;

  if (nextEl._ctrl && nextEl._ctrl.play) nextEl._ctrl.play();

  if (def.type === 'question') announce(`السؤال ${def.entry.id}: ${def.entry.prompt}`);
  else if (def.type === 'answer') announce(`إجابة السؤال ${def.entry.id}: ${def.entry.answer}`);
  else if (def.type === 'real-title') announce(DATA.realTitle);
  else if (def.type === 'wisdom') announce('حديث غرس الفسيلة');
  else if (def.type === 'closing') announce(DATA.closingTitle);

  if (!prevEl || instant) {
    disposeEl(prevEl);
    return;
  }

  if (SLIDES[prevIdx] && SLIDES[prevIdx].type === 'question' && def.type === 'answer') {
    if (prevEl._ctrl && prevEl._ctrl.settle) prevEl._ctrl.settle();
    const qWorld = $('[data-q-cam]', prevEl);
    const qSym = $('[data-sym-glyph]', prevEl);
    if (runSymbolPortal(qWorld, qSym, prevEl, nextEl)) return;
  }

  if (SLIDES[prevIdx] && SLIDES[prevIdx].type === 'trap' && def.type === 'real-title') {
    fireGlitch();
  }

  const dist = Math.min(130, Math.max(44, window.innerWidth * 0.095));
  nextEl.style.zIndex = '2';
  prevEl.style.zIndex = '1';

  const inAnim = nextEl.animate([
    { transform: `translate3d(${dir * dist}px, 0, 0)`, opacity: 0 },
    { opacity: 1, offset: 0.6 },
    { transform: 'translate3d(0, 0, 0)', opacity: 1 },
  ], { duration: 480, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', fill: 'both' });

  const outFrames = opts.fromShift != null
    ? [
        { transform: `translate3d(${opts.fromShift.toFixed(1)}px, 0, 0)`, opacity: opts.fromOp != null ? opts.fromOp : 1 },
        { transform: `translate3d(${(opts.fromShift - dir * dist).toFixed(1)}px, 0, 0)`, opacity: 0 },
      ]
    : [
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        { transform: `translate3d(${-dir * dist * 0.72}px, 0, 0)`, opacity: 0 },
      ];

  const outAnim = prevEl.animate(outFrames, { duration: 320, easing: 'cubic-bezier(0.4, 0, 0.8, 0.3)', fill: 'both' });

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

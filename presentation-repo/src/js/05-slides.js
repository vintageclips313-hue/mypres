/* ============================================================
   بناء الشرائح: الغلاف، الطريقة، السؤال، الجواب، الختام
   ============================================================ */
const DEMO_ENTRY = SHAPED.demo || DATA[4]; // «عناوين الحياكة» ← «عين الحياة»

/* ---------- الغلاف ---------- */
function buildTitleSlide() {
  return fromHTML(`
  <section class="slide slide--title" aria-label="الغلاف">
    <div class="hero">
      <div class="hero__text">
        <h1 class="hero__title">
          <span class="hero__line hero__line--a anim" style="--d:.12s">نَحْت</span>
          <span class="hero__line hero__line--b anim" style="--d:.28s">الحروف</span>
        </h1>
        <p class="hero__sub anim" style="--d:.52s">أزِل الزوائد… <span>يبقَ المعنى</span></p>
      </div>
      <div class="hero__art anim" style="--d:.24s" aria-hidden="true">
        <div class="arch">
          <div class="arch__frame">
            <img src="${ASSETS.arch}" alt="" decoding="async">
          </div>
        </div>
      </div>
    </div>
  </section>`);
}

/* ---------- صفحة الطريقة: سطر واحد + بطاقة المثال ---------- */
function buildExplainSlide() {
  const demoL = layoutEntry(DEMO_ENTRY);
  return fromHTML(`
  <section class="slide slide--explain" aria-label="طريقة الحل">
    <div class="explain">
      <p class="explain__lead">في كلّ عبارة حروفٌ زائدة… <b>أزِلها فيبقى الجواب.</b></p>
      <div class="demo-card" aria-hidden="true">
        ${answerStageSVG(DEMO_ENTRY, demoL)}
      </div>
      <p class="sr-only">مثال محلول: من «${DEMO_ENTRY.question}» تبقى «${DEMO_ENTRY.answer}».</p>
    </div>
  </section>`);
}

/* ---------- رأس صفحة السؤال/الجواب: السؤال ورقمه يمينًا، وعدد الكلمات يسارًا ---------- */
function gameHeadHTML(entry) {
  return `
    <div class="game__head">
      <div class="game__kicker">السؤال <span class="game__num">${ar(entry.id)}</span></div>
      <div class="game__count">${wordCountLabel(entry.answer)}</div>
    </div>`;
}

/* ---------- صفحة السؤال ---------- */
function buildQuestionSlide(def) {
  const { entry, qi } = def;
  const L = layoutEntry(entry);
  return fromHTML(`
  <section class="slide slide--question" data-qi="${qi}" aria-label="السؤال ${ar(entry.id)}">
    <div class="game__watermark" aria-hidden="true">؟</div>
    <div class="game">
      ${gameHeadHTML(entry)}
      ${questionStageSVG(entry, L)}
    </div>
    <h2 class="sr-only">السؤال ${ar(entry.id)}: ${esc(entry.question)}</h2>
  </section>`);
}

/* ---------- صفحة الجواب ---------- */
function buildAnswerSlide(def) {
  const { entry, qi } = def;
  const L = layoutEntry(entry);
  return fromHTML(`
  <section class="slide slide--answer" data-qi="${qi}" aria-label="إجابة السؤال ${ar(entry.id)}">
    <div class="game__watermark game__watermark--answer" aria-hidden="true">الجواب</div>
    <div class="game">
      ${gameHeadHTML(entry)}
      ${answerStageSVG(entry, L)}
    </div>
    <p class="sr-only">إجابة السؤال ${ar(entry.id)}: ${esc(entry.answer)}</p>
  </section>`);
}

/* ---------- محرّك المثال الحي في صفحة الطريقة: يتكرّر ولا يقف ---------- */
function createDemoController(slide) {
  const ctrl = createAnswerController(slide, DEMO_ENTRY, { silent: true, loop: true, loopPause: 1900 });
  ctrl.play();
  return ctrl;
}

/* ---------- صفحة الختام: «شكرًا» الكبيرة هي الكلمة الوحيدة، والكلمات تظهر واحدة تلو الأخرى ---------- */
// كلمات كل سطر وأوقات ظهورها (ثوانٍ) — مستخرجة من مغالق الطاقة في التسجيل نفسه
// (تبدأ «شكرا» من عند 0.03 ثانية؛ حُذفت من النصّ لأن عنوان «شكرًا» الكبير يكفي)
const THANKS_LINES = [
  [
    { w: 'للمبدع', t: 0.25 },
    { logo: true, t: 0.81 },   // «وسام» يُستبدل بشعار أفكار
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
    { w: 'حظا', t: 5.77 },
    { w: 'موفقا', t: 6.03 },
    { w: 'جميعا!', t: 6.54 },
  ],
];
const THANKS_SIGN = { who: { w: 'صديقكم', t: 7.69 }, name: { w: 'ربيع', t: 8.54 }, avatar: 8.88 };
const THANKS_DONE_T = 9.03; // بعد نهاية الكلام: يكتمل إشراق النصّ كلّه

function thanksTokenHTML(tok) {
  const t = tok.t.toFixed(2);
  if (tok.logo) return `<span class="tw tw--logo" data-t="${t}"><img class="tline__logo" src="${ASSETS.afkar}" alt="وسام"></span>`;
  return `<span class="tw" data-t="${t}">${esc(tok.w)}</span>`;
}

function buildThanksSlide() {
  const lines = THANKS_LINES.map((toks, i) =>
    `<p class="tline" data-line="${i}">${toks.map(thanksTokenHTML).join(' ')}</p>`
  ).join('\n        ');
  const sign = `<p class="tline tline--sign" data-line="3"><span class="tline__who"><span class="tw" data-t="${THANKS_SIGN.who.t.toFixed(2)}">${THANKS_SIGN.who.w}</span> <span class="tw tw--name" data-t="${THANKS_SIGN.name.t.toFixed(2)}">${THANKS_SIGN.name.w}</span></span><span class="tw tline__avatar" data-t="${THANKS_SIGN.avatar.toFixed(2)}" data-quiet><img src="${ASSETS.rabie}" alt=""></span></p>`;
  return fromHTML(`
  <section class="slide slide--thanks" aria-label="الختام">
    <div class="thanks">
      <h2 class="thanks__title"><span>شكرًا</span></h2>
      <div class="thanks__narration">
        ${lines}
        ${sign}
      </div>
    </div>
    <audio class="thanks__audio" preload="auto" src="${ASSETS.audio}"></audio>
  </section>`);
}

function createThanksController(slide) {
  const audio = $('.thanks__audio', slide);
  const narration = $('.thanks__narration', slide);
  const tokens = $$('.tw', slide).map((el) => ({
    el, t: parseFloat(el.dataset.t) || 0, quiet: el.hasAttribute('data-quiet'),
  }));
  const words = tokens.filter((k) => !k.quiet);
  let destroyed = false;
  let raf = 0;
  let usingAudio = false;
  let fallbackT0 = performance.now();

  // تظهر الكلمات واحدة تلو الأخرى؛ أحدث كلمة هي المضيئة، وما سبقها يبهت قليلًا
  function paint(t) {
    let activeIdx = -1;
    for (let i = 0; i < words.length; i++) if (t >= words[i].t) activeIdx = i;
    words.forEach((k, i) => {
      const on = i <= activeIdx;
      k.el.classList.toggle('is-on', on);
      k.el.classList.toggle('is-active', i === activeIdx);
    });
    tokens.forEach((k) => { if (k.quiet) k.el.classList.toggle('is-on', t >= k.t); });
    narration.classList.toggle('is-done', t >= THANKS_DONE_T);
  }

  function tick() {
    if (destroyed) return;
    const t = usingAudio ? audio.currentTime : (performance.now() - fallbackT0) / 1000;
    paint(t);
    raf = requestAnimationFrame(tick);
  }

  function onPlay() { usingAudio = true; }
  function onEnded() { usingAudio = true; paint(audio.currentTime); }
  audio.addEventListener('play', onPlay);
  audio.addEventListener('ended', onEnded);

  function attemptPlay() {
    if (destroyed) return;
    try {
      const p = audio.play();
      if (p && typeof p.then === 'function') p.then(() => { if (!destroyed) usingAudio = true; }).catch(() => {});
      else usingAudio = true;
    } catch (e) { /* يبقى النصّ يسير على المؤقّت البديل */ }
  }

  // إن منع المتصفّح التشغيل التلقائي، نعيد المحاولة عند أول لمسة أو ضغطة
  function retry() {
    if (destroyed || usingAudio) return;
    attemptPlay();
  }

  function play() {
    usingAudio = false;
    fallbackT0 = performance.now();
    paint(-1);
    try { audio.currentTime = 0; } catch (e) { /* تجاهل */ }
    window.removeEventListener('pointerdown', retry);
    window.removeEventListener('keydown', retry);
    window.addEventListener('pointerdown', retry, { passive: true });
    window.addEventListener('keydown', retry);
    attemptPlay();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    cancelAnimationFrame(raf);
    window.removeEventListener('pointerdown', retry);
    window.removeEventListener('keydown', retry);
    try { audio.pause(); } catch (e) { /* تجاهل */ }
  }

  function destroy() {
    destroyed = true;
    stop();
    audio.removeEventListener('play', onPlay);
    audio.removeEventListener('ended', onEnded);
    try { audio.removeAttribute('src'); audio.load(); } catch (e) { /* تجاهل */ }
  }

  return {
    play, stop, destroy, audio, tokens,
    get usingAudio() { return usingAudio; },
  };
}

function buildSlide(index) {
  const def = SLIDES[index];
  if (def.type === 'title') return buildTitleSlide();
  if (def.type === 'explain') return buildExplainSlide();
  if (def.type === 'question') return buildQuestionSlide(def);
  if (def.type === 'answer') return buildAnswerSlide(def);
  return buildThanksSlide();
}

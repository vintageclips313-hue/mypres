/* ============================================================
   التطبيق: التنقّل، اللمس، والصوت المرافق للختام
   ============================================================ */
(function initApp() {
  const app = $('#app');
  const deck = $('#deck');
  const announcer = $('#announcer');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');

  /* ---------- الأزرار ---------- */
  prevBtn.innerHTML = ICON.chevronRight;
  nextBtn.innerHTML = ICON.chevronLeft;
  prevBtn.setAttribute('aria-label', 'السابق');
  nextBtn.setAttribute('aria-label', 'التالي');
  prevBtn.title = 'السابق';
  nextBtn.title = 'التالي';

  /* ---------- شريط الحالة (بلا مؤشّرات تقدّم) ---------- */
  function updateChrome(index) {
    const def = SLIDES[index];
    app.dataset.type = def.type;
    prevBtn.disabled = index === 0;
    nextBtn.disabled = index === LAST_INDEX;
    nextBtn.classList.toggle('is-beckon', def.type === 'title');
  }

  /* ---------- قارئ الشاشة ---------- */
  let annTimer = 0;
  function announce(text, delay = 140) {
    clearTimeout(annTimer);
    annTimer = setTimeout(() => {
      announcer.textContent = '';
      requestAnimationFrame(() => { announcer.textContent = text; });
    }, delay);
  }

  /* ---------- حالة العرض ---------- */
  let cur = -1;
  let active = null;
  let transition = null;
  let gen = 0;
  let drag = null;

  function disposeSlide(s) {
    if (!s) return;
    if (s.ctrl && typeof s.ctrl.destroy === 'function') {
      try { s.ctrl.destroy(); } catch (e) { /* تجاهل */ }
    }
    if (s.el && s.el.parentNode) s.el.parentNode.removeChild(s.el);
  }

  // إنهاء أي انتقال جارٍ فورًا (عند التنقّل السريع)
  function settleTransition() {
    if (!transition) return;
    const t = transition;
    transition = null;
    gen++;
    t.anims.forEach((a) => { try { a.cancel(); } catch (e) { /* تجاهل */ } });
    if (t.incoming && t.incoming.el) t.incoming.el.style.zIndex = '';
    disposeSlide(t.old);
  }

  function mountSlide(index) {
    const def = SLIDES[index];
    const el = buildSlide(index);
    deck.appendChild(el);
    let ctrl = null;
    if (def.type === 'question') {
      playQuestionIn(el, layoutEntry(def.entry));
    } else if (def.type === 'answer') {
      ctrl = createAnswerController(el, def.entry, {
        onReveal: () => {
          if (active && active.el === el) announce(`الإجابة: ${def.entry.answer}`, 60);
        },
      });
      ctrl.play();
    } else if (def.type === 'explain') {
      ctrl = createDemoController(el);
    } else if (def.type === 'thanks') {
      ctrl = createThanksController(el);
      ctrl.play();
    }
    return { el, def, ctrl, index };
  }

  function goTo(target, opts = {}) {
    target = clamp(target, 0, LAST_INDEX);
    if (target === cur) return;
    const instant = !!opts.instant || REDUCED;
    const dir = opts.dir != null ? opts.dir : (target > cur ? 1 : -1);
    const prevActive = active;
    drag = null;
    settleTransition();
    const myGen = ++gen;
    cur = target;

    const next = mountSlide(target);
    active = next;
    updateChrome(target);

    const def = SLIDES[target];
    if (def.type === 'question') announce(`السؤال ${ar(def.entry.id)}: ${def.entry.question}`, 200);
    else if (def.type === 'answer') announce(`إجابة السؤال ${ar(def.entry.id)}`, 160);
    else if (def.type === 'explain') announce('طريقة الحل', 160);
    else if (def.type === 'thanks') announce('شكرًا لكم', 160);

    if (!prevActive) { next.el.classList.add('is-active'); return; }
    prevActive.el.classList.remove('is-active');
    // إسكات صوت الختام فور مغادرة شريكته
    if (prevActive.def && prevActive.def.type === 'thanks' && prevActive.ctrl && typeof prevActive.ctrl.stop === 'function') {
      prevActive.ctrl.stop();
    }
    if (instant) { disposeSlide(prevActive); return; }

    const dist = Math.min(150, Math.max(48, window.innerWidth * 0.11));
    next.el.style.zIndex = '2';
    prevActive.el.style.zIndex = '1';

    const inAnim = next.el.animate([
      { transform: `translate3d(${(dir * dist).toFixed(1)}px, 0, 0)`, opacity: 0 },
      { opacity: 1, offset: 0.58 },
      { transform: 'translate3d(0, 0, 0)', opacity: 1 },
    ], { duration: 560, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)', fill: 'both' });

    let outFrames;
    if (opts.fromShift != null) {
      const exitX = opts.fromShift - dir * dist * 1.25;
      outFrames = [
        { transform: `translate3d(${opts.fromShift.toFixed(1)}px, 0, 0)`, opacity: opts.fromOpacity != null ? opts.fromOpacity : 1 },
        { transform: `translate3d(${exitX.toFixed(1)}px, 0, 0)`, opacity: 0 },
      ];
    } else {
      outFrames = [
        { transform: 'translate3d(0, 0, 0)', opacity: 1 },
        { transform: `translate3d(${(-dir * dist * 0.75).toFixed(1)}px, 0, 0)`, opacity: 0 },
      ];
    }
    const outAnim = prevActive.el.animate(outFrames, { duration: opts.fromShift != null ? 380 : 360, easing: 'cubic-bezier(0.4, 0, 0.8, 0.3)', fill: 'both' });

    transition = { anims: [inAnim, outAnim], old: prevActive, incoming: next, gen: myGen };
    inAnim.finished.then(() => {
      if (gen !== myGen || !transition) return;
      transition = null;
      try { inAnim.cancel(); outAnim.cancel(); } catch (e) { /* تجاهل */ }
      next.el.style.zIndex = '';
      prevActive.el.style.zIndex = '';
      disposeSlide(prevActive);
    }).catch(() => {});
  }

  /* ---------- اللمس: سحب أفقي للتنقّل ---------- */
  function onPointerDown(e) {
    if (e.pointerType === 'mouse') return;
    if (transition || !active) return;
    if (e.target.closest && e.target.closest('button, a')) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, axis: null, t0: performance.now() };
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.axis) {
      if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        drag.axis = 'x';
        try { deck.setPointerCapture(e.pointerId); } catch (err) { /* تجاهل */ }
      } else {
        drag.axis = 'y';
        return;
      }
    }
    if (drag.axis !== 'x') return;
    if (e.cancelable) e.preventDefault();
    drag.dx = dx;
    const limited = clamp(dx, -window.innerWidth * 0.3, window.innerWidth * 0.3);
    const shift = limited * 0.42;
    const el = active.el;
    el.style.transform = `translate3d(${shift.toFixed(1)}px, 0, 0)`;
    el.style.opacity = (1 - Math.min(0.32, Math.abs(shift) / 460)).toFixed(3);
  }

  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.axis !== 'x') return;
    const el = active.el;
    const limited = clamp(d.dx, -window.innerWidth * 0.3, window.innerWidth * 0.3);
    const shift = limited * 0.42;
    const op = 1 - Math.min(0.32, Math.abs(shift) / 460);
    const dur = performance.now() - d.t0;
    const threshold = Math.max(46, Math.min(96, window.innerWidth * 0.065));
    const commit = !cancelled && (Math.abs(d.dx) > threshold || (Math.abs(d.dx) > 26 && dur < 240));
    const target = cur + (d.dx < 0 ? 1 : -1);
    el.style.transform = '';
    el.style.opacity = '';

    if (commit && target >= 0 && target <= LAST_INDEX) {
      // سحب لليسار = التالي، وسحب لليمين = السابق
      goTo(target, { dir: d.dx < 0 ? 1 : -1, fromShift: shift, fromOpacity: op });
      return;
    }
    // ارتداد ناعم إلى مكانه
    const snap = el.animate([
      { transform: `translate3d(${shift.toFixed(1)}px, 0, 0)`, opacity: op },
      { transform: 'translate3d(0, 0, 0)', opacity: 1 },
    ], { duration: 220, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' });
    snap.finished.catch(() => {});
  }

  deck.addEventListener('pointerdown', onPointerDown);
  deck.addEventListener('pointermove', onPointerMove, { passive: false });
  deck.addEventListener('pointerup', (e) => endDrag(e, false));
  deck.addEventListener('pointercancel', (e) => endDrag(e, true));

  /* ---------- لوحة المفاتيح ---------- */
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    const interactive = t && t.closest && t.closest('button, a, input, textarea, select, [contenteditable="true"]');
    const key = e.key;
    if (key === 'ArrowLeft' || key === 'ArrowDown' || key === 'PageDown') {
      e.preventDefault(); goTo(cur + 1, { dir: 1 });
    } else if (key === 'ArrowRight' || key === 'ArrowUp' || key === 'PageUp') {
      e.preventDefault(); goTo(cur - 1, { dir: -1 });
    } else if (key === ' ' || key === 'Spacebar' || key === 'Enter') {
      if (interactive) return;
      e.preventDefault(); goTo(cur + 1, { dir: 1 });
    } else if (key === 'Home') {
      e.preventDefault(); goTo(0, { dir: -1 });
    } else if (key === 'End') {
      e.preventDefault(); goTo(LAST_INDEX, { dir: 1 });
    }
  });

  /* ---------- الأزرار ---------- */
  prevBtn.addEventListener('click', () => goTo(cur - 1, { dir: -1 }));
  nextBtn.addEventListener('click', () => goTo(cur + 1, { dir: 1 }));

  /* ---------- فتح قفل الصوت عند أول لمسة/ضغطة ---------- */
  const unlock = () => { if (sound.enabled) sound.ensure(); };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);

  /* ---------- بدء العرض ---------- */
  updateChrome(0);
  goTo(0, { instant: true });

  // واجهة فحص خفيفة (تُستخدم للاختبار الآلي فقط)
  window.__NAHT__ = {
    goTo: (i, o) => goTo(i, Object.assign({ instant: true }, o || {})),
    current: () => cur,
    controller: () => (active && active.ctrl) || null,
    replay: () => { if (active && active.ctrl && active.ctrl.play) active.ctrl.play(); },
    next: () => goTo(cur + 1, { dir: 1 }),
    prev: () => goTo(cur - 1, { dir: -1 }),
    audio: () => {
      const c = active && active.ctrl;
      return (c && c.audio) || null;
    },
  };
})();

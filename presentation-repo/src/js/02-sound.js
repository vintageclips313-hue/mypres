/* ============================================================
   الصوت: مؤثرات مولّدة بالكامل عبر Web Audio (بلا ملفات صوتية)
   ============================================================ */
class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.master = null;
    this.noise = null;
    this.lastWhisper = 0;
    this.maxGain = 0.9;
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
      this.master.gain.value = this.enabled ? this.maxGain : 0;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 18;
      comp.ratio.value = 3;
      comp.attack.value = 0.005;
      comp.release.value = 0.25;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      // ضجيج أبيض ناعم يُستخدم لهمسات اختفاء الحروف
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    } catch (e) {
      this.ctx = null;
    }
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.enabled ? this.maxGain : 0, t, 0.025);
    }
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) {
      this.ensure();
      this.glint(0.8, 0.02);
    }
    return this.enabled;
  }

  // همسة الحرف الزائد: نُفخة ضجيج مُرشّحة قصيرة جدًا
  whisper(strength = 1) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx || !this.noise) return;
    const t = this.ctx.currentTime;
    if (t - this.lastWhisper < 0.032) return;
    this.lastWhisper = t;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1250 + Math.random() * 1300;
      bp.Q.value = 0.75;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 700;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.036 * strength, t + 0.013);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(this.master);
      src.start(t, Math.random() * 0.4);
      src.stop(t + 0.2);
    } catch (e) { /* تجاهل */ }
  }

  // لمعة قصيرة عند انطلاق الحروف
  glint(strength = 1, delay = 0, freq = 1046.5) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    this.pluck(freq, delay, 0.7, 0.018 * strength, 'sine', 2);
    this.pluck(freq * 1.5, delay + 0.045, 0.55, 0.01 * strength, 'sine', 2);
  }

  pluck(freq, delay, dur, gain, type = 'sine', harmonic = 2.003) {
    const t = this.ctx.currentTime + delay + 0.01;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = this.ctx.createGain();
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3000, t);
    lp.frequency.exponentialRampToValueAtTime(950, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    if (harmonic) {
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = freq * harmonic;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.16;
      osc2.connect(g2); g2.connect(g);
      osc2.start(t); osc2.stop(t + dur + 0.06);
    }
    g.connect(lp); lp.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.06);
  }

  // نغمة اكتمال الإجابة: نغمات دافئة على مقام قريب من الحجاز
  chime(strength = 1) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    this.pluck(146.83, 0.0, 2.6, 0.036 * strength, 'sine', 2.0);
    this.pluck(293.66, 0.0, 2.4, 0.056 * strength, 'triangle', 2.003);
    this.pluck(440.0, 0.095, 2.1, 0.05 * strength, 'triangle', 2.003);
    this.pluck(587.33, 0.185, 2.0, 0.052 * strength, 'triangle', 2.003);
    this.pluck(739.99, 0.285, 1.9, 0.043 * strength, 'triangle', 2.003);
    this.pluck(880.0, 0.395, 1.7, 0.03 * strength, 'triangle', 2.003);
    this.pluck(1174.66, 0.52, 1.3, 0.014 * strength, 'sine', 2.003);
  }
}

const sound = new SoundEngine();

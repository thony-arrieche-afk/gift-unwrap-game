export class TactileFeedback {
  constructor(options = {}) {
    this.enabled = options.enabled ?? true;
    this.ctx = null;
    this.lastProgressSoundMs = 0;
  }

  unlock() {
    if (!this.enabled || typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  _playNoiseBurst({ duration = 0.05, freq = 1400, q = 1.8, gainPeak = 0.06 }) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, gainPeak), now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    src.start(now);
    src.stop(now + duration + 0.01);
  }

  _vibrate(pattern) {
    if (!this.enabled || typeof navigator === "undefined" || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Algunos navegadores o dispositivos bloquean vibración sin gesto reciente
    }
  }

  handleEvent(eventName, payload = {}) {
    if (!this.enabled) return;

    if (eventName === "layer:progress") {
      const now = performance.now();
      if (now - this.lastProgressSoundMs < 75) return;
      this.lastProgressSoundMs = now;

      const tension = payload.tension ?? 0;
      const baseFreq =
        payload.type === "ribbon" ? 900 : payload.type === "tape" ? 2100 : 1350;

      this._playNoiseBurst({
        duration: 0.04,
        freq: baseFreq + tension * 700,
        q: 2.2,
        gainPeak: Math.min(0.11, 0.03 + tension * 0.05),
      });
    } else if (eventName === "layer:stumble") {
      this._playNoiseBurst({
        duration: 0.12,
        freq: 620,
        q: 1.2,
        gainPeak: 0.14,
      });
      this._vibrate([25, 20, 45]);
    } else if (eventName === "layer:completed") {
      this._playNoiseBurst({
        duration: 0.16,
        freq: 1700,
        q: 1.5,
        gainPeak: 0.09,
      });
      this._vibrate(30);
    } else if (eventName === "gift:completed" && payload.hasNext) {
      this._vibrate([20, 40, 20]);
    }
  }
}

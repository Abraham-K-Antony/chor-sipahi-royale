// Lightweight Web Audio API sound effects — zero external MP3 dependencies!

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('cs_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    try {
      localStorage.setItem('cs_muted', muted ? '1' : '0');
    } catch {
      // ignore
    }
  }

  private getCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainLevel = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.tone(520, 0.06, 'sine', 0.05, 0, 660);
  }

  playCardFlip() {
    this.tone(240, 0.09, 'triangle', 0.07, 0, 480);
    this.tone(600, 0.07, 'sine', 0.04, 0.05, 760);
  }

  playRajaFanfare() {
    // Royal horn triad
    this.tone(392, 0.18, 'triangle', 0.08, 0);
    this.tone(493.88, 0.18, 'triangle', 0.08, 0.12);
    this.tone(587.33, 0.22, 'triangle', 0.09, 0.24);
    this.tone(783.99, 0.42, 'triangle', 0.09, 0.38);
  }

  playShield() {
    this.tone(523.25, 0.16, 'sine', 0.08, 0, 783.99);
    this.tone(1046.5, 0.28, 'sine', 0.06, 0.1);
  }

  playCaught() {
    this.tone(523.25, 0.14, 'triangle', 0.09, 0);
    this.tone(659.25, 0.14, 'triangle', 0.09, 0.1);
    this.tone(783.99, 0.16, 'triangle', 0.09, 0.2);
    this.tone(1046.5, 0.4, 'triangle', 0.1, 0.32);
  }

  playWrong() {
    this.tone(300, 0.2, 'sawtooth', 0.06, 0, 220);
    this.tone(215, 0.36, 'sawtooth', 0.06, 0.16, 140);
  }

  playEscape() {
    this.tone(440, 0.12, 'square', 0.04, 0, 587);
    this.tone(587, 0.14, 'square', 0.04, 0.1, 880);
    this.tone(880, 0.3, 'triangle', 0.07, 0.22);
  }

  playChat() {
    this.tone(720, 0.07, 'sine', 0.035, 0, 900);
  }
}

export const sound = new SoundEngine();

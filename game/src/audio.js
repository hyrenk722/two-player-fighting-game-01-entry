// Ember Clash — synthesized sound effects with WebAudio. No audio files:
// every sound is an oscillator envelope built at runtime.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  tone(freqFrom, freqTo, duration, type, volume) {
    if (!this.enabled || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqFrom, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t + duration);
      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + duration);
    } catch {
      // Sound is garnish: never let it break the fight.
    }
  }

  hit() {
    this.tone(220, 60, 0.12, 'square', 0.16);
  }

  block() {
    this.tone(520, 380, 0.07, 'triangle', 0.12);
  }

  special() {
    this.tone(180, 720, 0.25, 'sawtooth', 0.12);
  }

  jump() {
    this.tone(300, 520, 0.1, 'sine', 0.08);
  }

  ko() {
    this.tone(160, 40, 0.5, 'sawtooth', 0.2);
  }

  select() {
    this.tone(660, 660, 0.06, 'sine', 0.1);
  }

  round() {
    this.tone(440, 880, 0.18, 'sine', 0.12);
  }
}

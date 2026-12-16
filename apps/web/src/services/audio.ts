/**
 * THỦY TỘC – Procedural Web Audio Engine (Zero External File Dependencies)
 * Tạo âm thanh nước thủy sinh, tiếng thả mồi, tiếng tung chiêu 2.5D & âm ngũ cung Việt Nam
 * (C - D - E - G - A) nhẹ nhàng, tự tôn trọng thiết lập âm lượng trong Cài đặt.
 */
class ThuyTocAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.65;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || this.volume <= 0.01) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  syncPreferences(enabled: boolean, volumePct: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volumePct / 100));
    if (!this.enabled || this.volume <= 0.01) {
      this.stopAmbientBgm();
    }
  }

  /**
   * Starts soft Vietnamese pentatonic plucked water ambiance after first user gesture
   */
  startAmbientBgm(): void {
    if (!this.enabled || this.volume <= 0.01 || this.bgmTimer !== null) return;
    if (typeof window === 'undefined') return;
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63, 293.66];
    this.bgmTimer = window.setInterval(() => {
      if (!this.enabled || this.volume <= 0.01) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const freq = notes[this.bgmStep % notes.length];
      this.bgmStep += 1;
      this.playTone(freq, 'sine', 0.9, 0.028 * this.volume, freq * 0.996);
    }, 2400);
  }

  stopAmbientBgm(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    durationSec: number,
    gainPeak: number,
    endFreq?: number,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const t0 = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + durationSec);
      }
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, gainPeak), t0 + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + durationSec + 0.02);
    } catch {
      // Safe no-op in restricted audio environments
    }
  }

  playWaterPlop(): void {
    this.startAmbientBgm();
    this.playTone(320, 'sine', 0.14, 0.14 * this.volume, 680);
    this.playTone(540, 'sine', 0.11, 0.08 * this.volume, 860, 0.05);
  }

  playBubbleShimmer(): void {
    this.startAmbientBgm();
    const g = 0.1 * this.volume;
    this.playTone(523.25, 'sine', 0.18, g, 659.25, 0);
    this.playTone(659.25, 'sine', 0.2, g, 783.99, 0.07);
    this.playTone(783.99, 'triangle', 0.26, g * 0.9, 1046.5, 0.14);
  }

  playGachaChime(isRare: boolean): void {
    this.startAmbientBgm();
    const notes = isRare ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [392.0, 523.25, 659.25];
    notes.forEach((n, idx) => {
      this.playTone(n, 'triangle', 0.34, 0.13 * this.volume, n * 1.005, idx * 0.085);
    });
  }

  playBattleHit(isCrit: boolean): void {
    this.startAmbientBgm();
    if (isCrit) {
      this.playTone(220, 'sawtooth', 0.16, 0.12 * this.volume, 78);
      this.playTone(880, 'triangle', 0.22, 0.11 * this.volume, 440, 0.02);
    } else {
      this.playTone(260, 'triangle', 0.11, 0.09 * this.volume, 110);
    }
  }

  playBattleSkill(): void {
    this.startAmbientBgm();
    this.playTone(392, 'sine', 0.22, 0.13 * this.volume, 784);
    this.playTone(587.33, 'triangle', 0.28, 0.12 * this.volume, 1174.66, 0.06);
  }

  playBattleHeal(): void {
    this.playTone(523.25, 'sine', 0.24, 0.1 * this.volume, 659.25);
    this.playTone(659.25, 'sine', 0.28, 0.09 * this.volume, 880, 0.09);
  }

  playVictoryFanfare(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this.playTone(n, 'triangle', 0.38, 0.14 * this.volume, n, i * 0.11);
    });
  }

  playNotificationBell(): void {
    this.playTone(783.99, 'sine', 0.22, 0.09 * this.volume, 780);
    this.playTone(1046.5, 'sine', 0.3, 0.08 * this.volume, 1040, 0.09);
  }

  playGlassTap(): void {
    this.startAmbientBgm();
    this.playTone(1180, 'sine', 0.07, 0.09 * this.volume, 760);
    this.playTone(620, 'triangle', 0.08, 0.05 * this.volume, 420, 0.02);
  }

  playSiphonTick(): void {
    this.startAmbientBgm();
    this.playTone(220, 'sine', 0.14, 0.11 * this.volume, 560);
    this.playTone(460, 'sine', 0.12, 0.08 * this.volume, 820, 0.06);
  }

  playScrubTick(): void {
    this.startAmbientBgm();
    this.playTone(440, 'triangle', 0.09, 0.08 * this.volume, 680);
    this.playTone(720, 'sine', 0.14, 0.09 * this.volume, 1120, 0.05);
  }

  /**
   * Crisp CS:GO-style roulette reel click as each fish card crosses the center needle
   */
  playRouletteTick(isRareSlot = false): void {
    this.startAmbientBgm();
    if (isRareSlot) {
      this.playTone(980, 'triangle', 0.045, 0.11 * this.volume, 620);
      this.playTone(1480, 'sine', 0.055, 0.06 * this.volume, 1180, 0.008);
    } else {
      this.playTone(740, 'triangle', 0.036, 0.085 * this.volume, 410);
    }
  }

  /**
   * Crisp metallic plant-pruning shears snip sound
   */
  playShearSnip(): void {
    this.startAmbientBgm();
    this.playTone(1650, 'triangle', 0.055, 0.095 * this.volume, 920);
    this.playTone(2300, 'sine', 0.04, 0.06 * this.volume, 1400, 0.015);
  }
}

export const soundEngine = new ThuyTocAudioEngine();

// Synthesized Web Audio API sound effects & haptic feedback for Pantochi

class SoundEngine {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delaySec = 0,
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  vibrate(pattern: number | number[], enabled: boolean) {
    if (!enabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration errors on unsupported browsers
    }
  }

  playTick(urgent: boolean, enabled: boolean) {
    if (!enabled) return;
    this.playTone(urgent ? 880 : 520, urgent ? 0.09 : 0.05, urgent ? 'triangle' : 'sine', urgent ? 0.16 : 0.07);
  }

  playReveal(enabled: boolean) {
    if (!enabled) return;
    this.playTone(440, 0.12, 'sine', 0.12, 0);
    this.playTone(660, 0.18, 'sine', 0.14, 0.08);
  }

  playSuccess(enabled: boolean, vibrationEnabled: boolean) {
    this.vibrate([40, 30, 80], vibrationEnabled);
    if (!enabled) return;
    this.playTone(523.25, 0.14, 'triangle', 0.16, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.16, 0.1);
    this.playTone(783.99, 0.24, 'triangle', 0.18, 0.2);
    this.playTone(1046.5, 0.35, 'sine', 0.18, 0.3);
  }

  playFoul(enabled: boolean, vibrationEnabled: boolean) {
    this.vibrate([90, 40, 90], vibrationEnabled);
    if (!enabled) return;
    this.playTone(220, 0.18, 'sawtooth', 0.13, 0);
    this.playTone(175, 0.24, 'sawtooth', 0.13, 0.12);
  }

  playTimeout(enabled: boolean, vibrationEnabled: boolean) {
    this.vibrate([180, 60, 180], vibrationEnabled);
    if (!enabled) return;
    this.playTone(300, 0.22, 'sawtooth', 0.14, 0);
    this.playTone(240, 0.22, 'sawtooth', 0.14, 0.18);
    this.playTone(165, 0.45, 'sawtooth', 0.15, 0.36);
  }

  playVictory(enabled: boolean, vibrationEnabled: boolean) {
    this.vibrate([50, 40, 50, 40, 150], vibrationEnabled);
    if (!enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.3, 'triangle', 0.15, idx * 0.1);
    });
  }
}

export const soundEngine = new SoundEngine();

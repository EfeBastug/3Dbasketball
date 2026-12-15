import { Haptics, ImpactStyle } from '@capacitor/haptics';
import type { PowerUpType } from './types';

export class SoundFX {
  private ctx: AudioContext | null = null;
  private _muted = false;
  private unlocked = false;

  get muted(): boolean {
    return this._muted;
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      void this.ctx.resume();
      this.unlocked = true;
    } catch {
      this.ctx = null;
    }
  }

  toggleMute(): boolean {
    this.unlock();
    this._muted = !this._muted;
    if (!this._muted) {
      this.tone(480, 720, 0.11, 0.08, 'triangle');
    }
    return this._muted;
  }

  vibrate(style: 'light' | 'medium' | 'heavy' = 'light'): void {
    const map: Record<'light' | 'medium' | 'heavy', ImpactStyle> = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy,
    };
    Haptics.impact({ style: map[style] }).catch(() => {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(style === 'heavy' ? 70 : style === 'medium' ? 35 : 18);
      }
    });
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    dur: number,
    vol = 0.08,
    type: OscillatorType = 'sine',
    delay = 0
  ): void {
    if (this._muted || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
    gain.gain.setValueAtTime(Math.max(0.0001, vol), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  private noise(dur: number, vol = 0.06, highpass = 800, delay = 0): void {
    if (this._muted || !this.ctx) return;
    const sampleCount = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = highpass;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime + delay;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  playLaunch(isHunt: boolean): void {
    if (isHunt) {
      this.tone(240, 880, 0.2, 0.09, 'sawtooth');
      this.tone(420, 1200, 0.16, 0.05, 'triangle', 0.03);
    } else {
      this.tone(190, 560, 0.18, 0.08, 'triangle');
      this.noise(0.1, 0.035, 1600);
    }
    this.vibrate('light');
  }

  /** Soft playful bump sound for non-disruptive player bumps */
  playSoftBump(): void {
    const pitch = 0.9 + Math.random() * 0.22;
    this.tone(175 * pitch, 260 * pitch, 0.06, 0.055, 'sine');
    this.tone(240 * pitch, 130 * pitch, 0.07, 0.04, 'triangle', 0.03);
  }

  /** Comical cartoon BOING / BONK for ball head-bonks! */
  playBonk(intensity = 1): void {
    const pitch = 0.88 + Math.random() * 0.26;
    this.tone(180 * pitch, 460 * pitch, 0.12, 0.11 * Math.min(1.2, intensity), 'sine');
    this.tone(440 * pitch, 140 * pitch, 0.18, 0.08 * Math.min(1.2, intensity), 'triangle', 0.05);
    this.tone(95 * pitch, 55 * pitch, 0.1, 0.09, 'square');
    this.vibrate('light');
  }

  /** Funny cartoon steam-whistle + rage horn when a player gets ENRAGED! */
  playEnraged(): void {
    this.tone(320, 980, 0.28, 0.11, 'sawtooth', 0);
    this.tone(980, 1280, 0.22, 0.09, 'triangle', 0.18);
    this.noise(0.32, 0.08, 3200, 0.08);
    this.vibrate('heavy');
  }

  /** Hilarious friendslop WHIP-SMACK + BOING cartoon slap sound effect! */
  playSlapHit(): void {
    // Crisp high-energy slap smack noise burst
    this.noise(0.09, 0.17, 2600, 0);
    this.noise(0.07, 0.11, 1100, 0.015);
    // Comical cartoon spring wobble right after impact!
    this.tone(580, 175, 0.12, 0.13, 'sawtooth', 0.01);
    this.tone(210, 620, 0.14, 0.11, 'sine', 0.06);
    this.tone(600, 190, 0.18, 0.09, 'triangle', 0.14);
    this.vibrate('heavy');
  }

  /** Funny swoosh when slapping empty air */
  playSlapWhiff(): void {
    this.noise(0.14, 0.07, 1400);
    this.tone(360, 150, 0.14, 0.06, 'triangle');
    this.vibrate('light');
  }

  playBounce(speed = 5): void {
    const vol = Math.min(0.08, 0.02 + speed * 0.005);
    this.tone(160, 75, 0.08, vol, 'sine');
  }

  playRim(): void {
    this.tone(620, 310, 0.14, 0.07, 'triangle');
    this.tone(910, 520, 0.09, 0.04, 'square');
  }

  playBasket(isUser: boolean): void {
    this.noise(0.22, 0.07, 2400);
    const v = isUser ? 0.1 : 0.055;
    this.tone(523.25, 523.25, 0.12, v, 'triangle', 0);
    this.tone(659.25, 659.25, 0.12, v, 'triangle', 0.07);
    this.tone(783.99, 1046.5, 0.28, v * 1.1, 'triangle', 0.14);
    if (isUser) this.vibrate('heavy');
  }

  playHuntHit(isUser: boolean): void {
    const v = isUser ? 0.12 : 0.06;
    this.tone(220, 65, 0.22, v, 'sawtooth');
    this.tone(680, 1280, 0.18, v * 0.85, 'triangle', 0.04);
    this.noise(0.14, v * 0.7, 1400);
    if (isUser) this.vibrate('heavy');
  }

  playBoost(): void {
    this.tone(260, 780, 0.22, 0.09, 'triangle');
    this.vibrate('medium');
  }

  playFeint(): void {
    this.tone(660, 190, 0.2, 0.08, 'sine');
    this.vibrate('light');
  }

  playTurbo(): void {
    this.tone(200, 1100, 0.36, 0.1, 'sawtooth');
    this.noise(0.25, 0.05, 2200);
    this.vibrate('medium');
  }

  playPowerUp(type: PowerUpType): void {
    if (type === 'freeze') {
      this.tone(1200, 1850, 0.16, 0.09, 'sine', 0);
      this.tone(1560, 2340, 0.22, 0.08, 'triangle', 0.06);
      this.noise(0.24, 0.05, 4200, 0.03);
    } else if (type === 'lightning') {
      this.tone(300, 1600, 0.18, 0.1, 'sawtooth', 0);
      this.tone(900, 2100, 0.14, 0.07, 'square', 0.07);
      this.noise(0.18, 0.07, 3000);
    } else {
      this.tone(523.25, 526, 0.35, 0.07, 'sine', 0);
      this.tone(659.25, 663, 0.35, 0.07, 'sine', 0.04);
      this.tone(783.99, 788, 0.4, 0.07, 'triangle', 0.08);
      this.tone(1046.5, 1052, 0.45, 0.06, 'sine', 0.12);
    }
    this.vibrate('medium');
  }

  playHaloDeflect(): void {
    this.tone(740, 1480, 0.16, 0.1, 'triangle');
    this.tone(320, 180, 0.18, 0.08, 'sine', 0.03);
    this.vibrate('medium');
  }

  playWin(isUser: boolean): void {
    const notes = isUser ? [523, 659, 784, 1046] : [440, 392, 349, 311];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.02, 0.28, 0.09, 'triangle', idx * 0.11);
    });
    if (isUser) this.vibrate('heavy');
  }
}

export interface AudioSettings {
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  bgmMuted: boolean;
  sfxMuted: boolean;
}

// Gentle C-major pentatonic music-box melody frequencies
const MELODY_CALM = [
  523.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 587.33,
  523.25, 0, 659.25, 783.99, 880.0, 0, 783.99, 0,
  659.25, 0, 587.33, 523.25, 440.0, 0, 523.25, 587.33,
  659.25, 0, 523.25, 0, 392.0, 0, 0, 0,
];

const MELODY_TENSION = [
  659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 783.99,
  659.25, 523.25, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99,
];

const BASS_NOTES = [261.63, 220.0, 174.61, 196.0]; // C4, A3, F3, G3

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: AudioSettings = {
    bgmVolume: 0.35,
    sfxVolume: 0.72,
    bgmMuted: false,
    sfxMuted: false,
  };
  private tension = false;
  private bgmRunning = false;
  private stepIdx = 0;
  private timerId: number | null = null;

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.bgmGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this.applyGains();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.bgmRunning) {
        this.startBGM();
      }
    } catch {
      // Safely ignore environments where Web Audio is unavailable
    }
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  public updateSettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    this.applyGains();
  }

  private applyGains(): void {
    if (!this.ctx || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const bgmTarget = this.settings.bgmMuted ? 0 : this.settings.bgmVolume * 0.28;
    const sfxTarget = this.settings.sfxMuted ? 0 : this.settings.sfxVolume;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.sfxGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.linearRampToValueAtTime(bgmTarget, now + 0.08);
    this.sfxGain.gain.linearRampToValueAtTime(sfxTarget, now + 0.04);
  }

  public setTension(inAtari: boolean): void {
    this.tension = inAtari;
  }

  private startBGM(): void {
    if (this.bgmRunning || !this.ctx || !this.bgmGain) return;
    this.bgmRunning = true;

    const tick = () => {
      if (!this.bgmRunning || !this.ctx || !this.bgmGain) return;
      if (this.ctx.state === 'running' && !this.settings.bgmMuted && this.settings.bgmVolume > 0.01) {
        this.scheduleBGMStep();
      }
      // Smooth tempo bump when a group is in 1-liberty Atari
      const intervalMs = this.tension ? 255 : 310;
      this.timerId = window.setTimeout(tick, intervalMs);
    };
    tick();
  }

  private scheduleBGMStep(): void {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime + 0.02;

    const melody = this.tension ? MELODY_TENSION : MELODY_CALM;
    const freq = melody[this.stepIdx % melody.length];

    if (freq > 0) {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = this.tension ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(this.tension ? 0.22 : 0.18, now + 0.018);
      env.gain.exponentialRampToValueAtTime(0.0001, now + (this.tension ? 0.28 : 0.42));

      osc.connect(env);
      env.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.45);
    }

    // Warm bass chord root every 4 steps
    if (this.stepIdx % 4 === 0) {
      const bassFreq = BASS_NOTES[Math.floor(this.stepIdx / 4) % BASS_NOTES.length];
      const bass = this.ctx.createOscillator();
      const bassEnv = this.ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(bassFreq, now);
      bassEnv.gain.setValueAtTime(0.0001, now);
      bassEnv.gain.exponentialRampToValueAtTime(0.16, now + 0.05);
      bassEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      bass.connect(bassEnv);
      bassEnv.connect(this.bgmGain);
      bass.start(now);
      bass.stop(now + 0.9);
    }

    // Playful soft heartbeat woodblock tick when tension is active
    if (this.tension && this.stepIdx % 2 === 0) {
      const tickOsc = this.ctx.createOscillator();
      const tickEnv = this.ctx.createGain();
      tickOsc.type = 'triangle';
      const base = this.stepIdx % 4 === 0 ? 420 : 310;
      tickOsc.frequency.setValueAtTime(base, now);
      tickOsc.frequency.exponentialRampToValueAtTime(160, now + 0.055);
      tickEnv.gain.setValueAtTime(0.0001, now);
      tickEnv.gain.exponentialRampToValueAtTime(0.18, now + 0.006);
      tickEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      tickOsc.connect(tickEnv);
      tickEnv.connect(this.bgmGain);
      tickOsc.start(now);
      tickOsc.stop(now + 0.07);
    }

    this.stepIdx++;
  }

  public stopBGM(): void {
    this.bgmRunning = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private getReadySFX(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.ctx || !this.sfxGain) {
      this.unlock();
    }
    if (!this.ctx || !this.sfxGain || this.settings.sfxMuted) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return { ctx: this.ctx, out: this.sfxGain };
  }

  public playStonePlace(isBlack: boolean): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const jitter = (Math.random() - 0.5) * 35;

    // Wooden resonant body
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    const fStart = (isBlack ? 305 : 395) + jitter;
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(isBlack ? 115 : 155, now + 0.075);

    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(0.45, now + 0.005);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(env);
    env.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);

    // Crisp short tap transient noise
    const bufSize = Math.floor(ctx.sampleRate * 0.025);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isBlack ? 1350 : 1850;
    filter.Q.value = 1.6;
    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.28, now);
    nEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

    noise.connect(filter);
    filter.connect(nEnv);
    nEnv.connect(out);
    noise.start(now);
  }

  public playCapture(count = 1): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const pops = Math.min(Math.max(count, 1), 6);
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];

    for (let i = 0; i < pops; i++) {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      const base = notes[i % notes.length];
      osc.frequency.setValueAtTime(base * 0.72, t);
      osc.frequency.exponentialRampToValueAtTime(base * 1.18, t + 0.08);
      env.gain.setValueAtTime(0.001, t);
      env.gain.exponentialRampToValueAtTime(0.32, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(env);
      env.connect(out);
      osc.start(t);
      osc.stop(t + 0.15);
    }
  }

  public playAtari(): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const freqs = [660, 880];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.08, t + 0.06);
      env.gain.setValueAtTime(0.001, t);
      env.gain.exponentialRampToValueAtTime(0.24, t + 0.01);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(env);
      env.connect(out);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  public playIllegal(): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.16);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(0.32, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(env);
    env.connect(out);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playHint(): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    [783.99, 1046.5, 1318.5].forEach((f, i) => {
      const t = now + i * 0.06;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.exponentialRampToValueAtTime(0.22, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(env);
      env.connect(out);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playUndo(): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.14);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(env);
    env.connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playButton(): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.05);
    env.gain.setValueAtTime(0.001, now);
    env.gain.exponentialRampToValueAtTime(0.16, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(env);
    env.connect(out);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playVictory(): void {
    const ready = this.getReadySFX();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.1, 0.2, 0.32, 0.46, 0.56];
    notes.forEach((f, i) => {
      const t = now + times[i];
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = i === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      env.gain.setValueAtTime(0.001, t);
      env.gain.exponentialRampToValueAtTime(0.28, t + 0.015);
      env.gain.exponentialRampToValueAtTime(0.001, t + (i === notes.length - 1 ? 0.55 : 0.24));
      osc.connect(env);
      env.connect(out);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }
}

export const soundEngine = new SoundEngine();

import { MusicTrackId, SurfaceType, VehicleKind } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engOsc1: OscillatorNode | null = null;
  private engOsc2: OscillatorNode | null = null;
  private engGain: GainNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private started = false;
  private muted = false;
  private birdTimer = 0;
  private windBoost = 0;
  private musicTrack: MusicTrackId = 'off';
  private musicTimer = 0;
  private musicStep = 0;
  private sirenTimer = 0;
  private sirenHigh = false;

  public unlock(): void {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.32;
      master.connect(ctx.destination);
      this.masterGain = master;

      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 260;
      engFilter.Q.value = 2.4;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;
      engFilter.connect(engGain);
      engGain.connect(master);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 48;
      osc1.connect(engFilter);
      osc1.start();

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 24;
      osc2.connect(engFilter);
      osc2.start();

      this.engOsc1 = osc1;
      this.engOsc2 = osc2;
      this.engFilter = engFilter;
      this.engGain = engGain;

      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const tireSrc = ctx.createBufferSource();
      tireSrc.buffer = noiseBuf;
      tireSrc.loop = true;
      const tireFilter = ctx.createBiquadFilter();
      tireFilter.type = 'bandpass';
      tireFilter.frequency.value = 600;
      tireFilter.Q.value = 0.7;
      const tireGain = ctx.createGain();
      tireGain.gain.value = 0;
      tireSrc.connect(tireFilter);
      tireFilter.connect(tireGain);
      tireGain.connect(master);
      tireSrc.start();
      this.tireFilter = tireFilter;
      this.tireGain = tireGain;

      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 340;
      const windGain = ctx.createGain();
      windGain.gain.value = 0.07;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(master);
      windSrc.start();
      this.windGain = windGain;

      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1100;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
      this.rainFilter = rainFilter;
      this.rainGain = rainGain;

      this.started = true;
    } catch {
      // ignore
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, this.ctx.currentTime, 0.06);
    }
  }

  public update(
    dt: number,
    inCar: boolean,
    kind: VehicleKind,
    speedKmh: number,
    rpmNorm: number,
    throttle: number,
    surface: SurfaceType,
    hasSportExhaust: boolean
  ): void {
    if (!this.started || !this.ctx || !this.engOsc1 || !this.engOsc2 || !this.engFilter || !this.engGain || !this.tireGain || !this.tireFilter || !this.windGain) {
      return;
    }
    const now = this.ctx.currentTime;

    if (inCar) {
      // Distinct acoustic signatures per vehicle!
      let baseF = 36 + rpmNorm * 138;
      let ratio = 0.5;
      let cutoff = (hasSportExhaust ? 380 : 250) + rpmNorm * 560;
      if (kind === 'ferndale') {
        baseF = 28 + rpmNorm * 110; // deep throaty V8 rumble!
        ratio = 1.5;
        cutoff = 420 + rpmNorm * 720;
      } else if (kind === 'hayosiko') {
        baseF = 32 + rpmNorm * 95; // diesel van chug
        ratio = 0.5;
        cutoff = 210 + rpmNorm * 380;
      } else if (kind === 'moped') {
        baseF = 76 + rpmNorm * 240; // buzzy 2-stroke Jonnez moped!
        ratio = 1.02;
        cutoff = 620 + rpmNorm * 950;
      } else if (kind === 'rusty') {
        baseF = 34 + rpmNorm * 118;
        ratio = 0.51;
        cutoff = 280 + rpmNorm * 420;
      } else if (kind === 'satsuma') {
        baseF = 44 + rpmNorm * 165;
        ratio = 0.5;
        cutoff = 340 + rpmNorm * 680;
      } else if (kind === 'truck') {
        baseF = 22 + rpmNorm * 64; // heavy Sisu diesel rumble!
        ratio = 0.5;
        cutoff = 180 + rpmNorm * 310;
      } else if (kind === 'f1') {
        baseF = 110 + rpmNorm * 390; // screaming F1 V10!
        ratio = 1.5;
        cutoff = 900 + rpmNorm * 1800;
      }
      this.engOsc1.frequency.setTargetAtTime(baseF, now, 0.04);
      this.engOsc2.frequency.setTargetAtTime(baseF * ratio, now, 0.04);
      this.engFilter.frequency.setTargetAtTime(cutoff + throttle * 180, now, 0.05);
      const vol = (kind === 'moped' ? 0.06 : kind === 'f1' ? 0.08 : 0.09) + throttle * 0.09 + rpmNorm * 0.06;
      this.engGain.gain.setTargetAtTime(vol, now, 0.06);
    } else {
      this.engGain.gain.setTargetAtTime(0, now, 0.12);
    }

    const sf = Math.min(1, Math.abs(speedKmh) / 110);
    if (inCar && sf > 0.02) {
      if (surface === 'gravel' || surface === 'sand') {
        this.tireFilter.frequency.setTargetAtTime(1150, now, 0.08);
        this.tireGain.gain.setTargetAtTime(sf * 0.22, now, 0.06);
      } else if (surface === 'grass' || surface === 'forest') {
        this.tireFilter.frequency.setTargetAtTime(520, now, 0.08);
        this.tireGain.gain.setTargetAtTime(sf * 0.15, now, 0.06);
      } else {
        this.tireFilter.frequency.setTargetAtTime(360, now, 0.08);
        this.tireGain.gain.setTargetAtTime(sf * 0.085, now, 0.06);
      }
    } else {
      this.tireGain.gain.setTargetAtTime(0, now, 0.08);
    }

    const targetWind = this.windBoost > 0.05
      ? (inCar ? 0.18 + this.windBoost * 0.18 : 0.24 + this.windBoost * 0.34)
      : (inCar ? 0.045 + sf * 0.1 : 0.075);
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.22);

    this.birdTimer -= dt;
    if (this.birdTimer <= 0 && !this.muted && this.windBoost < 0.2) {
      this.birdTimer = 4.0 + Math.random() * 6.5;
      this.playBirdChirp();
    }
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    const b = 2400 + Math.random() * 1400;
    osc.frequency.setValueAtTime(b, t);
    osc.frequency.exponentialRampToValueAtTime(b * 1.28, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(b * 0.92, t + 0.16);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.024, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  public playCrash(intensity = 0.7): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.22);
    g.gain.setValueAtTime(Math.min(0.45, 0.16 + intensity * 0.28), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  private stallBeepTimer = 0;

  public updateFlight(
    dt: number,
    isJet: boolean,
    throttle: number,
    airspeedMs: number,
    stalling: boolean
  ): void {
    if (!this.started || !this.ctx || !this.engOsc1 || !this.engOsc2 || !this.engFilter || !this.engGain || !this.tireGain || !this.windGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const speedFactor = Math.min(1, airspeedMs / 160);
    if (isJet) {
      this.engOsc1.frequency.setTargetAtTime(160 + throttle * 320 + speedFactor * 90, now, 0.08);
      this.engOsc2.frequency.setTargetAtTime(80 + throttle * 165, now, 0.08);
      this.engFilter.frequency.setTargetAtTime(520 + throttle * 1950 + speedFactor * 600, now, 0.1);
      this.engGain.gain.setTargetAtTime(0.06 + throttle * 0.11, now, 0.08);
    } else {
      this.engOsc1.frequency.setTargetAtTime(34 + throttle * 98, now, 0.06);
      this.engOsc2.frequency.setTargetAtTime(17 + throttle * 49, now, 0.06);
      this.engFilter.frequency.setTargetAtTime(220 + throttle * 480, now, 0.08);
      this.engGain.gain.setTargetAtTime(0.07 + throttle * 0.1, now, 0.08);
    }
    this.tireGain.gain.setTargetAtTime(0, now, 0.08);
    this.windGain.gain.setTargetAtTime(0.06 + speedFactor * 0.34, now, 0.15);

    if (stalling && !this.muted) {
      this.stallBeepTimer -= dt;
      if (this.stallBeepTimer <= 0) {
        this.stallBeepTimer = 0.28;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(920, now);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(now);
        osc.stop(now + 0.18);
      }
    } else {
      this.stallBeepTimer = 0;
    }
  }

  public playLandingThud(hard: number): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    g.gain.setValueAtTime(Math.min(0.4, 0.14 + hard * 0.25), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  public playGearToggle(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.28);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playHorn(pitchScale = 1): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [392 * pitchScale, 493.88 * pitchScale].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.value = 1600;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.03);
      g.gain.setValueAtTime(0.1, t + 0.26);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playDoorClick(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const st = t + i * 0.07;
      g.gain.setValueAtTime(0, st);
      g.gain.linearRampToValueAtTime(0.1, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.24);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  public playWrench(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [980, 1420].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const st = t + i * 0.06;
      g.gain.setValueAtTime(0.14, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.1);
    });
  }

  public setRainLevel(level: number): void {
    if (!this.started || !this.ctx || !this.rainGain || !this.rainFilter) return;
    const now = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(level * 0.24, now, 0.35);
    this.rainFilter.frequency.setTargetAtTime(level > 0.7 ? 750 : 1200, now, 0.35);
  }

  public playHit(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playPush(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.16);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playDrink(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.22, 0.44].forEach((off) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, t + off);
      osc.frequency.exponentialRampToValueAtTime(540, t + off + 0.11);
      g.gain.setValueAtTime(0.001, t + off);
      g.gain.linearRampToValueAtTime(0.11, t + off + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.15);
    });
  }

  public playEat(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.18, 0.36].forEach((off) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190 + Math.random() * 50, t + off);
      osc.frequency.exponentialRampToValueAtTime(90, t + off + 0.08);
      g.gain.setValueAtTime(0.09, t + off);
      g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + off);
      osc.stop(t + off + 0.11);
    });
  }

  public playThunder(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(75, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 1.1);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 180;
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.35);
  }

  public setWindLevel(level: number): void {
    this.windBoost = Math.max(0, Math.min(1, level));
  }

  public playSmokeInhale(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    // Brief lighter click
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(1600, t);
    click.frequency.exponentialRampToValueAtTime(420, t + 0.03);
    cg.gain.setValueAtTime(0.08, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    click.connect(cg);
    cg.connect(this.masterGain);
    click.start(t);
    click.stop(t + 0.045);

    // Soft filtered breath noise
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.6), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1400, t + 0.08);
    flt.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t + 0.06);
    g.gain.linearRampToValueAtTime(0.09, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    src.start(t + 0.06);
  }

  public playRadioStatic(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.22), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 2100;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    src.start(t);
  }

  public playDeathThud(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(20, t + 0.55);
    g.gain.setValueAtTime(0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.62);
  }

  public speakRadio(text: string): void {
    if (this.muted) return;
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.94;
      u.pitch = 0.92;
      u.volume = 0.55;
      window.speechSynthesis.speak(u);
    } catch {
      // fallback cleanly to subtitle only
    }
  }

  public setMusicTrack(track: MusicTrackId): void {
    this.unlock();
    this.musicTrack = track;
    this.musicStep = 0;
    this.musicTimer = 0.05;
  }

  public updateMusic(dt: number): void {
    if (!this.started || !this.ctx || !this.masterGain || this.muted || this.musicTrack === 'off') return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    const t = this.ctx.currentTime;

    if (this.musicTrack === 'folk') {
      // Kesäilta Nordic acoustic chord arpeggio (D - Bm - G - A)
      const chords = [
        [293.66, 369.99, 440.0, 587.33],
        [246.94, 293.66, 369.99, 493.88],
        [196.0, 246.94, 293.66, 392.0],
        [220.0, 277.18, 329.63, 440.0],
      ];
      const ch = chords[Math.floor(this.musicStep / 4) % chords.length];
      const f = ch[this.musicStep % 4];
      this.playNote(f, t, 0.42, 'triangle', 0.075);
      if (this.musicStep % 4 === 0) this.playNote(ch[0] * 0.5, t, 1.1, 'sine', 0.065);
      this.musicTimer = 0.34;
    } else if (this.musicTrack === 'synth') {
      // Highway 88 retro night-drive synth arpeggio (Am - F - C - G)
      const bass = [110, 110, 87.31, 87.31, 130.81, 130.81, 98.0, 98.0];
      const lead = [440, 523.25, 659.25, 523.25, 349.23, 440, 523.25, 392.0, 523.25, 659.25, 783.99, 659.25, 392, 493.88, 587.33, 493.88];
      this.playNote(bass[Math.floor(this.musicStep / 2) % bass.length], t, 0.2, 'sawtooth', 0.042, 480);
      this.playNote(lead[this.musicStep % lead.length], t, 0.18, 'triangle', 0.055, 1600);
      this.musicTimer = 0.19;
    } else if (this.musicTrack === 'chill') {
      // Serene Lakeside Sauna pentatonic chimes
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25];
      const n = notes[(this.musicStep * 3 + Math.floor(this.musicStep / 4)) % notes.length];
      this.playNote(n, t, 1.6, 'sine', 0.058);
      if (this.musicStep % 3 === 0) this.playNote(130.81, t, 2.4, 'sine', 0.04);
      this.musicTimer = 0.68;
    } else if (this.musicTrack === 'desert') {
      // Peaceful Oud-inspired Hijaz scale melody for Mecca & Dubai
      const scale = [293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 554.37, 587.33];
      const pattern = [0, 2, 3, 4, 3, 2, 1, 0, 4, 5, 4, 3, 2, 3, 2, 1];
      const f = scale[pattern[this.musicStep % pattern.length]];
      this.playNote(f, t, 0.62, 'triangle', 0.068, 920);
      if (this.musicStep % 4 === 0) this.playNote(146.83, t, 1.8, 'sine', 0.045);
      this.musicTimer = 0.44;
    }
    this.musicStep++;
  }

  private playNote(
    freq: number,
    startTime: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    cutoff = 2400
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const flt = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    flt.type = 'lowpass';
    flt.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(vol, startTime + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.03);
  }

  public updateSiren(dt: number, active: boolean): void {
    if (!active || !this.started || !this.ctx || !this.masterGain || this.muted) {
      this.sirenTimer = 0;
      return;
    }
    this.sirenTimer -= dt;
    if (this.sirenTimer <= 0) {
      this.sirenTimer = 0.48;
      this.sirenHigh = !this.sirenHigh;
      const t = this.ctx.currentTime;
      this.playNote(this.sirenHigh ? 740 : 560, t, 0.44, 'sawtooth', 0.075, 1400);
    }
  }

  public playBoxingBell(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 0.24, 0.48].forEach((off) => {
      this.playNote(1180, t + off, 0.55, 'triangle', 0.16, 4000);
      this.playNote(1760, t + off, 0.42, 'sine', 0.08, 4000);
    });
  }

  public playSalamChime(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    this.playNote(392, t, 0.55, 'sine', 0.09);
    this.playNote(587.33, t + 0.14, 0.72, 'sine', 0.085);
  }

  public dispose(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.started = false;
  }
}

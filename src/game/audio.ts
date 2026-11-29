/**
 * Synthesized Web Audio API sound engine for Tong-er Dokan (টং-এর দোকান).
 * Includes:
 * 1. A warm, soothing Lo-Fi Rhodes & Plucked Acoustic Night BGM (Fmaj7 -> Em7 -> Dm7 -> Cmaj7).
 * 2. A LayeredAmbientSoundManager that plays randomized, low-volume background tracks
 *    (distant city traffic, chirping night crickets, and faint customer chatter/teacup clinks)
 *    when in the 'playing' state.
 * 3. Crisp procedural gameplay SFX (kettle ready chime, tea pour, coin clink, monsoon rain).
 */

export class LayeredAmbientSoundManager {
  private running: boolean = false;
  private cricketTimer: number | null = null;
  private trafficTimer: number | null = null;
  private chatterTimer: number | null = null;
  private activeCustomerCount: number = 2;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  constructor(private getAudioContext: () => AudioContext | null) {}

  public setCustomerCount(count: number) {
    this.activeCustomerCount = Math.max(0, Math.min(3, count));
  }

  /**
   * Generates a warm pink-noise buffer (much softer and more natural than harsh white noise).
   */
  public getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (
      this.pinkNoiseBuffer &&
      this.pinkNoiseBuffer.sampleRate === ctx.sampleRate
    ) {
      return this.pinkNoiseBuffer;
    }
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  public start() {
    if (this.running) return;
    this.running = true;
    this.scheduleCricketLayer();
    this.scheduleTrafficLayer();
    this.scheduleChatterLayer();
  }

  public stop() {
    this.running = false;
    if (this.cricketTimer !== null) {
      clearTimeout(this.cricketTimer);
      this.cricketTimer = null;
    }
    if (this.trafficTimer !== null) {
      clearTimeout(this.trafficTimer);
      this.trafficTimer = null;
    }
    if (this.chatterTimer !== null) {
      clearTimeout(this.chatterTimer);
      this.chatterTimer = null;
    }
  }

  /**
   * Layer 1: Gentle night crickets (mellow, warm distance-filtered chirps).
   */
  private scheduleCricketLayer() {
    if (!this.running) return;
    const delay = 2600 + Math.floor(Math.random() * 3400);
    this.cricketTimer = window.setTimeout(() => {
      if (!this.running) return;
      const ctx = this.getAudioContext();
      if (ctx && ctx.state === 'running') {
        this.triggerCricketTrack(ctx);
      }
      this.scheduleCricketLayer();
    }, delay);
  }

  private triggerCricketTrack(ctx: AudioContext) {
    const now = ctx.currentTime;
    const baseFreq = 3780 + Math.random() * 220;
    const chirps = 2 + Math.floor(Math.random() * 2);

    for (let c = 0; c < chirps; c++) {
      const groupOffset = c * 0.24;
      for (let p = 0; p < 3; p++) {
        const start = now + groupOffset + p * 0.042;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq, start);
        osc.frequency.linearRampToValueAtTime(baseFreq - 60, start + 0.026);

        filter.type = 'lowpass';
        filter.frequency.value = 4100;

        gain.gain.setValueAtTime(0.0002, start);
        gain.gain.linearRampToValueAtTime(0.0065, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0002, start + 0.028);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.03);
      }
    }
  }

  /**
   * Layer 2: Distant city traffic breeze & occasional soft rickshaw bell chime.
   */
  private scheduleTrafficLayer() {
    if (!this.running) return;
    const delay = 3400 + Math.floor(Math.random() * 4000);
    this.trafficTimer = window.setTimeout(() => {
      if (!this.running) return;
      const ctx = this.getAudioContext();
      if (ctx && ctx.state === 'running') {
        this.triggerTrafficTrack(ctx);
      }
      this.scheduleTrafficLayer();
    }, delay);
  }

  private triggerTrafficTrack(ctx: AudioContext) {
    const now = ctx.currentTime;
    const roll = Math.random();

    if (roll < 0.55) {
      // Soft distant city traffic swell (warm low-passed pink noise)
      try {
        const src = ctx.createBufferSource();
        src.buffer = this.getPinkNoiseBuffer(ctx);

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(140, now);
        filter.frequency.linearRampToValueAtTime(240, now + 0.8);
        filter.frequency.linearRampToValueAtTime(130, now + 1.8);
        filter.Q.value = 1.1;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0005, now);
        gain.gain.linearRampToValueAtTime(0.022, now + 0.75);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.85);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start(now);
        src.stop(now + 1.9);
      } catch {
        // ignore
      }
    } else {
      // Gentle, musical distant rickshaw bell ("Tung-Tang" chime in fifths)
      const bellNotes = [1318.5, 1174.66]; // E6 -> D6
      bellNotes.forEach((freq, idx) => {
        const start = now + idx * 0.16;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0003, start);
        gain.gain.linearRampToValueAtTime(0.009, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0003, start + 0.32);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.34);
      });
    }
  }

  /**
   * Layer 3: Faint customer chatter ("adda" murmur) & delicate teacup-on-saucer clink.
   */
  private scheduleChatterLayer() {
    if (!this.running) return;
    const delay = 2400 + Math.floor(Math.random() * 3200);
    this.chatterTimer = window.setTimeout(() => {
      if (!this.running) return;
      const ctx = this.getAudioContext();
      if (ctx && ctx.state === 'running' && this.activeCustomerCount > 0) {
        this.triggerChatterTrack(ctx);
      }
      this.scheduleChatterLayer();
    }, delay);
  }

  private triggerChatterTrack(ctx: AudioContext) {
    const now = ctx.currentTime;

    if (Math.random() < 0.45) {
      // Delicate ceramic teacup clink on glass/saucer at the stall
      const clinkFreqs = [2349.32, 2959.96];
      clinkFreqs.forEach((freq, idx) => {
        const start = now + idx * 0.045;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0003, start);
        gain.gain.linearRampToValueAtTime(0.0085, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0003, start + 0.09);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.1);
      });
      return;
    }

    // Soft, warm cafe/adda murmur using pink noise shaped by vowel formant bandpass filters
    try {
      const syllables = 2 + Math.floor(Math.random() * 2);
      const baseLevel = 0.014 + this.activeCustomerCount * 0.004;

      for (let s = 0; s < syllables; s++) {
        const start = now + s * 0.19;
        const dur = 0.16;
        const src = ctx.createBufferSource();
        src.buffer = this.getPinkNoiseBuffer(ctx);

        const formant = ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.setValueAtTime(340 + ((s * 95) % 210), start);
        formant.Q.value = 3.5;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 720;

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0004, start);
        gain.gain.linearRampToValueAtTime(baseLevel, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0004, start + dur);

        src.connect(formant);
        formant.connect(lowpass);
        lowpass.connect(gain);
        gain.connect(ctx.destination);
        src.start(start, Math.random() * 1.2, dur + 0.02);
        src.stop(start + dur + 0.02);
      }
    } catch {
      // ignore
    }
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlockedByGesture: boolean = false;
  public muted: boolean = false;
  private bgmTimer: number | null = null;
  private isBgmPlaying: boolean = false;
  private bgmStep: number = 0;
  public readonly ambientManager: LayeredAmbientSoundManager;

  // Rain ambience nodes
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private isRainPlaying: boolean = false;

  constructor() {
    this.ambientManager = new LayeredAmbientSoundManager(() =>
      this.ensureContext(false)
    );
  }

  private ensureContext(fromUserGesture = false): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (fromUserGesture) {
      this.unlockedByGesture = true;
    }
    if (!this.unlockedByGesture) {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && fromUserGesture) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setActiveCustomerCount(count: number) {
    this.ambientManager.setCustomerCount(count);
  }

  public setMuted(mute: boolean, fromUserGesture = false) {
    this.muted = mute;
    if (mute) {
      this.stopBgmLoop();
      this.setRainAmbience(false);
    } else if (fromUserGesture) {
      this.ensureContext(true);
    }
  }

  /**
   * Plays a warm, low-pass filtered Lo-Fi Rhodes Electric Piano chord pad + soft sub-bass
   * and delicate plucked acoustic/kalimba notes at a slow, soothing cafe tempo.
   */
  private playWarmPadNote(
    audioCtx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ) {
    const osc = audioCtx.createOscillator();
    const subOsc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    // Subtle detuned sine companion for warm Rhodes chorus shimmer
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq * 1.002, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, startTime);
    filter.frequency.exponentialRampToValueAtTime(360, startTime + duration);

    gain.gain.setValueAtTime(0.0003, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0003, startTime + duration);

    osc.connect(filter);
    subOsc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(startTime);
    subOsc.start(startTime);
    osc.stop(startTime + duration + 0.04);
    subOsc.stop(startTime + duration + 0.04);
  }

  private playGentlePluckNote(
    audioCtx: AudioContext,
    freq: number,
    startTime: number
  ) {
    const osc = audioCtx.createOscillator();
    const overtone = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, startTime);
    filter.frequency.exponentialRampToValueAtTime(520, startTime + 0.85);

    // Soft kalimba / acoustic music-box envelope
    gain.gain.setValueAtTime(0.0004, startTime);
    gain.gain.linearRampToValueAtTime(0.019, startTime + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0003, startTime + 0.95);

    const overtoneGain = audioCtx.createGain();
    overtoneGain.gain.setValueAtTime(0.004, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.25);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + 1.0);
    overtone.stop(startTime + 0.3);
  }

  /**
   * Starts the warm Lo-Fi Cozy Night BGM loop + LayeredAmbientSoundManager.
   */
  public startBgmLoop(fromUserGesture = true) {
    if (this.muted) return;
    const ctx = this.ensureContext(fromUserGesture);
    if (!ctx) return;

    this.ambientManager.start();
    if (this.isBgmPlaying) return;

    this.isBgmPlaying = true;

    // 4-Bar Cozy Lo-Fi Chord Progression (16 steps total, 4 steps per bar at 720ms per step):
    // Bar 1: Fmaj7 (F3, A3, C4, E4)
    // Bar 2: Em7   (E3, G3, B3, D4)
    // Bar 3: Dm7   (D3, F3, A3, C4)
    // Bar 4: Cmaj7 (C3, E3, G3, B3)
    const chords: Record<number, number[]> = {
      0: [174.61, 220.0, 261.63, 329.63],  // Fmaj7
      4: [164.81, 196.0, 246.94, 293.66],  // Em7
      8: [146.83, 174.61, 220.0, 261.63],  // Dm7
      12: [130.81, 164.81, 196.0, 246.94], // Cmaj7
    };

    // Sparse, unhurried pentatonic melody with plenty of breathing space (0 = rest)
    const melody = [
      523.25, // C5
      0,
      659.25, // E5
      587.33, // D5
      0,
      493.88, // B4
      587.33, // D5
      0,
      440.0,  // A4
      523.25, // C5
      0,
      440.0,  // A4
      392.0,  // G4
      0,
      329.63, // E4
      0,
    ];

    const playTick = () => {
      if (this.muted || !this.isBgmPlaying) return;
      const audioCtx = this.ensureContext(false);
      if (!audioCtx || audioCtx.state !== 'running') return;

      const now = audioCtx.currentTime;
      const step = this.bgmStep % 16;
      this.bgmStep += 1;

      // Play warm Rhodes chord pad on beat 1 of each 4-beat bar
      const chordVoicing = chords[step];
      if (chordVoicing) {
        chordVoicing.forEach((freq, idx) => {
          this.playWarmPadNote(
            audioCtx,
            freq,
            now + idx * 0.035,
            2.65,
            idx === 0 ? 0.017 : 0.011
          );
        });
      }

      // Play gentle plucked melody note with soft human timing
      const melodyFreq = melody[step];
      if (melodyFreq > 0) {
        this.playGentlePluckNote(audioCtx, melodyFreq, now + 0.015);
      }
    };

    playTick();
    this.bgmTimer = window.setInterval(playTick, 720);
  }

  public stopBgmLoop() {
    this.isBgmPlaying = false;
    this.ambientManager.stop();
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  /**
   * Soft falling rain ambience during Monsoon Rain events using warm pink noise.
   */
  public setRainAmbience(active: boolean) {
    if (this.muted || !active) {
      if (this.rainSource) {
        try {
          this.rainSource.stop();
        } catch {
          // ignore
        }
        this.rainSource.disconnect();
        this.rainSource = null;
      }
      this.isRainPlaying = false;
      return;
    }

    if (this.isRainPlaying) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const buffer = this.ambientManager.getPinkNoiseBuffer(ctx);

      const rainNoise = ctx.createBufferSource();
      rainNoise.buffer = buffer;
      rainNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 820;
      filter.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.025, ctx.currentTime);

      rainNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      rainNoise.start();

      this.rainSource = rainNoise;
      this.rainGain = gain;
      this.isRainPlaying = true;
    } catch {
      // ignore audio context errors
    }
  }

  public playTap(pitchMultiplier = 1.0) {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 360 * pitchMultiplier;
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      baseFreq * 1.28,
      ctx.currentTime + 0.055
    );

    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.065);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.07);
  }

  public playPour() {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(490, ctx.currentTime + 0.14);

    gain.gain.setValueAtTime(0.13, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
  }

  public playKettleReady() {
    const ctx = this.ensureContext(false);
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    [659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.075, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.17);
    });
  }

  public playOverboilWarning() {
    const ctx = this.ensureContext(false);
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(740, now);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  public playServeSuccess(streakCount = 1) {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const now = ctx.currentTime;
    const pitchBoost = Math.min(1.3, 1 + (streakCount - 1) * 0.05);
    const notes = [523.25 * pitchBoost, 659.25 * pitchBoost, 783.99 * pitchBoost];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.15, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.19);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.2);
    });
  }

  public playError() {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.linearRampToValueAtTime(130, now + 0.16);

    filter.type = 'lowpass';
    filter.frequency.value = 480;

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playTrash() {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playDayComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.095);
      gain.gain.setValueAtTime(0.15, now + idx * 0.095);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.095 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.095);
      osc.stop(now + idx * 0.095 + 0.29);
    });
  }
}

export const soundEngine = new SoundEngine();

/**
 * Web Audio API sound engine for Tong-er Dokan (টং-এর দোকান).
 * Includes:
 * 1. A distinct, warm Lo-Fi Rhodes & Plucked Acoustic Night BGM on its own dedicated `bgmMasterGain` bus.
 * 2. A randomized ambient sound layer (`LayeredAmbientSoundManager`) that manages low-volume,
 *    continuously loopable ambient tracks ('distant-traffic.mp3', 'crickets-night.mp3', 'stall-murmur.mp3')
 *    on a separate `ambientMasterGain` bus, dynamically crossfading and mixing them in when in the
 *    'playing' state while keeping the main background music distinct.
 * 3. Crisp procedural gameplay SFX (kettle ready chime, tea pour, coin clink, monsoon rain).
 */

export type AmbientTrackFile =
  | 'distant-traffic.mp3'
  | 'crickets-night.mp3'
  | 'stall-murmur.mp3';

export interface AmbientTrackConfig {
  file: AmbientTrackFile;
  label: string;
  minVolume: number;
  maxVolume: number;
  panRange: [number, number];
}

export const AMBIENT_TRACK_CONFIGS: readonly AmbientTrackConfig[] = [
  {
    file: 'distant-traffic.mp3',
    label: 'Distant Night Traffic & Rickshaw Breeze',
    minVolume: 0.026,
    maxVolume: 0.085,
    panRange: [-0.35, 0.35],
  },
  {
    file: 'crickets-night.mp3',
    label: 'Warm Roadside Night Crickets',
    minVolume: 0.022,
    maxVolume: 0.075,
    panRange: [-0.45, 0.45],
  },
  {
    file: 'stall-murmur.mp3',
    label: 'Faint Tea Stall Adda Murmur & Ceramic Clinks',
    minVolume: 0.02,
    maxVolume: 0.08,
    panRange: [-0.25, 0.25],
  },
] as const;

interface ActiveLoopingTrack {
  config: AmbientTrackConfig;
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  pannerNode: StereoPannerNode | null;
  currentTargetVolume: number;
}

export class LayeredAmbientSoundManager {
  private running: boolean = false;
  private isPlayingState: boolean = false;
  private mixTimer: number | null = null;
  private detailTimer: number | null = null;
  private activeCustomerCount: number = 2;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private trackBuffers: Map<AmbientTrackFile, AudioBuffer> = new Map();
  private activeLoops: Map<AmbientTrackFile, ActiveLoopingTrack> = new Map();
  private ambientMasterGain: GainNode | null = null;

  constructor(
    private getAudioContext: () => AudioContext | null,
    private getDestinationNode?: (ctx: AudioContext) => AudioNode
  ) {}

  public setCustomerCount(count: number) {
    this.activeCustomerCount = Math.max(0, Math.min(3, count));
  }

  /**
   * Updates whether the game is currently in the 'playing' state.
   * Dynamically mixes in the loopable ambient tracks when 'playing',
   * and attenuates them when paused, on the title screen, or at end-of-day summary.
   */
  public setPlayingState(isPlaying: boolean) {
    this.isPlayingState = isPlaying;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    if (isPlaying) {
      if (!this.running) {
        this.start();
      } else {
        this.ensureLoopingTracks(ctx);
        this.randomizeAmbientMix(ctx);
      }
      if (this.ambientMasterGain) {
        this.ambientMasterGain.gain.cancelScheduledValues(ctx.currentTime);
        this.ambientMasterGain.gain.setTargetAtTime(1.15, ctx.currentTime, 0.6);
      }
    } else if (this.ambientMasterGain) {
      // Fade ambient layer down gently when outside 'playing' state so UI modals remain calm
      this.ambientMasterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.ambientMasterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.35);
    }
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
    const bufferSize = ctx.sampleRate * 4;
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

  /**
   * Builds a seamless, loopable AudioBuffer for each ambient track ('distant-traffic.mp3',
   * 'crickets-night.mp3', 'stall-murmur.mp3') with smooth loop boundaries so it plays
   * reliably offline/online with zero clicks or network failures.
   */
  private getOrCreateLoopBuffer(
    ctx: AudioContext,
    file: AmbientTrackFile
  ): AudioBuffer {
    const cached = this.trackBuffers.get(file);
    if (cached && cached.sampleRate === ctx.sampleRate) {
      return cached;
    }

    const durationSec = 6;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * durationSec;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (file === 'distant-traffic.mp3') {
      // Low-passed warm city rumble with smooth wave-like passing vehicle envelopes
      let lp1 = 0;
      let lp2 = 0;
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        const white = Math.random() * 2 - 1;
        lp1 = 0.985 * lp1 + 0.015 * white;
        lp2 = 0.985 * lp2 + 0.015 * lp1;
        // Seamless cyclic swell over 6 seconds
        const swell =
          0.55 +
          0.3 * Math.sin((2 * Math.PI * t) / durationSec) +
          0.15 * Math.cos((4 * Math.PI * t) / durationSec);
        // Subtle distant engine hum harmonic (110Hz + 165Hz)
        const hum =
          Math.sin(2 * Math.PI * 110 * t) * 0.04 +
          Math.sin(2 * Math.PI * 165 * t) * 0.025;
        data[i] = (lp2 * 1.4 + hum) * swell * 0.35;
      }
    } else if (file === 'crickets-night.mp3') {
      // Seamless 6-second night cricket chorus loop with soft rhythmic pulses
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        // Two gentle distant crickets at slightly offset pulse rates
        const pulseA = Math.max(0, Math.sin(2 * Math.PI * 3.5 * t));
        const subPulseA = Math.max(0, Math.sin(2 * Math.PI * 22 * t));
        const envA = Math.pow(pulseA, 4) * Math.pow(subPulseA, 2);

        const pulseB = Math.max(0, Math.sin(2 * Math.PI * 2.5 * (t + 0.4)));
        const subPulseB = Math.max(0, Math.sin(2 * Math.PI * 19 * t));
        const envB = Math.pow(pulseB, 5) * Math.pow(subPulseB, 2);

        const carrierA = Math.sin(2 * Math.PI * 3820 * t);
        const carrierB = Math.sin(2 * Math.PI * 4010 * t);

        data[i] = (carrierA * envA * 0.55 + carrierB * envB * 0.45) * 0.22;
      }
    } else {
      // 'stall-murmur.mp3': Warm, low-passed night breeze & distant tea-stall adda murmur
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        const white = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + 0.04 * white;
        b1 = 0.96 * b1 + 0.04 * b0;
        const syllableMod =
          0.5 +
          0.28 * Math.sin(2 * Math.PI * 1.5 * t) +
          0.22 * Math.sin(2 * Math.PI * 2.5 * t + 1.1);
        const formant = Math.sin(2 * Math.PI * 290 * t) * 0.08;
        data[i] = (b1 * 0.8 + formant) * syllableMod * 0.28;
      }
    }

    this.trackBuffers.set(file, buffer);
    return buffer;
  }

  private ensureLoopingTracks(ctx: AudioContext) {
    if (!this.ambientMasterGain) {
      this.ambientMasterGain = ctx.createGain();
      this.ambientMasterGain.gain.setValueAtTime(
        this.isPlayingState ? 1.15 : 0.0001,
        ctx.currentTime
      );
      const dest = this.getDestinationNode
        ? this.getDestinationNode(ctx)
        : ctx.destination;
      this.ambientMasterGain.connect(dest);
    }

    for (const config of AMBIENT_TRACK_CONFIGS) {
      if (this.activeLoops.has(config.file)) continue;

      try {
        const buffer = this.getOrCreateLoopBuffer(ctx, config.file);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;

        // Higher lowpass cutoff so small phone speakers reproduce ambient textures clearly
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value =
          config.file === 'crickets-night.mp3' ? 4600 : 1250;

        const gainNode = ctx.createGain();
        const initialVol = this.isPlayingState ? config.minVolume : 0.0001;
        gainNode.gain.setValueAtTime(initialVol, ctx.currentTime);

        let pannerNode: StereoPannerNode | null = null;
        if (typeof ctx.createStereoPanner === 'function') {
          pannerNode = ctx.createStereoPanner();
          pannerNode.pan.setValueAtTime(0, ctx.currentTime);
        }

        source.connect(filter);
        filter.connect(gainNode);
        if (pannerNode) {
          gainNode.connect(pannerNode);
          pannerNode.connect(this.ambientMasterGain);
        } else {
          gainNode.connect(this.ambientMasterGain);
        }

        // Start at a random offset within the loop so tracks never phase-lock
        source.start(0, Math.random() * buffer.duration);

        this.activeLoops.set(config.file, {
          config,
          source,
          gainNode,
          pannerNode,
          currentTargetVolume: initialVol,
        });
      } catch {
        // Ignore audio context startup errors
      }
    }
  }

  /**
   * Dynamically crossfades and randomizes which loopable ambient tracks are prominent
   * while in the 'playing' state, creating an organic, living night street soundscape.
   */
  private randomizeAmbientMix(ctx: AudioContext) {
    if (!this.running || !this.isPlayingState) return;
    this.ensureLoopingTracks(ctx);

    const now = ctx.currentTime;
    // Randomly spotlight 1 or 2 ambient layers while keeping the others at a subtle bed level
    const configs = [...AMBIENT_TRACK_CONFIGS];
    const featuredIndex = Math.floor(Math.random() * configs.length);

    configs.forEach((cfg, idx) => {
      const active = this.activeLoops.get(cfg.file);
      if (!active) return;

      const isFeatured = idx === featuredIndex || Math.random() < 0.45;
      let targetVol = isFeatured
        ? cfg.minVolume + Math.random() * (cfg.maxVolume - cfg.minVolume)
        : cfg.minVolume * (0.45 + Math.random() * 0.4);

      // Scale 'stall-murmur.mp3' by how many customers are currently waiting at the counter
      if (cfg.file === 'stall-murmur.mp3') {
        const customerFactor = this.activeCustomerCount / 3;
        targetVol *= 0.35 + customerFactor * 0.85;
      }

      active.currentTargetVolume = targetVol;
      active.gainNode.gain.cancelScheduledValues(now);
      active.gainNode.gain.setTargetAtTime(targetVol, now, 1.4);

      if (active.pannerNode) {
        const [minPan, maxPan] = cfg.panRange;
        const targetPan = minPan + Math.random() * (maxPan - minPan);
        active.pannerNode.pan.cancelScheduledValues(now);
        active.pannerNode.pan.setTargetAtTime(targetPan, now, 1.8);
      }
    });
  }

  public start() {
    if (this.running) return;
    this.running = true;
    this.isPlayingState = true;

    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'running') {
      this.ensureLoopingTracks(ctx);
      this.randomizeAmbientMix(ctx);
    }

    this.scheduleMixEvolution();
    this.scheduleOneShotStreetDetails();
  }

  public stop() {
    this.running = false;
    this.isPlayingState = false;
    if (this.mixTimer !== null) {
      clearTimeout(this.mixTimer);
      this.mixTimer = null;
    }
    if (this.detailTimer !== null) {
      clearTimeout(this.detailTimer);
      this.detailTimer = null;
    }

    this.activeLoops.forEach((loop) => {
      try {
        loop.source.stop();
      } catch {
        // ignore
      }
      loop.source.disconnect();
      loop.gainNode.disconnect();
      if (loop.pannerNode) loop.pannerNode.disconnect();
    });
    this.activeLoops.clear();

    if (this.ambientMasterGain) {
      this.ambientMasterGain.disconnect();
      this.ambientMasterGain = null;
    }
  }

  /**
   * Periodically evolves the volume balance and stereo panning of the loopable ambient tracks
   * ('distant-traffic.mp3', 'crickets-night.mp3', 'stall-murmur.mp3') every 3.5–6 seconds.
   */
  private scheduleMixEvolution() {
    if (!this.running) return;
    const delay = 3500 + Math.floor(Math.random() * 2600);
    this.mixTimer = window.setTimeout(() => {
      if (!this.running) return;
      const ctx = this.getAudioContext();
      if (ctx && ctx.state === 'running' && this.isPlayingState) {
        this.randomizeAmbientMix(ctx);
      }
      this.scheduleMixEvolution();
    }, delay);
  }

  /**
   * Adds occasional, subtle roadside one-shot accents on top of the loopable ambient beds
   * (e.g., a distant rickshaw bell chime or delicate teacup-on-saucer clink).
   */
  private scheduleOneShotStreetDetails() {
    if (!this.running) return;
    const delay = 3800 + Math.floor(Math.random() * 3600);
    this.detailTimer = window.setTimeout(() => {
      if (!this.running) return;
      const ctx = this.getAudioContext();
      if (ctx && ctx.state === 'running' && this.isPlayingState) {
        this.triggerSubtleStreetAccent(ctx);
      }
      this.scheduleOneShotStreetDetails();
    }, delay);
  }

  private triggerSubtleStreetAccent(ctx: AudioContext) {
    if (!this.ambientMasterGain) return;
    const now = ctx.currentTime;
    const roll = Math.random();

    if (roll < 0.5) {
      // Gentle distant rickshaw bell ("Tung-Tang" fifth chime)
      const bellNotes = [1318.5, 1174.66]; // E6 -> D6
      bellNotes.forEach((freq, idx) => {
        const start = now + idx * 0.16;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0004, start);
        gain.gain.linearRampToValueAtTime(0.026, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0004, start + 0.3);

        osc.connect(gain);
        gain.connect(this.ambientMasterGain!);
        osc.start(start);
        osc.stop(start + 0.32);
      });
    } else if (this.activeCustomerCount > 0) {
      // Delicate ceramic teacup clink on glass/saucer at the stall
      const clinkFreqs = [2349.32, 2959.96];
      clinkFreqs.forEach((freq, idx) => {
        const start = now + idx * 0.045;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0004, start);
        gain.gain.linearRampToValueAtTime(0.024, start + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0004, start + 0.09);

        osc.connect(gain);
        gain.connect(this.ambientMasterGain!);
        osc.start(start);
        osc.stop(start + 0.1);
      });
    }
  }

  public getActiveTrackNames(): AmbientTrackFile[] {
    return Array.from(this.activeLoops.keys());
  }
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private unlockedByGesture: boolean = false;
  private iosBufferUnlocked: boolean = false;
  public muted: boolean = false;
  public phoneSpeakerBoost: boolean = true;
  private bgmTimer: number | null = null;
  private isBgmPlaying: boolean = false;
  private bgmStep: number = 0;
  private bgmMasterGain: GainNode | null = null;
  private masterOutputGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  public readonly ambientManager: LayeredAmbientSoundManager;

  // Rain ambience nodes
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private isRainPlaying: boolean = false;

  constructor() {
    this.ambientManager = new LayeredAmbientSoundManager(
      () => this.ensureContext(false),
      (ctx) => this.getMasterOutputBus(ctx)
    );
    this.attachMobileAudioUnlockListeners();
  }

  private attachMobileAudioUnlockListeners() {
    if (typeof window === 'undefined') return;
    const unlockHandler = () => {
      if (this.muted) return;
      const ctx = this.ensureContext(true);
      if (ctx && !this.iosBufferUnlocked) {
        try {
          const silentBuf = ctx.createBuffer(1, 1, 22050);
          const src = ctx.createBufferSource();
          src.buffer = silentBuf;
          src.connect(ctx.destination);
          src.start(0);
          this.iosBufferUnlocked = true;
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('touchstart', unlockHandler, { passive: true });
    window.addEventListener('touchend', unlockHandler, { passive: true });
    window.addEventListener('pointerdown', unlockHandler, { passive: true });
    window.addEventListener('keydown', unlockHandler, { passive: true });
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
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Master output bus with DynamicsCompressorNode + mobile speaker boost
   * so phone speakers sound loud, warm, and crystal clear without clipping.
   */
  public getMasterOutputBus(ctx: AudioContext): AudioNode {
    if (!this.masterOutputGain) {
      this.masterOutputGain = ctx.createGain();
      const targetBoost = this.phoneSpeakerBoost ? 2.15 : 1.25;
      this.masterOutputGain.gain.setValueAtTime(targetBoost, ctx.currentTime);

      if (typeof ctx.createDynamicsCompressor === 'function') {
        this.masterCompressor = ctx.createDynamicsCompressor();
        this.masterCompressor.threshold.setValueAtTime(-18, ctx.currentTime);
        this.masterCompressor.knee.setValueAtTime(12, ctx.currentTime);
        this.masterCompressor.ratio.setValueAtTime(4, ctx.currentTime);
        this.masterCompressor.attack.setValueAtTime(0.003, ctx.currentTime);
        this.masterCompressor.release.setValueAtTime(0.18, ctx.currentTime);

        this.masterOutputGain.connect(this.masterCompressor);
        this.masterCompressor.connect(ctx.destination);
      } else {
        this.masterOutputGain.connect(ctx.destination);
      }
    }
    return this.masterOutputGain;
  }

  public setPhoneSpeakerBoost(enabled: boolean) {
    this.phoneSpeakerBoost = enabled;
    const ctx = this.ensureContext(false);
    if (ctx && this.masterOutputGain) {
      const targetBoost = enabled ? 2.15 : 1.25;
      this.masterOutputGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterOutputGain.gain.setTargetAtTime(
        targetBoost,
        ctx.currentTime,
        0.08
      );
    }
  }

  private getBgmMasterBus(ctx: AudioContext): GainNode {
    if (!this.bgmMasterGain) {
      this.bgmMasterGain = ctx.createGain();
      this.bgmMasterGain.gain.setValueAtTime(1.25, ctx.currentTime);
      this.bgmMasterGain.connect(this.getMasterOutputBus(ctx));
    }
    return this.bgmMasterGain;
  }

  public setActiveCustomerCount(count: number) {
    this.ambientManager.setCustomerCount(count);
  }

  /**
   * Synchronizes the audio engine with the current game state ('title' | 'playing' | 'paused' | 'gameover').
   * Ensures the randomized loopable ambient tracks ('distant-traffic.mp3', 'crickets-night.mp3', 'stall-murmur.mp3')
   * dynamically mix in during 'playing' while keeping the main BGM distinct.
   */
  public syncGameState(state: 'title' | 'playing' | 'paused' | 'gameover') {
    this.ambientManager.setPlayingState(state === 'playing');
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
   * Plays a warm Lo-Fi Rhodes Electric Piano chord pad + octave harmonic shimmer
   * so chords cut through clearly even on small mobile phone speakers.
   */
  private playWarmPadNote(
    audioCtx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ) {
    const bgmBus = this.getBgmMasterBus(audioCtx);
    const osc = audioCtx.createOscillator();
    const subOsc = audioCtx.createOscillator();
    const upperHarmonic = audioCtx.createOscillator();
    const upperGain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    // Subtle detuned sine companion for warm Rhodes chorus shimmer
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(freq * 1.003, startTime);

    // Octave-up harmonic ensures small phone transducers reproduce lower chords clearly
    upperHarmonic.type = 'triangle';
    upperHarmonic.frequency.setValueAtTime(freq * 2, startTime);
    upperGain.gain.setValueAtTime(0.42, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1480, startTime);
    filter.frequency.exponentialRampToValueAtTime(680, startTime + duration);

    gain.gain.setValueAtTime(0.0005, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration);

    osc.connect(filter);
    subOsc.connect(filter);
    upperHarmonic.connect(upperGain);
    upperGain.connect(filter);
    filter.connect(gain);
    gain.connect(bgmBus);

    osc.start(startTime);
    subOsc.start(startTime);
    upperHarmonic.start(startTime);
    osc.stop(startTime + duration + 0.04);
    subOsc.stop(startTime + duration + 0.04);
    upperHarmonic.stop(startTime + duration + 0.04);
  }

  private playGentlePluckNote(
    audioCtx: AudioContext,
    freq: number,
    startTime: number
  ) {
    const bgmBus = this.getBgmMasterBus(audioCtx);
    const osc = audioCtx.createOscillator();
    const overtone = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, startTime);
    filter.frequency.exponentialRampToValueAtTime(780, startTime + 0.85);

    // Clear kalimba / acoustic music-box envelope audible on phone speakers
    gain.gain.setValueAtTime(0.0008, startTime);
    gain.gain.linearRampToValueAtTime(0.082, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.95);

    const overtoneGain = audioCtx.createGain();
    overtoneGain.gain.setValueAtTime(0.024, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0002, startTime + 0.28);

    osc.connect(filter);
    overtone.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(gain);
    gain.connect(bgmBus);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + 1.0);
    overtone.stop(startTime + 0.32);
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
            idx === 0 ? 0.064 : 0.048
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
    if (this.bgmMasterGain) {
      this.bgmMasterGain.disconnect();
      this.bgmMasterGain = null;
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
      filter.frequency.value = 960;
      filter.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.075, ctx.currentTime);

      rainNoise.connect(filter);
      filter.connect(gain);
      gain.connect(this.getMasterOutputBus(ctx));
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

    const dest = this.getMasterOutputBus(ctx);
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    overtone.type = 'sine';
    const baseFreq = 420 * pitchMultiplier;
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(
      baseFreq * 1.32,
      ctx.currentTime + 0.065
    );
    overtone.frequency.setValueAtTime(baseFreq * 2, ctx.currentTime);

    gain.gain.setValueAtTime(0.32, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.075);

    osc.connect(gain);
    overtone.connect(gain);
    gain.connect(dest);
    osc.start();
    overtone.start();
    osc.stop(ctx.currentTime + 0.08);
    overtone.stop(ctx.currentTime + 0.08);
  }

  public playPour() {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const dest = this.getMasterOutputBus(ctx);
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    overtone.type = 'sine';
    osc.frequency.setValueAtTime(310, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(620, ctx.currentTime + 0.16);
    overtone.frequency.setValueAtTime(620, ctx.currentTime);
    overtone.frequency.linearRampToValueAtTime(1180, ctx.currentTime + 0.16);

    gain.gain.setValueAtTime(0.36, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);

    osc.connect(gain);
    overtone.connect(gain);
    gain.connect(dest);
    osc.start();
    overtone.start();
    osc.stop(ctx.currentTime + 0.19);
    overtone.stop(ctx.currentTime + 0.19);
  }

  public playKettleReady() {
    const ctx = this.ensureContext(false);
    if (!ctx || ctx.state !== 'running') return;

    const dest = this.getMasterOutputBus(ctx);
    const now = ctx.currentTime;
    [659.25, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.28, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.19);
    });
  }

  public playOverboilWarning() {
    const ctx = this.ensureContext(false);
    if (!ctx || ctx.state !== 'running') return;

    const dest = this.getMasterOutputBus(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(780, now);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playServeSuccess(streakCount = 1) {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const dest = this.getMasterOutputBus(ctx);
    const now = ctx.currentTime;
    const pitchBoost = Math.min(1.3, 1 + (streakCount - 1) * 0.05);
    const notes = [523.25 * pitchBoost, 659.25 * pitchBoost, 783.99 * pitchBoost];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      overtone.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      overtone.frequency.setValueAtTime(freq * 2, now + idx * 0.06);
      gain.gain.setValueAtTime(0.38, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.21);
      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.06);
      overtone.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.22);
      overtone.stop(now + idx * 0.06 + 0.22);
    });
  }

  public playError() {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const dest = this.getMasterOutputBus(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(145, now + 0.17);

    filter.type = 'lowpass';
    filter.frequency.value = 820;

    gain.gain.setValueAtTime(0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playTrash() {
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    const dest = this.getMasterOutputBus(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.13);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playDayComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const dest = this.getMasterOutputBus(ctx);
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.095);
      gain.gain.setValueAtTime(0.38, now + idx * 0.095);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.095 + 0.3);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.095);
      osc.stop(now + idx * 0.095 + 0.31);
    });
  }
}

export const soundEngine = new SoundEngine();

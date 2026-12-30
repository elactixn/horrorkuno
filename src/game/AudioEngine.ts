import type { EntityType } from './types';

/**
 * Zero-stutter procedural Web Audio API horror soundscape & pre-warmed SFX buffer synthesizer.
 * All one-shot AudioBuffers are baked ONCE on the first user click (Title Screen) so
 * picking up items triggers a lightweight AudioBufferSourceNode with zero GC or hitching.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private tinnitusOsc: OscillatorNode | null = null;
  private tinnitusGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private humGain: GainNode | null = null;

  // Pre-warmed reusable AudioBuffers (zero allocation at runtime!)
  private noiseBuffer: AudioBuffer | null = null;
  private pickupKeyBuffer: AudioBuffer | null = null;
  private pickupAmuletBuffer: AudioBuffer | null = null;
  private pickupSampaguitaBuffer: AudioBuffer | null = null;
  private pickupPaperBuffer: AudioBuffer | null = null;
  private clickOnBuffer: AudioBuffer | null = null;
  private clickOffBuffer: AudioBuffer | null = null;
  private hoofbeatBuffer: AudioBuffer | null = null;
  private chainSnapBuffer: AudioBuffer | null = null;
  private frogCroakBuffer: AudioBuffer | null = null;
  private clockTickBuffer: AudioBuffer | null = null;
  private gateSlamBuffer: AudioBuffer | null = null;

  private muted = false;
  private volume = 0.72;
  private initialized = false;
  private heartbeatAcc = 0;
  private bambooAcc = 0;
  private creakAcc = 0;
  private frogAcc = 0;
  private thunderAcc = 0;
  private critterAcc = 0;
  private clockAcc = 0;
  private radioNoteAcc = 0;
  private radioNoteIdx = 0;

  // Melancholic 1980s Filipino Kundiman minor-key ballad motif (played softly through Waiting Shed radio)
  private readonly balladFreqs = [
    261.63, 293.66, 311.13, 293.66, 261.63, 246.94, 196.0, 220.0,
    246.94, 261.63, 311.13, 349.23, 392.0, 311.13, 293.66, 261.63,
  ];

  private speechUnlocked = false;
  private voiceMuted = false;
  private preferredVoice: SpeechSynthesisVoice | null = null;
  private preferredFemaleVoice: SpeechSynthesisVoice | null = null;
  private preferredMaleVoice: SpeechSynthesisVoice | null = null;

  public init(): void {
    this.unlockSpeechSynthesis();
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.55;
      this.ambientFilter = this.ctx.createBiquadFilter();
      this.ambientFilter.type = 'lowpass';
      this.ambientFilter.frequency.value = 18000;
      this.ambientFilter.Q.value = 0.85;
      this.ambientGain.connect(this.ambientFilter);
      this.ambientFilter.connect(this.masterGain);

      this.prewarmBuffers(this.ctx);
      this.setupAmbientBeds();
      this.setupTinnitusChannel();
      this.initialized = true;
    } catch {
      // Browser audio unavailable
    }
  }

  private prewarmBuffers(ctx: AudioContext): void {
    const sr = ctx.sampleRate;

    // 1. Pink-ish rain/wind noise buffer (3s loop)
    this.noiseBuffer = ctx.createBuffer(1, Math.floor(sr * 3), sr);
    const nData = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < nData.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      nData[i] = (b0 + b1 + b2 + white * 0.12) * 0.8;
    }

    // 2. Pickup chime buffers (baked once, zero runtime Oscillator creation)
    this.pickupKeyBuffer = this.bakeToneSequence(ctx, [1320, 1760], 0.08, 0.34, 'triangle');
    this.pickupAmuletBuffer = this.bakeToneSequence(ctx, [293.66, 349.23, 440], 0.08, 0.42, 'sine');
    this.pickupSampaguitaBuffer = this.bakeToneSequence(
      ctx,
      [523.25, 659.25, 783.99, 1046.5],
      0.08,
      0.62,
      'sine'
    );

    // 3. Paper rustle buffer
    this.pickupPaperBuffer = this.bakeFilteredNoise(ctx, 0.22, 0.25, 0.14);

    // 4. Flashlight click buffers
    this.clickOnBuffer = this.bakeClick(ctx, 1380, 220, 0.04);
    this.clickOffBuffer = this.bakeClick(ctx, 920, 180, 0.04);

    // 5. Hoofbeat thump + mud crack buffer
    const hLen = Math.floor(sr * 0.28);
    this.hoofbeatBuffer = ctx.createBuffer(1, hLen, sr);
    const hData = this.hoofbeatBuffer.getChannelData(0);
    for (let i = 0; i < hLen; i++) {
      const t = i / sr;
      const env = Math.exp(-t * 14);
      const sub = Math.sin(2 * Math.PI * (92 - t * 210) * t) * 0.7;
      const crack = (Math.random() * 2 - 1) * Math.exp(-t * 28) * 0.4;
      hData[i] = (sub + crack) * env;
    }

    // 6. Bolt-cutter metallic chain snap buffer
    const cLen = Math.floor(sr * 0.32);
    this.chainSnapBuffer = ctx.createBuffer(1, cLen, sr);
    const cData = this.chainSnapBuffer.getChannelData(0);
    for (let i = 0; i < cLen; i++) {
      const t = i / sr;
      const env = Math.exp(-t * 11);
      const clang =
        Math.sin(2 * Math.PI * 1120 * t) * 0.32 +
        Math.sin(2 * Math.PI * 2410 * t) * 0.22 +
        (Math.random() * 2 - 1) * Math.exp(-t * 45) * 0.55;
      cData[i] = clang * env;
    }

    // 7. Distant provincial frog croak buffer
    const fLen = Math.floor(sr * 0.24);
    this.frogCroakBuffer = ctx.createBuffer(1, fLen, sr);
    const fData = this.frogCroakBuffer.getChannelData(0);
    for (let i = 0; i < fLen; i++) {
      const t = i / sr;
      const env = Math.sin((i / fLen) * Math.PI);
      const mod = Math.sin(2 * Math.PI * 28 * t) > 0 ? 1 : 0.25;
      fData[i] = Math.sin(2 * Math.PI * 245 * t) * mod * env * 0.14;
    }

    // 8. Interior antique grandfather clock tick buffer
    const clLen = Math.floor(sr * 0.06);
    this.clockTickBuffer = ctx.createBuffer(1, clLen, sr);
    const clData = this.clockTickBuffer.getChannelData(0);
    for (let i = 0; i < clLen; i++) {
      const t = i / sr;
      clData[i] = Math.sin(2 * Math.PI * 820 * t) * Math.exp(-t * 95) * 0.18;
    }

    // 9. Heavy metallic iron gate slam buffer
    const gsLen = Math.floor(sr * 0.65);
    this.gateSlamBuffer = ctx.createBuffer(1, gsLen, sr);
    const gsData = this.gateSlamBuffer.getChannelData(0);
    for (let i = 0; i < gsLen; i++) {
      const t = i / sr;
      const clang =
        Math.sin(2 * Math.PI * 88 * t) * Math.exp(-t * 6) * 0.5 +
        Math.sin(2 * Math.PI * 310 * t) * Math.exp(-t * 14) * 0.25 +
        (Math.random() * 2 - 1) * Math.exp(-t * 18) * 0.45;
      gsData[i] = clang * 0.65;
    }
  }

  private bakeToneSequence(
    ctx: AudioContext,
    freqs: number[],
    stepSec: number,
    noteDur: number,
    wave: 'sine' | 'triangle'
  ): AudioBuffer {
    const sr = ctx.sampleRate;
    const totalLen = Math.floor(sr * (freqs.length * stepSec + noteDur));
    const buf = ctx.createBuffer(1, totalLen, sr);
    const data = buf.getChannelData(0);
    freqs.forEach((freq, idx) => {
      const start = Math.floor(idx * stepSec * sr);
      const len = Math.floor(noteDur * sr);
      for (let i = 0; i < len && start + i < totalLen; i++) {
        const t = i / sr;
        const env = Math.min(1, t / 0.014) * Math.exp(-t * (4.5 / noteDur));
        const phase = 2 * Math.PI * freq * t;
        const sample =
          wave === 'triangle'
            ? (2 / Math.PI) * Math.asin(Math.sin(phase))
            : Math.sin(phase);
        data[start + i] += sample * env * 0.22;
      }
    });
    return buf;
  }

  private bakeFilteredNoise(
    ctx: AudioContext,
    seconds: number,
    gain: number,
    decay: number
  ): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const white = Math.random() * 2 - 1;
      const high = white - prev;
      prev = white * 0.72;
      const env = Math.min(1, t / 0.02) * Math.exp(-t / Math.max(0.02, decay));
      data[i] = high * env * gain;
    }
    return buf;
  }

  private bakeClick(ctx: AudioContext, startHz: number, endHz: number, seconds: number): AudioBuffer {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const k = i / len;
      const hz = startHz * Math.pow(endHz / startHz, k);
      phase += (2 * Math.PI * hz) / sr;
      data[i] = (Math.sin(phase) >= 0 ? 1 : -1) * Math.exp(-t * 85) * 0.2;
    }
    return buf;
  }

  private playBufferFast(buffer: AudioBuffer | null, gainVal = 1.0, pan = 0): void {
    if (!this.ctx || !this.masterGain || !buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    if (gainVal !== 1.0 || pan !== 0) {
      const g = this.ctx.createGain();
      g.gain.value = gainVal;
      src.connect(g);
      if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        g.connect(p);
        p.connect(this.masterGain);
      } else {
        g.connect(this.masterGain);
      }
    } else {
      src.connect(this.masterGain);
    }
    src.start();
  }

  /**
   * Sync Web Audio 3D AudioListener directly to the player's camera position & facing vectors.
   */
  public updateListener(
    pos: { x: number; y: number; z: number },
    forward: { x: number; y: number; z: number },
    up: { x: number; y: number; z: number }
  ): void {
    if (!this.ctx || !this.initialized) return;
    const l = this.ctx.listener;
    const now = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, now, 0.02);
      l.positionY.setTargetAtTime(pos.y, now, 0.02);
      l.positionZ.setTargetAtTime(pos.z, now, 0.02);
      l.forwardX.setTargetAtTime(forward.x, now, 0.02);
      l.forwardY.setTargetAtTime(forward.y, now, 0.02);
      l.forwardZ.setTargetAtTime(forward.z, now, 0.02);
      l.upX.setTargetAtTime(up.x, now, 0.02);
      l.upY.setTargetAtTime(up.y, now, 0.02);
      l.upZ.setTargetAtTime(up.z, now, 0.02);
    } else if (typeof l.setPosition === 'function') {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  private createSpatialPanner(
    pos: { x: number; y: number; z: number },
    refDistance = 3.0,
    maxDistance = 36.0
  ): PannerNode | null {
    if (!this.ctx || typeof this.ctx.createPanner !== 'function') return null;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = refDistance;
    panner.maxDistance = maxDistance;
    panner.rolloffFactor = 1.35;
    if (panner.positionX) {
      panner.positionX.value = pos.x;
      panner.positionY.value = pos.y;
      panner.positionZ.value = pos.z;
    } else if (typeof panner.setPosition === 'function') {
      panner.setPosition(pos.x, pos.y, pos.z);
    }
    return panner;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
    if (muted) this.stopSpeech();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVoiceMuted(muted: boolean): void {
    this.voiceMuted = muted;
    if (muted) this.stopSpeech();
  }

  public isVoiceMuted(): boolean {
    return this.voiceMuted;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  // =========================================================================
  // BUILT-IN BROWSER speechSynthesis VOICED NPC & WHISPER ENGINE (Zero MP3s)
  // =========================================================================
  private refreshSpeechVoices(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return;

    const phVoice = voices.find((v) => /en-ph|fil|tl-ph|tagalog/i.test(v.lang) || /filipino|philippines/i.test(v.name));
    const enVoices = voices.filter((v) => /^en/i.test(v.lang));
    this.preferredVoice = phVoice ?? enVoices[0] ?? voices[0] ?? null;

    this.preferredFemaleVoice =
      phVoice ??
      enVoices.find((v) => /female|samantha|victoria|karen|zira|aria|jenny|moira|tessa/i.test(v.name)) ??
      this.preferredVoice;

    this.preferredMaleVoice =
      phVoice ??
      enVoices.find((v) => /male|daniel|david|mark|alex|fred|george|guy/i.test(v.name)) ??
      this.preferredVoice;
  }

  public unlockSpeechSynthesis(): void {
    if (this.speechUnlocked) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.speechUnlocked = true;
    try {
      this.refreshSpeechVoices();
      window.speechSynthesis.onvoiceschanged = () => this.refreshSpeechVoices();
      // Silent unlock nudge on first user gesture
      const dummy = new SpeechSynthesisUtterance('');
      dummy.volume = 0;
      window.speechSynthesis.speak(dummy);
    } catch {
      // ignore unsupported browser synthesis
    }
  }

  public stopSpeech(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }

  private playSpeechStaticBed(durationSec: number, gainLevel = 0.055): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = Math.min(9.0, Math.max(1.2, durationSec));
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1480;
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainLevel, now + 0.18);
    g.gain.setValueAtTime(gainLevel, now + Math.max(0.25, dur - 0.35));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.2, dur + 0.05);
  }

  public speakCharacterLine(
    profile: 'mang_ernesto' | 'aling_pilar' | 'lola_soling' | 'radio' | 'whisper' | 'well_cry' | 'narrator',
    text: string,
    opts?: { cancelPrevious?: boolean }
  ): void {
    if (this.muted || this.voiceMuted) return;
    if (!text.trim()) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    this.unlockSpeechSynthesis();
    if (!this.preferredVoice) this.refreshSpeechVoices();

    const shouldCancel = opts?.cancelPrevious !== false;
    try {
      if (shouldCancel) {
        window.speechSynthesis.cancel();
      }
      const utter = new SpeechSynthesisUtterance(text);
      const volScale = Math.max(0.1, Math.min(1, this.volume));

      switch (profile) {
        case 'mang_ernesto':
          utter.pitch = 0.78;
          utter.rate = 0.88;
          utter.volume = 0.9 * volScale;
          if (this.preferredMaleVoice) utter.voice = this.preferredMaleVoice;
          break;
        case 'aling_pilar':
          utter.pitch = 1.05;
          utter.rate = 0.82;
          utter.volume = 0.85 * volScale;
          if (this.preferredFemaleVoice) utter.voice = this.preferredFemaleVoice;
          break;
        case 'lola_soling':
          utter.pitch = 0.72;
          utter.rate = 0.74;
          utter.volume = 0.9 * volScale;
          if (this.preferredFemaleVoice) utter.voice = this.preferredFemaleVoice;
          break;
        case 'radio':
          utter.pitch = 0.70 + Math.random() * 0.14;
          utter.rate = 0.72 + Math.random() * 0.08;
          utter.volume = 0.65 * volScale;
          if (this.preferredMaleVoice) utter.voice = this.preferredMaleVoice;
          this.playSpeechStaticBed(Math.min(8.0, Math.max(2.2, text.length * 0.068)), 0.075);
          break;
        case 'well_cry':
          utter.pitch = 0.78 + Math.random() * 0.07;
          utter.rate = 0.70 + Math.random() * 0.06;
          utter.volume = 0.62 * volScale;
          if (this.preferredFemaleVoice) utter.voice = this.preferredFemaleVoice;
          this.playSpeechStaticBed(Math.min(5.5, Math.max(2.0, text.length * 0.075)), 0.045);
          break;
        case 'whisper':
          utter.pitch = 0.65 + Math.random() * 0.18;
          utter.rate = 0.71 + Math.random() * 0.09;
          utter.volume = 0.56 * volScale;
          if (this.preferredFemaleVoice) utter.voice = this.preferredFemaleVoice;
          this.playSpeechStaticBed(Math.min(5.0, Math.max(1.8, text.length * 0.072)), 0.05);
          break;
        case 'narrator':
          utter.pitch = 0.80;
          utter.rate = 0.84;
          utter.volume = 0.76 * volScale;
          if (this.preferredVoice) utter.voice = this.preferredVoice;
          break;
      }

      if (utter.voice) utter.lang = utter.voice.lang;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synthesis playback failures
    }
  }

  private setupAmbientBeds(): void {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer) return;

    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 115;
    this.droneFilter.Q.value = 3.2;

    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.22;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 41.2;

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 61.5;

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneFilter.connect(droneGain);
    droneGain.connect(this.ambientGain);
    this.droneOsc1.start();
    this.droneOsc2.start();

    const rainSource = this.ctx.createBufferSource();
    rainSource.buffer = this.noiseBuffer;
    rainSource.loop = true;

    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1900;
    rainFilter.Q.value = 0.55;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.16;

    rainSource.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    rainSource.start();

    const windSource = this.ctx.createBufferSource();
    windSource.buffer = this.noiseBuffer;
    windSource.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 4.5;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.2;

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(this.windFilter.frequency);
    lfo.start();

    windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ambientGain);
    windSource.start();

    // Waiting Shed AM Radio static bed (faded dynamically by distance)
    const radioStatic = this.ctx.createBufferSource();
    radioStatic.buffer = this.noiseBuffer;
    radioStatic.loop = true;
    const rBand = this.ctx.createBiquadFilter();
    rBand.type = 'bandpass';
    rBand.frequency.value = 1400;
    rBand.Q.value = 2.6;
    this.radioGain = this.ctx.createGain();
    this.radioGain.gain.value = 0;
    radioStatic.connect(rBand);
    rBand.connect(this.radioGain);
    this.radioGain.connect(this.ambientGain);
    radioStatic.start();

    // Subtle 60Hz provincial streetlight electric hum (faded near plaza/waiting shed bulbs)
    const humOsc = this.ctx.createOscillator();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 60;
    const humLp = this.ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.value = 140;
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0;
    humOsc.connect(humLp);
    humLp.connect(this.humGain);
    this.humGain.connect(this.ambientGain);
    humOsc.start();
  }

  private setupTinnitusChannel(): void {
    if (!this.ctx || !this.masterGain) return;
    this.tinnitusOsc = this.ctx.createOscillator();
    this.tinnitusOsc.type = 'sine';
    this.tinnitusOsc.frequency.value = 2860;

    this.tinnitusGain = this.ctx.createGain();
    this.tinnitusGain.gain.value = 0;

    this.tinnitusOsc.connect(this.tinnitusGain);
    this.tinnitusGain.connect(this.masterGain);
    this.tinnitusOsc.start();
  }

  public update(params: {
    dt: number;
    indoors: boolean;
    zone?: 'exterior' | 'interior' | 'balete';
    dangerLevel: number;
    gazeTerror: number;
    sanity: number;
    radioProximity?: number; // 0..1 near Waiting Shed radio
    lampProximity?: number; // 0..1 near amber streetlamps
    deadSilence?: boolean; // Tikbalang 1.5s eerie pre-lunge silence
  }): void {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const zone = params.zone ?? (params.indoors ? 'interior' : 'exterior');
    const silenceMul = params.deadSilence ? 0.08 : 1.0;

    if (this.rainGain) {
      const targetRain = (zone === 'interior' ? 0.048 : zone === 'balete' ? 0.14 : 0.2) * silenceMul;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.28);
    }
    if (this.windGain) {
      const targetWind = (zone === 'balete' ? 0.34 : zone === 'interior' ? 0.075 : 0.19) * silenceMul;
      this.windGain.gain.setTargetAtTime(targetWind, now, 0.28);
    }
    if (this.humGain) {
      this.humGain.gain.setTargetAtTime((params.lampProximity ?? 0) * 0.045 * silenceMul, now, 0.18);
    }
    if (this.droneFilter) {
      const zoneBase = zone === 'balete' ? 145 : zone === 'interior' ? 105 : 90;
      const targetCutoff = zoneBase + params.dangerLevel * 290 + (1 - params.sanity / 100) * 120;
      this.droneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.18);
    }

    if (this.tinnitusGain && this.tinnitusOsc) {
      this.tinnitusGain.gain.setTargetAtTime(params.gazeTerror * 0.15, now, 0.08);
      this.tinnitusOsc.frequency.setTargetAtTime(2650 + params.gazeTerror * 640, now, 0.1);
    }

    // Waiting Shed 1980s crackling Filipino radio ballad
    const radioProx = params.radioProximity ?? 0;
    if (this.radioGain) {
      this.radioGain.gain.setTargetAtTime(radioProx * 0.095, now, 0.2);
    }
    if (radioProx > 0.08 && !params.deadSilence) {
      this.radioNoteAcc += params.dt;
      if (this.radioNoteAcc >= 0.72) {
        this.radioNoteAcc = 0;
        const freq = this.balladFreqs[this.radioNoteIdx % this.balladFreqs.length];
        this.radioNoteIdx += 1;
        this.playRadioNote(freq * (1 + (Math.random() - 0.5) * 0.03), radioProx);
      }
    }

    // Dynamic proximity-reactive heartbeat
    const stress = Math.max(params.dangerLevel, Math.max(0, (68 - params.sanity) / 68));
    if (stress > 0.18 && !params.deadSilence) {
      const bpm = 58 + stress * 92;
      this.heartbeatAcc += params.dt;
      if (this.heartbeatAcc >= 60 / bpm) {
        this.heartbeatAcc = 0;
        this.playHeartbeat(0.18 + stress * 0.56);
      }
    }

    if (zone !== 'interior' && !params.deadSilence) {
      this.bambooAcc += params.dt;
      if (this.bambooAcc > 4.8 + Math.random() * 5.2) {
        this.bambooAcc = 0;
        this.playBambooClack(0.13 + Math.random() * 0.1);
      }
      this.frogAcc += params.dt;
      if (this.frogAcc > 2.6 + Math.random() * 3.8) {
        this.frogAcc = 0;
        this.playBufferFast(this.frogCroakBuffer, 0.45, Math.random() * 1.4 - 0.7);
      }
      this.critterAcc += params.dt;
      if (this.critterAcc > 26 + Math.random() * 24) {
        this.critterAcc = 0;
        this.playDistantHowlOrRooster(Math.random() < 0.55);
      }
    } else if (zone === 'interior' && !params.deadSilence) {
      this.creakAcc += params.dt;
      if (this.creakAcc > 5.8 + Math.random() * 6.5) {
        this.creakAcc = 0;
        this.playFloorCreak(0.15);
      }
      // Slow distant antique grandfather clock tick inside Bahay na Bato
      this.clockAcc += params.dt;
      if (this.clockAcc >= 1.15) {
        this.clockAcc = 0;
        this.playBufferFast(this.clockTickBuffer, 0.24, 0.35);
      }
    }

    if (!params.deadSilence) {
      this.thunderAcc += params.dt;
      if (this.thunderAcc > 22 + Math.random() * 26) {
        this.thunderAcc = 0;
        this.playDistantThunder(zone === 'interior' ? 0.35 : 0.65);
      }
    }
  }

  private playRadioNote(freq: number, prox: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.linearRampToValueAtTime(freq * 0.985, now + 0.65); // subtle warble

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 880;
    bp.Q.value = 2.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * prox, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.7);
  }

  public playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const thump = (offset: number, freq: number, gainVal: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.13);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(gainVal, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.17);
    };

    thump(0, 68, intensity * 0.52);
    thump(0.16, 56, intensity * 0.36);
  }

  public playSpatialHoofbeat(pan: number, intensity: number): void {
    this.playBufferFast(this.hoofbeatBuffer, Math.max(0.1, Math.min(0.95, intensity)), pan);
  }

  public playChainSnap(): void {
    this.playBufferFast(this.chainSnapBuffer, 0.85);
  }

  public playWellSobbing(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [0, 0.55, 1.15].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const base = 420 - i * 32;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 0.68, now + offset + 0.44);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 4.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.18, now + offset + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.48);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.5);
    });
  }

  private activeBellNodes: { osc: OscillatorNode; gain: GainNode }[] = [];

  public stopChapelBell(): void {
    if (!this.ctx) {
      this.activeBellNodes = [];
      return;
    }
    const now = this.ctx.currentTime;
    this.activeBellNodes.forEach(({ osc, gain }) => {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.04);
        osc.stop(now + 0.16);
      } catch {
        // already stopped
      }
    });
    this.activeBellNodes = [];
  }

  public playChapelBell(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const partials = [
      { freq: 196, gain: 0.36, decay: 3.1 },
      { freq: 392, gain: 0.22, decay: 2.5 },
      { freq: 472, gain: 0.16, decay: 2.1 },
      { freq: 784, gain: 0.09, decay: 1.4 },
    ];
    partials.forEach((p) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(g);
      g.connect(this.masterGain);
      const entry = { osc, gain: g };
      this.activeBellNodes.push(entry);
      osc.onended = () => {
        this.activeBellNodes = this.activeBellNodes.filter((n) => n !== entry);
      };
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    });
  }

  public playWoodSlam(intensity = 0.7): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.26);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(intensity * 0.65, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 680;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(intensity * 0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.masterGain);
    n.start(now, Math.random() * 1.2, 0.24);
  }

  public playRockingCreak(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.linearRampToValueAtTime(132, now + 0.48);
    osc.frequency.linearRampToValueAtTime(164, now + 0.92);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 480;
    bp.Q.value = 7.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.98);
  }

  public playGeneratorCrankTick(progress: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const baseHz = 42 + progress * 38;
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.65, now + 0.14);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playManananggalShriek(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    carrier.type = 'sawtooth';
    mod.type = 'sine';
    carrier.frequency.setValueAtTime(640, now);
    carrier.frequency.exponentialRampToValueAtTime(1420, now + 0.35);
    carrier.frequency.exponentialRampToValueAtTime(520, now + 1.45);
    mod.frequency.setValueAtTime(36, now);
    modGain.gain.setValueAtTime(280, now);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1350;
    bp.Q.value = 2.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.36, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 1.55);
    mod.stop(now + 1.55);
  }

  public playFootstep(
    indoors: boolean,
    sprinting: boolean,
    crouching: boolean,
    surface?: 'asphalt' | 'wood' | 'bamboo' | 'grass'
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const kind = surface ?? (indoors ? 'wood' : 'asphalt');
    const gainScale = crouching ? 0.08 : sprinting ? 0.32 : 0.17;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    if (kind === 'wood') {
      filter.frequency.value = 240 + Math.random() * 130;
      filter.Q.value = 2.6;
    } else if (kind === 'bamboo') {
      filter.frequency.value = 540 + Math.random() * 220;
      filter.Q.value = 3.2;
    } else if (kind === 'grass') {
      filter.frequency.value = 1150 + Math.random() * 380;
      filter.Q.value = 0.85;
    } else {
      // Wet asphalt splashy tap
      filter.frequency.value = 780 + Math.random() * 340;
      filter.Q.value = 1.1;
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainScale, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'wood' ? 0.115 : 0.085));
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.5, 0.13);
    if (kind === 'wood' && Math.random() < 0.22 && !crouching) {
      this.playFloorCreak(0.085);
    } else if (kind === 'bamboo' && Math.random() < 0.18 && !crouching) {
      this.playBambooClack(0.075);
    }
  }

  public playMetalGateSlam3D(pos: { x: number; y: number; z: number }): void {
    if (!this.ctx || !this.masterGain || !this.gateSlamBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.gateSlamBuffer;
    const panner = this.createSpatialPanner(pos, 5, 42);
    if (panner) {
      src.connect(panner);
      panner.connect(this.masterGain);
    } else {
      src.connect(this.masterGain);
    }
    src.start();
  }

  public playSpatialHoofbeat3D(pos: { x: number; y: number; z: number }, intensity = 0.85): void {
    if (!this.ctx || !this.masterGain || !this.hoofbeatBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.hoofbeatBuffer;
    const g = this.ctx.createGain();
    g.gain.value = Math.max(0.15, Math.min(1.0, intensity));
    src.connect(g);
    const panner = this.createSpatialPanner(pos, 3.5, 34);
    if (panner) {
      g.connect(panner);
      panner.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }
    src.start();
  }

  public playEntityFootstep3D(pos: { x: number; y: number; z: number }, intensity = 0.45): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 280 + Math.random() * 140;
    bp.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.08, intensity * 0.42), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(bp);
    bp.connect(g);
    const panner = this.createSpatialPanner(pos, 2.2, 24);
    if (panner) {
      g.connect(panner);
      panner.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }
    src.start(now, Math.random() * 1.4, 0.18);
  }

  public playEntityWhisper3D(
    entity: EntityType,
    pos: { x: number; y: number; z: number },
    intensity = 0.72
  ): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(pos, 2.5, 28);
    if (!panner) {
      this.playEntityWhisper(entity, intensity);
      return;
    }
    panner.connect(this.masterGain);
    const baseCut = entity === 'kaperosa' ? 920 : entity === 'manananggal' ? 1150 : 620;
    [0, 0.3, 0.65].forEach((offset, i) => {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(baseCut * 0.7, now + offset);
      lp.frequency.exponentialRampToValueAtTime(baseCut * 1.35, now + offset + 0.15);
      lp.frequency.exponentialRampToValueAtTime(baseCut * 0.48, now + offset + 0.35);
      lp.Q.value = 3.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(intensity * (i === 1 ? 0.58 : 0.44), now + offset + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.38);
      src.connect(lp);
      lp.connect(g);
      g.connect(panner);
      src.start(now + offset, Math.random() * 1.5, 0.4);
    });
  }

  public playManananggalSweep3D(pos: { x: number; y: number; z: number }, intensity = 0.85): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(190, now);
    lp.frequency.exponentialRampToValueAtTime(680, now + 0.14);
    lp.frequency.exponentialRampToValueAtTime(130, now + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(intensity * 0.62, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(lp);
    lp.connect(g);
    const panner = this.createSpatialPanner(pos, 4.0, 38);
    if (panner) {
      g.connect(panner);
      panner.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }
    src.start(now, Math.random() * 1.4, 0.48);
  }

  public playChapelBell3D(pos: { x: number; y: number; z: number }): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(pos, 6.0, 62);
    if (!panner) {
      this.playChapelBell();
      return;
    }
    panner.connect(this.masterGain);
    const partials = [
      { freq: 196, gain: 0.42, decay: 3.4 },
      { freq: 392, gain: 0.24, decay: 2.6 },
      { freq: 472, gain: 0.18, decay: 2.2 },
    ];
    partials.forEach((p) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(p.gain, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + p.decay);
      osc.connect(g);
      g.connect(panner);
      const entry = { osc, gain: g };
      this.activeBellNodes.push(entry);
      osc.onended = () => {
        this.activeBellNodes = this.activeBellNodes.filter((n) => n !== entry);
      };
      osc.start(now);
      osc.stop(now + p.decay + 0.05);
    });
  }

  public playNpcVoiceCue(npcId: string): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const baseFreq =
      npcId === 'mang_ernesto' ? 128 : npcId === 'aling_pilar' ? 205 : 172;
    for (let i = 0; i < 3; i++) {
      const start = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * (0.94 + Math.random() * 0.14), start);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.86, start + 0.11);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.09, start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.13);
    }
  }

  public playFloorCreak(gainLevel = 0.15): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const startFreq = 140 + Math.random() * 80;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.linearRampToValueAtTime(startFreq * 0.68, now + 0.34);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainLevel, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playBambooClack(gainLevel = 0.18): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const hit = (offset: number, pitch: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now + offset);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.52, now + offset + 0.07);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainLevel, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    };
    const base = 420 + Math.random() * 190;
    hit(0, base);
    if (Math.random() < 0.65) hit(0.11 + Math.random() * 0.07, base * 1.15);
  }

  // Zero-allocation pre-warmed buffer triggers!
  public playFlashlightClick(on: boolean): void {
    this.playBufferFast(on ? this.clickOnBuffer : this.clickOffBuffer, 0.9);
  }

  public playPickup(kind: 'key' | 'amulet' | 'sampaguita' | 'paper'): void {
    if (kind === 'paper') {
      this.playBufferFast(this.pickupPaperBuffer, 0.9);
    } else if (kind === 'key') {
      this.playBufferFast(this.pickupKeyBuffer, 0.9);
    } else if (kind === 'sampaguita') {
      this.playBufferFast(this.pickupSampaguitaBuffer, 0.9);
    } else {
      this.playBufferFast(this.pickupAmuletBuffer, 0.9);
    }
  }

  public playDoorCreak(): void {
    this.playFloorCreak(0.32);
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.linearRampToValueAtTime(58, now + 0.65);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  public playGeneratorStart(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(34, now);
    osc.frequency.linearRampToValueAtTime(76, now + 0.9);
    osc.frequency.linearRampToValueAtTime(60, now + 1.5);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.36, now + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.7);
  }

  public playPing(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1110, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playChaseStinger(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.75);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.62, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.85);
  }

  public playEntityWhisper(entity: EntityType, intensity = 0.65): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const gainBase = Math.max(0.12, Math.min(0.62, intensity * 0.52));
    const syllables = entity === 'kaperosa' ? [0, 0.34, 0.72] : [0, 0.28, 0.62];
    syllables.forEach((offset, i) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      const baseCut = entity === 'kaperosa' ? 920 : entity === 'manananggal' ? 1150 : 620;
      lp.frequency.setValueAtTime(baseCut * 0.7, now + offset);
      lp.frequency.exponentialRampToValueAtTime(baseCut * 1.35, now + offset + 0.16);
      lp.frequency.exponentialRampToValueAtTime(baseCut * 0.48, now + offset + 0.36);
      lp.Q.value = 3.8;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(gainBase * (i === 1 ? 1.0 : 0.78), now + offset + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.38);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      src.start(now + offset, Math.random() * 1.6, 0.42);
    });
  }

  public playWingbeat(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240, now);
    lp.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.34);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(intensity * 0.48, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.5, 0.38);
  }

  public playDistantThunder(intensity = 0.5): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(140, now);
    lp.frequency.exponentialRampToValueAtTime(62, now + 3.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(intensity * 0.24, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.6);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.2);
    src.stop(now + 3.7);
  }

  public playDistantHowlOrRooster(isHowl: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = isHowl ? 'sine' : 'triangle';
    if (isHowl) {
      osc.frequency.setValueAtTime(290, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.55);
      osc.frequency.exponentialRampToValueAtTime(340, now + 1.65);
    } else {
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.linearRampToValueAtTime(920, now + 0.16);
      osc.frequency.linearRampToValueAtTime(760, now + 0.42);
      osc.frequency.linearRampToValueAtTime(610, now + 0.78);
    }
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isHowl ? 420 : 880;
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(isHowl ? 0.085 : 0.065, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isHowl ? 1.8 : 0.9));
    osc.connect(bp);
    bp.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const pan = this.ctx.createStereoPanner();
      pan.pan.value = Math.random() * 1.6 - 0.8;
      g.connect(pan);
      pan.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }
    osc.start(now);
    osc.stop(now + (isHowl ? 1.9 : 1.0));
  }

  public playWindowTap(pan = 0): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [0, 0.22, 0.48].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210 - i * 18, now + offset);
      osc.frequency.exponentialRampToValueAtTime(58, now + offset + 0.075);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 - i * 0.05, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(g);
      if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        g.connect(p);
        p.connect(this.masterGain);
      } else {
        g.connect(this.masterGain);
      }
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }

  public playShadowDashThump(pan = 0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(84, now);
    sub.frequency.exponentialRampToValueAtTime(30, now + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.5);

    const whoosh = this.ctx.createBufferSource();
    whoosh.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620, now);
    bp.frequency.exponentialRampToValueAtTime(190, now + 0.36);
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.24, now + 0.08);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    whoosh.connect(bp);
    bp.connect(wg);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      wg.connect(p);
      p.connect(this.masterGain);
    } else {
      wg.connect(this.masterGain);
    }
    whoosh.start(now, Math.random() * 1.2, 0.42);
  }

  public playEarWhisper(pan: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    [0, 0.24, 0.52].forEach((offset, i) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.setValueAtTime(780 + i * 90, now + offset);
      lp.frequency.exponentialRampToValueAtTime(480, now + offset + 0.24);
      lp.Q.value = 4.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.24, now + offset + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.28);
      src.connect(lp);
      lp.connect(g);
      if (typeof this.ctx.createStereoPanner === 'function') {
        const p = this.ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        g.connect(p);
        p.connect(this.masterGain);
      } else {
        g.connect(this.masterGain);
      }
      src.start(now + offset, Math.random() * 1.4, 0.3);
    });
  }

  public playFakeFootstep(pan: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 720 + Math.random() * 240;
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(bp);
    bp.connect(g);
    if (typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      p.connect(this.masterGain);
    } else {
      g.connect(this.masterGain);
    }
    src.start(now, Math.random() * 1.3, 0.12);
  }

  public playJumpscare(entity: EntityType): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // 55Hz punchy sub-bass drop + entity-tuned sweep
    const sub = this.ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(55, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 1.15);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.75, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.3);

    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    carrier.type = 'sawtooth';
    mod.type = 'square';
    carrier.frequency.setValueAtTime(
      entity === 'kaperosa' ? 980 : entity === 'manananggal' ? 760 : 320,
      now
    );
    carrier.frequency.exponentialRampToValueAtTime(
      entity === 'kaperosa' ? 1680 : entity === 'manananggal' ? 1280 : 140,
      now + 0.4
    );
    carrier.frequency.exponentialRampToValueAtTime(
      entity === 'kaperosa' ? 620 : entity === 'manananggal' ? 420 : 90,
      now + 1.2
    );
    mod.frequency.setValueAtTime(entity === 'tikbalang' ? 38 : 54, now);
    modGain.gain.setValueAtTime(420, now);

    const shriekGain = this.ctx.createGain();
    shriekGain.gain.setValueAtTime(0.4, now);
    shriekGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(shriekGain);
    shriekGain.connect(this.masterGain);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 1.3);
    mod.stop(now + 1.3);

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = entity === 'kaperosa' ? 2200 : entity === 'manananggal' ? 1650 : 880;
    bp.Q.value = 1.2;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.52, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 1.15);
  }

  // =========================================================================
  // v3.0 Proximity Voice Chat, Walkie-Talkie, Hazards, Polaroid & Mimic SFX
  // =========================================================================
  private voiceNodes: Map<
    string,
    {
      source: MediaStreamAudioSourceNode;
      hpFilter: BiquadFilterNode;
      lpFilter: BiquadFilterNode;
      panner: PannerNode;
      gain: GainNode;
      analyser: AnalyserNode;
      data: Uint8Array<ArrayBuffer>;
    }
  > = new Map();
  private localMicNode: {
    source: MediaStreamAudioSourceNode;
    analyser: AnalyserNode;
    data: Uint8Array<ArrayBuffer>;
  } | null = null;
  private radioStaticGain: GainNode | null = null;
  private radioStaticSource: AudioBufferSourceNode | null = null;
  private weatherIntensity = 0.25;

  public attachLocalMicAnalyser(stream: MediaStream): void {
    this.init();
    if (!this.ctx) return;
    this.detachLocalMicAnalyser();
    try {
      const source = this.ctx.createMediaStreamSource(stream);
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);
      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.localMicNode = { source, analyser, data };
    } catch {
      // ignore unsupported mic stream
    }
  }

  public detachLocalMicAnalyser(): void {
    if (!this.localMicNode) return;
    try {
      this.localMicNode.source.disconnect();
      this.localMicNode.analyser.disconnect();
    } catch {
      // ignore
    }
    this.localMicNode = null;
  }

  public getLocalMicLevel(): number {
    if (!this.localMicNode) return 0;
    this.localMicNode.analyser.getByteFrequencyData(this.localMicNode.data);
    let sum = 0;
    const arr = this.localMicNode.data;
    for (let i = 0; i < arr.length; i++) sum += arr[i];
    return arr.length > 0 ? Math.min(1, sum / (arr.length * 140)) : 0;
  }

  public getRemoteVoiceLevel(peerId: string): number {
    const node = this.voiceNodes.get(peerId);
    if (!node) return 0;
    node.analyser.getByteFrequencyData(node.data);
    let sum = 0;
    const arr = node.data;
    for (let i = 0; i < arr.length; i++) sum += arr[i];
    return arr.length > 0 ? Math.min(1, sum / (arr.length * 140)) : 0;
  }

  public attachRemoteVoiceStream(peerId: string, stream: MediaStream): void {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    this.detachRemoteVoiceStream(peerId);
    try {
      const source = this.ctx.createMediaStreamSource(stream);
      // Chained highpass + lowpass enables both clean 400Hz-2800Hz walkie-talkie bandpass AND ~900Hz wall muffling!
      const hpFilter = this.ctx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.value = 60;
      const lpFilter = this.ctx.createBiquadFilter();
      lpFilter.type = 'lowpass';
      lpFilter.frequency.value = 14000;
      const panner = this.ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'exponential';
      panner.refDistance = 4.0;
      panner.maxDistance = 20.0;
      panner.rolloffFactor = 1.6;
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.55;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.9;
      source.connect(hpFilter);
      hpFilter.connect(lpFilter);
      lpFilter.connect(analyser);
      analyser.connect(panner);
      panner.connect(gain);
      gain.connect(this.masterGain);
      const data = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.voiceNodes.set(peerId, { source, hpFilter, lpFilter, panner, gain, analyser, data });
    } catch {
      // ignore unsupported stream
    }
  }

  public updateRemoteVoiceSpatial(
    peerId: string,
    x: number,
    y: number,
    z: number,
    distance: number,
    muffled: boolean,
    viaRadio: boolean
  ): void {
    const node = this.voiceNodes.get(peerId);
    if (!node || !this.ctx) return;
    const now = this.ctx.currentTime;
    node.panner.positionX.setTargetAtTime(x, now, 0.05);
    node.panner.positionY.setTargetAtTime(y, now, 0.05);
    node.panner.positionZ.setTargetAtTime(z, now, 0.05);

    if (viaRadio) {
      // 1980s Walkie-Talkie: overrides distance falloff across entire map, strict 400Hz-2800Hz bandpass!
      node.hpFilter.frequency.setTargetAtTime(400, now, 0.04);
      node.lpFilter.frequency.setTargetAtTime(2800, now, 0.04);
      node.panner.refDistance = 500;
      node.panner.maxDistance = 1000;
      node.gain.gain.setTargetAtTime(0.92, now, 0.04);
    } else {
      // Proximity Voice: full within 4m, smooth exponential falloff 4m-18m, completely muted beyond 20m
      node.hpFilter.frequency.setTargetAtTime(60, now, 0.05);
      node.lpFilter.frequency.setTargetAtTime(muffled ? 900 : 14000, now, 0.05);
      node.panner.refDistance = 4.0;
      node.panner.maxDistance = 20.0;
      let atten = 0;
      if (distance <= 4.0) {
        atten = 1.0;
      } else if (distance < 18.0) {
        const t = (distance - 4.0) / 14.0;
        atten = Math.pow(1.0 - t, 2.2); // smooth exponential fade into rain
      } else if (distance <= 20.0) {
        atten = ((20.0 - distance) / 2.0) * 0.06;
      } else {
        atten = 0; // completely muted beyond 20m
      }
      node.gain.gain.setTargetAtTime(atten * (muffled ? 0.62 : 1.0), now, 0.06);
    }
  }

  public detachRemoteVoiceStream(peerId: string): void {
    const node = this.voiceNodes.get(peerId);
    if (!node) return;
    try {
      node.source.disconnect();
      node.hpFilter.disconnect();
      node.lpFilter.disconnect();
      node.analyser.disconnect();
      node.panner.disconnect();
      node.gain.disconnect();
    } catch {
      // ignore
    }
    this.voiceNodes.delete(peerId);
  }

  public setRadioStatic(active: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (active && !this.radioStaticSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 1.6;
      const g = this.ctx.createGain();
      g.gain.value = 0.0;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start();
      this.radioStaticSource = src;
      this.radioStaticGain = g;
    }
    if (this.radioStaticGain) {
      this.radioStaticGain.gain.setTargetAtTime(active ? 0.14 : 0.0, this.ctx.currentTime, 0.05);
    }
  }

  public playRadioBeep(on: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1040 : 760, now);
    osc.frequency.setValueAtTime(on ? 1320 : 520, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playDialClick(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  public playCreakHazard(isGlass: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (isGlass && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3400;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.25);
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.linearRampToValueAtTime(112, now + 0.14);
      osc.frequency.linearRampToValueAtTime(148, now + 0.24);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.42);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 520;
      bp.Q.value = 3.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    }
  }

  public playCameraFlash(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    // Mechanical shutter snap
    const snap = this.ctx.createBufferSource();
    snap.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.45, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    snap.connect(bp);
    bp.connect(sg);
    sg.connect(this.masterGain);
    snap.start(now);
    snap.stop(now + 0.09);

    // Classic 1984 Polaroid capacitor recharge whine
    const whine = this.ctx.createOscillator();
    whine.type = 'sine';
    whine.frequency.setValueAtTime(1100, now + 0.08);
    whine.frequency.exponentialRampToValueAtTime(4200, now + 1.4);
    const wg = this.ctx.createGain();
    wg.gain.setValueAtTime(0.001, now + 0.08);
    wg.gain.linearRampToValueAtTime(0.032, now + 0.25);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    whine.connect(wg);
    wg.connect(this.masterGain);
    whine.start(now + 0.08);
    whine.stop(now + 1.6);
  }

  public playThunderScaled(intensity = 0.8): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = false;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420 * intensity + 120, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 2.8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.45 * Math.min(1, intensity), now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 3.1);
  }

  public setWeatherIntensity(level: number): void {
    this.weatherIntensity = Math.max(0.15, Math.min(1.0, level));
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(0.08 + this.weatherIntensity * 0.24, this.ctx.currentTime, 0.8);
    }
  }

  public playMimicCall3D(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3;
    panner.maxDistance = 42;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
    panner.connect(this.masterGain);

    // Eerie hollow formant whisper echoing like a distant friend calling out
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(520, now);
    f1.frequency.linearRampToValueAtTime(840, now + 0.35);
    f1.frequency.linearRampToValueAtTime(480, now + 0.95);
    f1.Q.value = 6.5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    src.connect(f1);
    f1.connect(g);
    g.connect(panner);
    src.start(now);
    src.stop(now + 1.2);
    window.setTimeout(() => {
      try {
        panner.disconnect();
      } catch {
        // ignore
      }
    }, 1300);
  }

  public playSpiritChime3D(x: number, y: number, z: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.refDistance = 3;
    panner.maxDistance = 50;
    panner.positionX.value = x;
    panner.positionY.value = y;
    panner.positionZ.value = z;
    panner.connect(this.masterGain);

    [880, 1174.66].forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.12);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.12 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 1.2);
      osc.connect(g);
      g.connect(panner);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 1.3);
    });
    window.setTimeout(() => {
      try {
        panner.disconnect();
      } catch {
        // ignore
      }
    }, 1600);
  }

  /**
   * Pressurized low-pass sensory deprivation vacuum during hunts or dread events.
   * vacuum = 0 (open rain/wind) -> 1 (choked 220Hz underwater silence)
   */
  public setAmbientVacuum(vacuum: number, instant = false): void {
    if (!this.ctx || !this.ambientFilter || !this.ambientGain) return;
    const clamped = Math.max(0, Math.min(1, vacuum));
    const targetCutoff = 18000 * Math.pow(210 / 18000, clamped);
    const targetGain = 0.55 * (1 - clamped * 0.58);
    const now = this.ctx.currentTime;
    const tc = instant ? 0.03 : 0.35;
    this.ambientFilter.frequency.setTargetAtTime(targetCutoff, now, tc);
    this.ambientGain.gain.setTargetAtTime(targetGain, now, tc);
  }

  /**
   * Deafening stereo-panned whisper right behind the player's ear after a vacuum snap.
   */
  public playBehindEarWhisper(pan = 0.25): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const panner = typeof this.ctx.createStereoPanner === 'function' ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      panner.connect(this.masterGain);
    }
    const dest = panner ?? this.masterGain;

    [0, 0.2, 0.44, 0.72].forEach((offset, i) => {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const fStart = i % 2 === 0 ? 1150 : 780;
      bp.frequency.setValueAtTime(fStart, now + offset);
      bp.frequency.exponentialRampToValueAtTime(fStart * 0.55, now + offset + 0.26);
      bp.Q.value = 3.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.46, now + offset + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.3);
      src.connect(bp);
      bp.connect(g);
      g.connect(dest);
      src.start(now + offset, Math.random() * 1.4, 0.32);
    });
    if (panner) {
      window.setTimeout(() => {
        try {
          panner.disconnect();
        } catch {
          // ignore
        }
      }, 1300);
    }
  }

  /**
   * Distant minor-key corrupted lullaby ("Sa Ugoy ng Duyan"-style wavering hum) echoing from the wrong room.
   */
  public playCorruptedLullaby3D(pos: { x: number; y: number; z: number }): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const panner = this.createSpatialPanner(pos, 3.2, 42);
    const dest: AudioNode = panner ?? this.masterGain;
    if (panner) panner.connect(this.masterGain);

    // Minor-key haunting cradle melody (descending sighs, slightly detuned)
    const notes = [
      { f: 329.63, t: 0, d: 0.72 },
      { f: 311.13, t: 0.76, d: 0.65 },
      { f: 261.63, t: 1.45, d: 0.92 },
      { f: 246.94, t: 2.45, d: 0.68 },
      { f: 220.0, t: 3.18, d: 1.15 },
    ];
    notes.forEach(({ f, t, d }, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const detuneOsc = this.ctx.createOscillator();
      osc.type = 'sine';
      detuneOsc.type = 'triangle';
      const warble = 1 + (i % 2 === 0 ? -0.008 : 0.009);
      osc.frequency.setValueAtTime(f * warble, now + t);
      osc.frequency.linearRampToValueAtTime(f * (warble - 0.022), now + t + d);
      detuneOsc.frequency.setValueAtTime(f * 0.502, now + t);
      detuneOsc.frequency.linearRampToValueAtTime(f * 0.491, now + t + d);

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 640;
      bp.Q.value = 2.6;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + t);
      g.gain.linearRampToValueAtTime(0.14, now + t + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + d);

      osc.connect(bp);
      detuneOsc.connect(bp);
      bp.connect(g);
      g.connect(dest);
      osc.start(now + t);
      detuneOsc.start(now + t);
      osc.stop(now + t + d + 0.05);
      detuneOsc.stop(now + t + d + 0.05);
    });

    if (panner) {
      window.setTimeout(() => {
        try {
          panner.disconnect();
        } catch {
          // ignore
        }
      }, 4900);
    }
  }

  /**
   * Wet breathing pulse synced to stamina drop (< 55%) or active chase panic.
   */
  public playBreathingPulse(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const clamped = Math.max(0, Math.min(1, intensity));
    if (clamped < 0.08) return;
    const now = this.ctx.currentTime;

    const breath = (offset: number, fStart: number, fEnd: number, dur: number, gScale: number) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(fStart, now + offset);
      bp.frequency.exponentialRampToValueAtTime(fEnd, now + offset + dur);
      bp.Q.value = 2.1;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(clamped * gScale, now + offset + dur * 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      src.start(now + offset, Math.random() * 1.2, dur + 0.05);
    };
    breath(0, 520, 960, 0.38, 0.14); // inhale
    breath(0.44, 720, 340, 0.48, 0.18); // wet exhale
  }

  /** Rising black floodwater surge sealing the bridge or False Victory exit. */
  public playFloodSurge(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(140, now);
    lp.frequency.exponentialRampToValueAtTime(620, now + 0.9);
    lp.frequency.exponentialRampToValueAtTime(180, now + 3.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.7);
    g.gain.exponentialRampToValueAtTime(0.001, now + 3.2);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0, 3.3);
  }

  /** Brief electrical filament buzz/click as jeepney headlights sputter and die. */
  public playHeadlightSputter(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Warm distant 1924 kundiman piano arpeggio for the 4-second golden candlelight Memory Shift. */
  public playKundimanPiano(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [261.63, 311.13, 392.0, 466.16, 392.0, 329.63]; // C minor -> warm nostalgic turn
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.42;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.85);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1150, t);
      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 1.9);
      osc2.stop(t + 1.9);
    });
  }

  /** Crackling AM radio emergency alert click-off burst. */
  public playAmRadioEmergency(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0.2, 0.7);
  }

  public dispose(): void {
    this.stopSpeech();
    this.detachLocalMicAnalyser();
    try {
      this.radioStaticSource?.stop();
      this.voiceNodes.forEach((n) => {
        n.source.disconnect();
        n.hpFilter.disconnect();
        n.lpFilter.disconnect();
        n.analyser.disconnect();
        n.panner.disconnect();
        n.gain.disconnect();
      });
      this.voiceNodes.clear();
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.tinnitusOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.initialized = false;
    this.ctx = null;
  }
}

import { calculateEnvelopeLevel, calculateFilterEnvelopeAmount, calculateUnisonLayerPitch, calculateUnisonPhase, scaleLevelByVelocity } from "./dspMath";
export type AudioEngineStatus = "offline" | "starting" | "ready" | "error";
export type OscillatorWaveform = OscillatorType;
export type FilterMode = "lowpass" | "highpass" | "bandpass";

export interface FilterEnvelope {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export interface FilterSettings {
  cutoff: number;
  resonance: number;
  mode: FilterMode;
  envelope: FilterEnvelope;
  envelopeAmount: number;
}

export interface AmpEnvelope {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export interface PitchEnvelope {
  amount: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

interface UnisonLayer { oscillator: OscillatorNode; gain: GainNode; panner: StereoPannerNode; }

interface ActiveVoice {
  oscillator: OscillatorNode;
  oscillatorPanner: StereoPannerNode;
  unisonLayers: UnisonLayer[];
  oscillatorB: OscillatorNode;
  subOscillator: OscillatorNode;
  noiseSource: AudioBufferSourceNode;
  envelopeGain: GainNode;
  sourceMixGain: GainNode;
  levelGain: GainNode;
  levelGainB: GainNode;
  subLevelGain: GainNode;
  noiseLevelGain: GainNode;
  filter: BiquadFilterNode;
  voicePanner: StereoPannerNode;
  midiNote: number;
  startedAt: number;
  envelope: AmpEnvelope;
  pitchEnvelope: PitchEnvelope;
  pitchEnvelopeStartedAt: number;
  filterEnvelope: FilterEnvelope;
  filterEnvelopeAmount: number;
  filterEnvelopeStartedAt: number;
  filterReleaseStartedAt: number | null;
  filterReleaseStartAmount: number;
  velocity: number;
  phaseB: number;
  stopping: boolean;
  cleanedUp: boolean;
}

const DEFAULT_ENVELOPE: AmpEnvelope = {
  attack: 0.012,
  decay: 0.18,
  sustain: 0.72,
  release: 0.16,
};

const DEFAULT_FILTER_ENVELOPE: FilterEnvelope = { attack: 0.005, decay: 0.35, sustain: 0, release: 0.18 };
const DEFAULT_PITCH_ENVELOPE: PitchEnvelope = { amount: 0, attack: 0.005, decay: 0.12, sustain: 0, release: 0.1 };


type WaveCoefficients = { real: Float32Array; imag: Float32Array };

const hardSyncWaveCache = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();
const waveCoefficientCache = new WeakMap<BaseAudioContext, Map<string, WaveCoefficients>>();

function getWaveCoefficients(
  context: BaseAudioContext,
  key: string,
  sampleAtPhase: (phase: number) => number,
): WaveCoefficients {
  let cache = waveCoefficientCache.get(context);
  if (!cache) { cache = new Map(); waveCoefficientCache.set(context, cache); }
  const cached = cache.get(key);
  if (cached) return cached;
  const sampleCount = 2048;
  const harmonics = 128;
  const samples = new Float64Array(sampleCount);
  for (let index = 0; index < sampleCount; index += 1) samples[index] = sampleAtPhase(index / sampleCount);
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let harmonic = 1; harmonic <= harmonics; harmonic += 1) {
    let cosine = 0;
    let sine = 0;
    for (let index = 0; index < sampleCount; index += 1) {
      const angle = (2 * Math.PI * harmonic * index) / sampleCount;
      cosine += samples[index] * Math.cos(angle);
      sine += samples[index] * Math.sin(angle);
    }
    real[harmonic] = (2 * cosine) / sampleCount;
    imag[harmonic] = (2 * sine) / sampleCount;
  }
  const coefficients = { real, imag };
  cache.set(key, coefficients);
  return coefficients;
}

function createPhaseRotatedWave(
  context: BaseAudioContext,
  cacheKey: string,
  coefficients: WaveCoefficients,
  phaseOffset: number,
): PeriodicWave {
  let cache = hardSyncWaveCache.get(context);
  if (!cache) { cache = new Map(); hardSyncWaveCache.set(context, cache); }
  const normalized = ((phaseOffset % 1) + 1) % 1;
  // Quantize to 1/256 cycle: inaudible phase resolution, bounded cache and cheap repeat notes.
  const phase = (Math.round(normalized * 256) % 256) / 256;
  const key = `${cacheKey}:${phase.toFixed(6)}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const real = new Float32Array(coefficients.real.length);
  const imag = new Float32Array(coefficients.imag.length);
  for (let harmonic = 1; harmonic < real.length; harmonic += 1) {
    const angle = 2 * Math.PI * harmonic * phase;
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const a = coefficients.real[harmonic];
    const b = coefficients.imag[harmonic];
    real[harmonic] = a * cosine + b * sine;
    imag[harmonic] = b * cosine - a * sine;
  }
  const wave = context.createPeriodicWave(real, imag, { disableNormalization: false });
  if (cache.size >= 512) cache.delete(cache.keys().next().value as string);
  cache.set(key, wave);
  return wave;
}

function sampleWaveform(waveform: OscillatorWaveform, phase: number): number {
  if (waveform === "sine") return Math.sin(phase * Math.PI * 2);
  if (waveform === "square") return phase < 0.5 ? 1 : -1;
  if (waveform === "triangle") return 1 - 4 * Math.abs(phase - 0.5);
  return 2 * phase - 1;
}

function createHardSyncWave(
  context: BaseAudioContext,
  waveform: OscillatorWaveform,
  ratio: number,
  phaseOffset = 0,
): PeriodicWave {
  const safeRatio = Math.max(1.01, Math.min(8, ratio));
  const coefficients = getWaveCoefficients(
    context,
    `sync-base:${waveform}:${safeRatio.toFixed(4)}`,
    (phase) => sampleWaveform(waveform, (phase * safeRatio) % 1),
  );
  return createPhaseRotatedWave(context, `sync:${waveform}:${safeRatio.toFixed(4)}`, coefficients, phaseOffset);
}

function createPhaseShiftedWave(
  context: BaseAudioContext,
  waveform: OscillatorWaveform,
  phaseOffset: number,
): PeriodicWave {
  const coefficients = getWaveCoefficients(
    context,
    `base:${waveform}`,
    (phase) => sampleWaveform(waveform, phase),
  );
  return createPhaseRotatedWave(context, `phase:${waveform}`, coefficients, phaseOffset);
}

const MAX_POLYPHONY = 8;
const VOICE_LEVEL_SCALE = 0.18;

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private waveshaper: WaveShaperNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWetGain: GainNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private lfoOscillator: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private lfoRate = 2;
  private lfoDepth = 0;
  private distortionAmount = 0;
  private delayTime = 0.25;
  private delayFeedbackAmount = 0.25;
  private delayMix = 0;
  private reverbMix = 0;
  private masterVolume = 0.75;
  private pan = 0;
  private glideTime = 0;
  private legatoOnly = true;
  private lastMidiNote: number | null = null;
  private muted = false;
  private voices = new Map<string, ActiveVoice>();
  private waveform: OscillatorWaveform = "sawtooth";
  private oscillatorLevel = 0.75;
  private oscillatorEnabled = true;
  private tuneSemitones = 0;
  private fineTuneCents = 0;
  private pitchBendSemitones = 0;
  private unisonVoices = 1;
  private unisonDetuneCents = 18;
  private unisonWidth = 65;
  private phaseMode: "reset" | "random" = "reset";
  private unisonPhaseSpread = 180;
  private oscillatorBWaveform: OscillatorWaveform = "sine";
  private oscillatorBLevel = 0.5;
  private oscillatorBTuneSemitones = 0;
  private oscillatorBFineTuneCents = 0;
  private oscillatorBEnabled = false;
  private hardSyncEnabled = false;
  private hardSyncRatio = 2;
  private subLevel = 0.35;
  private subEnabled = false;
  private noiseLevel = 0.2;
  private noiseEnabled = false;
  private noiseBuffer: AudioBuffer | null = null;
  private envelope: AmpEnvelope = { ...DEFAULT_ENVELOPE };
  private pitchEnvelope: PitchEnvelope = { ...DEFAULT_PITCH_ENVELOPE };
  private filterSettings: FilterSettings = { cutoff: 4000, resonance: 18, mode: "lowpass", envelope: { ...DEFAULT_FILTER_ENVELOPE }, envelopeAmount: 24 };

  get status(): AudioContextState | "offline" {
    return this.context?.state ?? "offline";
  }

  get activeVoiceCount(): number {
    return [...this.voices.values()].filter((voice) => !voice.stopping).length;
  }

  async start(): Promise<void> {
    if (typeof window === "undefined" || !("AudioContext" in window)) {
      throw new Error("Web Audio is not supported in this browser.");
    }
    if (!this.context || this.context.state === "closed") {
      const context = new AudioContext();
      const masterGain = context.createGain();
      const voiceBus = context.createGain();
      const waveshaper = context.createWaveShaper();
      waveshaper.oversample = "4x";
      const lfoOscillator = context.createOscillator();
      const lfoGain = context.createGain();
      lfoOscillator.type = "sine";
      lfoOscillator.frequency.value = this.lfoRate;
      lfoGain.gain.value = this.lfoDepth * 12;
      lfoOscillator.connect(lfoGain);
      lfoOscillator.start();
      const dryGain = context.createGain();
      const delayNode = context.createDelay(2);
      const delayFeedback = context.createGain();
      const delayWetGain = context.createGain();
      const convolver = context.createConvolver();
      const reverbWetGain = context.createGain();
      const effectSum = context.createGain();
      const impulseLength = Math.floor(context.sampleRate * 1.8);
      const impulse = context.createBuffer(2, impulseLength, context.sampleRate);
      for (let channelIndex = 0; channelIndex < 2; channelIndex += 1) {
        const channel = impulse.getChannelData(channelIndex);
        for (let sample = 0; sample < impulseLength; sample += 1) {
          const decay = Math.pow(1 - sample / impulseLength, 3.2);
          channel[sample] = (Math.random() * 2 - 1) * decay * 0.25;
        }
      }
      // Preserve the intentionally quiet generated impulse; browser normalization would undo its scaling.
      convolver.normalize = false;
      convolver.buffer = impulse;
      delayNode.delayTime.value = this.delayTime;
      delayFeedback.gain.value = this.delayFeedbackAmount;
      delayWetGain.gain.value = this.delayMix * 0.5;
      reverbWetGain.gain.value = this.reverbMix * 0.5;
      const safetyCompressor = context.createDynamicsCompressor();
      masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      safetyCompressor.threshold.value = -3;
      safetyCompressor.knee.value = 0;
      safetyCompressor.ratio.value = 20;
      safetyCompressor.attack.value = 0.003;
      safetyCompressor.release.value = 0.12;
      // Route every voice through the shared FX input before the waveshaper.
      voiceBus.connect(waveshaper);
      waveshaper.connect(dryGain);
      dryGain.connect(effectSum);
      waveshaper.connect(delayNode);
      delayNode.connect(delayWetGain);
      delayWetGain.connect(effectSum);
      delayNode.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      waveshaper.connect(convolver);
      convolver.connect(reverbWetGain);
      reverbWetGain.connect(effectSum);
      effectSum.connect(safetyCompressor);
      // Keep user volume and mute after the entire FX chain so they change output level, not drive.
      safetyCompressor.connect(masterGain);
      masterGain.connect(context.destination);
      this.context = context;
      this.masterGain = masterGain;
      this.voiceBus = voiceBus;
      this.waveshaper = waveshaper;
      this.delayNode = delayNode;
      this.delayFeedback = delayFeedback;
      this.delayWetGain = delayWetGain;
      this.reverbWetGain = reverbWetGain;
      this.lfoOscillator = lfoOscillator;
      this.lfoGain = lfoGain;
      this.applyDistortionCurve();
    }
    if (this.context.state !== "running") await this.context.resume();
    if (this.context.state !== "running") {
      throw new Error("The browser did not allow the audio engine to start.");
    }
  }

  setLfoSettings(settings: { rate?: number; depth?: number }): void {
    if (settings.rate !== undefined && Number.isFinite(settings.rate)) this.lfoRate = this.clamp(settings.rate, 0.05, 20);
    if (settings.depth !== undefined && Number.isFinite(settings.depth)) this.lfoDepth = this.clamp(settings.depth, 0, 100);
    const now = this.context?.currentTime ?? 0;
    this.lfoOscillator?.frequency.setTargetAtTime(this.lfoRate, now, 0.02);
    this.lfoGain?.gain.setTargetAtTime(this.lfoDepth * 12, now, 0.02);
  }

  setDelaySettings(settings: { time?: number; feedback?: number; mix?: number }): void {
    if (settings.time !== undefined && Number.isFinite(settings.time)) this.delayTime = this.clamp(settings.time, 0.01, 1.5);
    if (settings.feedback !== undefined && Number.isFinite(settings.feedback)) this.delayFeedbackAmount = this.clamp(settings.feedback, 0, 0.85);
    if (settings.mix !== undefined && Number.isFinite(settings.mix)) this.delayMix = this.clamp(settings.mix, 0, 1);
    const now = this.context?.currentTime ?? 0;
    this.delayNode?.delayTime.setTargetAtTime(this.delayTime, now, 0.02);
    this.delayFeedback?.gain.setTargetAtTime(this.delayFeedbackAmount, now, 0.02);
    this.delayWetGain?.gain.setTargetAtTime(this.delayMix * 0.5, now, 0.02);
  }

  setReverbMix(mix: number): void {
    if (!Number.isFinite(mix)) return;
    this.reverbMix = this.clamp(mix, 0, 1);
    this.reverbWetGain?.gain.setTargetAtTime(this.reverbMix * 0.5, this.context?.currentTime ?? 0, 0.02);
  }

  setDistortion(amount: number): void {
    if (!Number.isFinite(amount)) return;
    this.distortionAmount = this.clamp(amount, 0, 100);
    this.applyDistortionCurve();
  }

  setMasterVolume(value: number): void {
    if (!Number.isFinite(value)) return;
    this.masterVolume = Math.min(1, Math.max(0, value));
    this.applyMasterGain();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterGain();
  }

  setOscillatorSettings(settings: {
    waveform?: OscillatorWaveform;
    level?: number;
    tuneSemitones?: number;
    fineTuneCents?: number;
    enabled?: boolean;
  }): void {
    if (settings.waveform && settings.waveform !== this.waveform) {
      this.waveform = settings.waveform;
      for (const voice of this.voices.values()) {
        if (!voice.stopping) { voice.oscillator.type = this.waveform; voice.unisonLayers.forEach((layer) => { layer.oscillator.type = this.waveform; }); }
      }
    }
    if (settings.level !== undefined && Number.isFinite(settings.level)) {
      this.oscillatorLevel = this.clamp(settings.level, 0, 1);
    }
    if (settings.enabled !== undefined) this.oscillatorEnabled = settings.enabled;
    if (settings.enabled !== undefined || settings.level !== undefined) {
      const now = this.context?.currentTime ?? 0;
      for (const voice of this.voices.values()) {
        if (!voice.stopping) this.updateOscillatorVoiceGains(voice, now);
      }
    }
    if (settings.tuneSemitones !== undefined && Number.isFinite(settings.tuneSemitones)) {
      this.tuneSemitones = this.clamp(settings.tuneSemitones, -48, 48);
    }
    if (settings.fineTuneCents !== undefined && Number.isFinite(settings.fineTuneCents)) {
      this.fineTuneCents = this.clamp(settings.fineTuneCents, -100, 100);
    }
    if (settings.tuneSemitones !== undefined || settings.fineTuneCents !== undefined) {
      const now = this.context?.currentTime ?? 0;
      for (const voice of this.voices.values()) {
        if (!voice.stopping) {
          voice.oscillator.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones), now, 0.012);
          voice.unisonLayers.forEach((layer, index) => { const layerPitch = this.getUnisonLayerPitch(index, voice.unisonLayers.length); layer.oscillator.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones + layerPitch.semitones), now, 0.012); });
          voice.subOscillator.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, this.tuneSemitones - 12 + this.fineTuneCents / 100 + this.pitchBendSemitones), now, 0.012);
          if (this.hardSyncEnabled) voice.oscillatorB.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones), now, 0.012);
        }
      }
    }
  }

  setHardSyncSettings(settings: { enabled?: boolean; ratio?: number }): void {
    const wasEnabled = this.hardSyncEnabled;
    const previousRatio = this.hardSyncRatio;
    if (settings.enabled !== undefined) this.hardSyncEnabled = settings.enabled;
    if (settings.ratio !== undefined && Number.isFinite(settings.ratio)) this.hardSyncRatio = this.clamp(settings.ratio, 1.01, 8);
    const waveformChanged = wasEnabled !== this.hardSyncEnabled || (this.hardSyncEnabled && previousRatio !== this.hardSyncRatio);
    const now = this.context?.currentTime ?? 0;
    if (!this.context || !waveformChanged) return;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      if (this.hardSyncEnabled) voice.oscillatorB.setPeriodicWave(createHardSyncWave(this.context, this.oscillatorBWaveform, this.hardSyncRatio, voice.phaseB));
      else voice.oscillatorB.type = this.oscillatorBWaveform;
      const tuning = this.hardSyncEnabled ? this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones : this.oscillatorBTuneSemitones + this.oscillatorBFineTuneCents / 100 + this.pitchBendSemitones;
      voice.oscillatorB.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, tuning), now, 0.012);
    }
  }

  setOscillatorBSettings(settings: { waveform?: OscillatorWaveform; level?: number; tuneSemitones?: number; fineTuneCents?: number; enabled?: boolean }): void {
    const waveformChanged = settings.waveform !== undefined && settings.waveform !== this.oscillatorBWaveform;
    if (waveformChanged) this.oscillatorBWaveform = settings.waveform!;
    if (settings.level !== undefined && Number.isFinite(settings.level)) this.oscillatorBLevel = this.clamp(settings.level, 0, 1);
    if (settings.tuneSemitones !== undefined && Number.isFinite(settings.tuneSemitones)) this.oscillatorBTuneSemitones = this.clamp(settings.tuneSemitones, -48, 48);
    if (settings.fineTuneCents !== undefined && Number.isFinite(settings.fineTuneCents)) this.oscillatorBFineTuneCents = this.clamp(settings.fineTuneCents, -100, 100);
    if (settings.enabled !== undefined) this.oscillatorBEnabled = settings.enabled;
    const now = this.context?.currentTime ?? 0;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      if (waveformChanged) {
        if (this.hardSyncEnabled) voice.oscillatorB.setPeriodicWave(createHardSyncWave(this.context!, this.oscillatorBWaveform, this.hardSyncRatio, voice.phaseB));
        else voice.oscillatorB.type = this.oscillatorBWaveform;
      }
      const bTuning = this.hardSyncEnabled ? this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones : this.oscillatorBTuneSemitones + this.oscillatorBFineTuneCents / 100 + this.pitchBendSemitones;
      voice.oscillatorB.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, bTuning), now, 0.012);
      voice.levelGainB.gain.setTargetAtTime(this.oscillatorBEnabled ? this.oscillatorBLevel * VOICE_LEVEL_SCALE : 0, now, 0.012);
      this.updateVoiceMixGain(voice, now);
    }
  }

  setUnisonSettings(settings: { voices?: number; detuneCents?: number; width?: number }): void {
    if (settings.voices !== undefined && Number.isFinite(settings.voices)) {
      const allowed = [1, 3, 5, 7];
      this.unisonVoices = allowed.reduce((best, value) => Math.abs(value - settings.voices!) < Math.abs(best - settings.voices!) ? value : best, 1);
    }
    if (settings.detuneCents !== undefined && Number.isFinite(settings.detuneCents)) this.unisonDetuneCents = this.clamp(settings.detuneCents, 0, 50);
    if (settings.width !== undefined && Number.isFinite(settings.width)) this.unisonWidth = this.clamp(settings.width, 0, 100);
    const now = this.context?.currentTime ?? 0;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      const count = voice.unisonLayers.length + 1;
      this.updateOscillatorVoiceGains(voice, now);
      voice.unisonLayers.forEach((layer, index) => {
        const layerPitch = this.getUnisonLayerPitch(index, count - 1);
        layer.oscillator.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones + layerPitch.semitones), now, 0.012);
        layer.panner.pan.setTargetAtTime(layerPitch.pan, now, 0.012);
      });
    }
  }

  setPhaseSettings(settings: { mode?: "reset" | "random"; unisonSpreadDegrees?: number }): void {
    if (settings.mode === "reset" || settings.mode === "random") this.phaseMode = settings.mode;
    if (settings.unisonSpreadDegrees !== undefined && Number.isFinite(settings.unisonSpreadDegrees)) this.unisonPhaseSpread = this.clamp(settings.unisonSpreadDegrees, 0, 360);
  }

  setGlideSettings(settings: { time?: number; legatoOnly?: boolean }): void {
    if (settings.time !== undefined && Number.isFinite(settings.time)) this.glideTime = this.clamp(settings.time, 0, 2);
    if (settings.legatoOnly !== undefined) this.legatoOnly = settings.legatoOnly;
  }

  setPan(value: number): void {
    if (!Number.isFinite(value)) return;
    this.pan = this.clamp(value, -1, 1);
    const now = this.context?.currentTime ?? 0;
    for (const voice of this.voices.values()) {
      if (!voice.stopping) voice.voicePanner.pan.setTargetAtTime(this.pan, now, 0.012);
    }
  }

  setPitchBend(semitones: number): void {
    if (!Number.isFinite(semitones)) return;
    this.pitchBendSemitones = this.clamp(semitones, -2, 2);
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      voice.oscillator.frequency.setTargetAtTime(
        this.midiToFrequency(voice.midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones), now, 0.008,
      );
      voice.unisonLayers.forEach((layer, index) => { const layerPitch = this.getUnisonLayerPitch(index, voice.unisonLayers.length); layer.oscillator.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones + layerPitch.semitones), now, 0.008); });
      voice.oscillatorB.frequency.setTargetAtTime(
        this.midiToFrequency(voice.midiNote, this.hardSyncEnabled ? this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones : this.oscillatorBTuneSemitones + this.oscillatorBFineTuneCents / 100 + this.pitchBendSemitones), now, 0.008,
      );
      voice.subOscillator.frequency.setTargetAtTime(
        this.midiToFrequency(voice.midiNote, this.tuneSemitones - 12 + this.fineTuneCents / 100 + this.pitchBendSemitones), now, 0.008,
      );
    }
  }

  setSubOscillatorSettings(settings: { level?: number; enabled?: boolean }): void {
    if (settings.level !== undefined && Number.isFinite(settings.level)) this.subLevel = this.clamp(settings.level, 0, 1);
    if (settings.enabled !== undefined) this.subEnabled = settings.enabled;
    const now = this.context?.currentTime ?? 0;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      voice.subLevelGain.gain.setTargetAtTime(this.subEnabled ? this.subLevel * VOICE_LEVEL_SCALE : 0, now, 0.012);
      this.updateVoiceMixGain(voice, now);
    }
  }

  setNoiseSettings(settings: { level?: number; enabled?: boolean }): void {
    if (settings.level !== undefined && Number.isFinite(settings.level)) this.noiseLevel = this.clamp(settings.level, 0, 1);
    if (settings.enabled !== undefined) this.noiseEnabled = settings.enabled;
    const now = this.context?.currentTime ?? 0;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      voice.noiseLevelGain.gain.setTargetAtTime(this.noiseEnabled ? this.noiseLevel * VOICE_LEVEL_SCALE : 0, now, 0.012);
      this.updateVoiceMixGain(voice, now);
    }
  }

  setFilterSettings(settings: Partial<FilterSettings>): void {
    const next = { ...this.filterSettings, ...settings };
    const incomingEnvelope = next.envelope ?? this.filterSettings.envelope;
    this.filterSettings = {
      cutoff: this.clamp(Number.isFinite(next.cutoff) ? next.cutoff : this.filterSettings.cutoff, 20, 20000),
      resonance: this.clamp(Number.isFinite(next.resonance) ? next.resonance : this.filterSettings.resonance, 0, 100),
      mode: next.mode === "highpass" || next.mode === "bandpass" ? next.mode : next.mode === "lowpass" ? "lowpass" : this.filterSettings.mode,
      envelope: {
        attack: this.clamp(incomingEnvelope.attack, 0, 5),
        decay: this.clamp(incomingEnvelope.decay, 0, 5),
        sustain: this.clamp(incomingEnvelope.sustain, 0, 1),
        release: this.clamp(incomingEnvelope.release, 0.005, 8),
      },
      envelopeAmount: this.clamp(Number.isFinite(next.envelopeAmount) ? next.envelopeAmount : this.filterSettings.envelopeAmount, -48, 48),
    };
    if (!this.context) return;
    const now = this.context.currentTime;
    const q = 0.0001 + Math.pow(this.filterSettings.resonance / 100, 2) * 18;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      voice.filter.type = this.filterSettings.mode;
      // Keep the envelope on detune so live cutoff changes only move its base frequency.
      voice.filter.frequency.setTargetAtTime(this.filterSettings.cutoff, now, 0.018);
      voice.filter.Q.setTargetAtTime(q, now, 0.018);
    }
  }

  setPitchEnvelope(settings: Partial<PitchEnvelope>): void {
    const next = { ...this.pitchEnvelope, ...settings };
    this.pitchEnvelope = {
      amount: this.clamp(next.amount, -24, 24),
      attack: this.clamp(next.attack, 0, 5),
      decay: this.clamp(next.decay, 0, 5),
      sustain: this.clamp(next.sustain, 0, 1),
      release: this.clamp(next.release, 0.005, 8),
    };
  }

  setAmpEnvelope(settings: Partial<AmpEnvelope>): void {
    const next = { ...this.envelope, ...settings };
    this.envelope = {
      attack: this.clamp(next.attack, 0, 5),
      decay: this.clamp(next.decay, 0, 5),
      sustain: this.clamp(next.sustain, 0, 1),
      release: this.clamp(next.release, 0.005, 8),
    };
  }

  noteOn(id: string, midiNote: number, velocity = 0.85): void {
    if (!this.context || this.context.state !== "running" || !this.masterGain) {
      throw new Error("Power on the audio engine before playing notes.");
    }
    if (!Number.isFinite(midiNote) || midiNote < 0 || midiNote > 127) return;

    const previousVoice = [...this.voices.entries()]
      .filter(([voiceId, voice]) => voiceId !== id && !voice.stopping)
      .sort(([, a], [, b]) => b.startedAt - a.startedAt)[0]?.[1];
    const previousMidi = this.glideTime > 0 && (!this.legatoOnly || previousVoice)
      ? previousVoice?.midiNote ?? this.lastMidiNote ?? midiNote
      : midiNote;
    this.noteOff(id, 0.008);
    if (this.voices.size >= MAX_POLYPHONY) this.stealVoice();

    const oscillator = this.context.createOscillator();
    const oscillatorB = this.context.createOscillator();
    const oscillatorPanner = this.context.createStereoPanner();
    const unisonLayers: UnisonLayer[] = [];
    const subOscillator = this.context.createOscillator();
    const noiseSource = this.context.createBufferSource();
    if (!this.noiseBuffer) {
      const bufferLength = this.context.sampleRate;
      this.noiseBuffer = this.context.createBuffer(1, bufferLength, this.context.sampleRate);
      const channel = this.noiseBuffer.getChannelData(0);
      for (let index = 0; index < bufferLength; index += 1) channel[index] = Math.random() * 2 - 1;
    }
    noiseSource.buffer = this.noiseBuffer;
    noiseSource.loop = true;
    const envelopeGain = this.context.createGain();
    const sourceMixGain = this.context.createGain();
    const levelGain = this.context.createGain();
    const levelGainB = this.context.createGain();
    const subLevelGain = this.context.createGain();
    const noiseLevelGain = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    const voicePanner = this.context.createStereoPanner();
    const now = this.context.currentTime;
    const envelope = { ...this.envelope };
    const pitchEnvelope = { ...this.pitchEnvelope };
    const filterEnvelope = { ...this.filterSettings.envelope };
    const filterEnvelopeAmount = this.filterSettings.envelopeAmount;
    const filterAttackEnd = now + Math.max(0.001, filterEnvelope.attack);
    const filterDecayEnd = filterAttackEnd + Math.max(0.001, filterEnvelope.decay);
    const baseCutoff = this.filterSettings.cutoff;
    const peakDetune = filterEnvelopeAmount * 100;
    const sustainDetune = filterEnvelopeAmount * filterEnvelope.sustain * 100;
    const attackEnd = now + Math.max(0.001, envelope.attack);
    const decayEnd = attackEnd + Math.max(0.001, envelope.decay);
    const noteVelocity = this.clamp(velocity, 0.01, 1);
    const peak = noteVelocity;
    const pitchAttackEnd = now + Math.max(0.001, pitchEnvelope.attack);
    const pitchDecayEnd = pitchAttackEnd + Math.max(0.001, pitchEnvelope.decay);
    const pitchPeakCents = pitchEnvelope.amount * 100;
    const pitchSustainCents = pitchPeakCents * pitchEnvelope.sustain;

    oscillator.type = this.waveform;
    this.scheduleNoteFrequency(oscillator.frequency, previousMidi, midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones, now);
    oscillatorB.type = this.oscillatorBWaveform;
    this.scheduleNoteFrequency(oscillatorB.frequency, previousMidi, midiNote, this.hardSyncEnabled ? this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones : this.oscillatorBTuneSemitones + this.oscillatorBFineTuneCents / 100 + this.pitchBendSemitones, now);
    if (this.hardSyncEnabled) oscillatorB.setPeriodicWave(createHardSyncWave(this.context, this.oscillatorBWaveform, this.hardSyncRatio));
    subOscillator.type = "sine";
    this.scheduleNoteFrequency(subOscillator.frequency, previousMidi, midiNote, this.tuneSemitones - 12 + this.fineTuneCents / 100 + this.pitchBendSemitones, now);
    const pitchOscillators = [oscillator, oscillatorB, subOscillator];
    pitchOscillators.forEach((source) => {
      source.detune.setValueAtTime(0, now);
      source.detune.linearRampToValueAtTime(pitchPeakCents, pitchAttackEnd);
      source.detune.linearRampToValueAtTime(pitchSustainCents, pitchDecayEnd);
    });
    envelopeGain.gain.setValueAtTime(0.0001, now);
    envelopeGain.gain.linearRampToValueAtTime(peak, attackEnd);
    envelopeGain.gain.linearRampToValueAtTime(Math.max(0.0001, scaleLevelByVelocity(envelope.sustain, noteVelocity)), decayEnd);
    levelGainB.gain.setValueAtTime(this.oscillatorBEnabled ? this.oscillatorBLevel * VOICE_LEVEL_SCALE : 0, now);
    subLevelGain.gain.setValueAtTime(this.subEnabled ? this.subLevel * VOICE_LEVEL_SCALE : 0, now);
    noiseLevelGain.gain.setValueAtTime(this.noiseEnabled ? this.noiseLevel * VOICE_LEVEL_SCALE : 0, now);
    filter.type = this.filterSettings.mode;
    filter.frequency.setValueAtTime(baseCutoff, now);
    // Detune is linear in cents, matching the semitone-domain ADSR estimate.
    filter.detune.setValueAtTime(0, now);
    filter.detune.linearRampToValueAtTime(peakDetune, filterAttackEnd);
    filter.detune.linearRampToValueAtTime(sustainDetune, filterDecayEnd);
    filter.Q.setValueAtTime(0.0001 + Math.pow(this.filterSettings.resonance / 100, 2) * 18, now);
    this.lfoGain?.connect(filter.detune);
    voicePanner.pan.setValueAtTime(this.pan, now);

    oscillator.connect(levelGain);
    levelGain.connect(oscillatorPanner);
    oscillatorPanner.connect(sourceMixGain);
    const unisonCompensation = 1 / Math.sqrt(this.unisonVoices);
    levelGain.gain.setValueAtTime(this.oscillatorEnabled ? this.oscillatorLevel * VOICE_LEVEL_SCALE * unisonCompensation : 0, now);
    oscillatorPanner.pan.setValueAtTime(0, now);
    for (let index = 0; index < this.unisonVoices - 1; index += 1) {
      const layerOscillator = this.context.createOscillator();
      const layerGain = this.context.createGain();
      const layerPanner = this.context.createStereoPanner();
      const layerPitch = this.getUnisonLayerPitch(index, this.unisonVoices - 1);
      layerOscillator.type = this.waveform;
      this.scheduleNoteFrequency(layerOscillator.frequency, previousMidi, midiNote, this.tuneSemitones + this.fineTuneCents / 100 + this.pitchBendSemitones + layerPitch.semitones, now);
      layerOscillator.detune.setValueAtTime(0, now);
      layerOscillator.detune.linearRampToValueAtTime(pitchPeakCents, pitchAttackEnd);
      layerOscillator.detune.linearRampToValueAtTime(pitchSustainCents, pitchDecayEnd);
      layerGain.gain.setValueAtTime(this.oscillatorEnabled ? this.oscillatorLevel * VOICE_LEVEL_SCALE * unisonCompensation : 0, now);
      layerPanner.pan.setValueAtTime(layerPitch.pan, now);
      layerOscillator.connect(layerGain);
      layerGain.connect(layerPanner);
      layerPanner.connect(sourceMixGain);
      unisonLayers.push({ oscillator: layerOscillator, gain: layerGain, panner: layerPanner });
    }
    oscillatorB.connect(levelGainB);
    subOscillator.connect(subLevelGain);
    noiseSource.connect(noiseLevelGain);
    levelGainB.connect(sourceMixGain);
    subLevelGain.connect(sourceMixGain);
    noiseLevelGain.connect(sourceMixGain);
    sourceMixGain.connect(envelopeGain);
    envelopeGain.connect(filter);
    filter.connect(voicePanner);
    if (!this.voiceBus) throw new Error("Audio FX bus is unavailable.");
    voicePanner.connect(this.voiceBus);

    const voice: ActiveVoice = {
      oscillator,
      oscillatorPanner,
      unisonLayers,
      oscillatorB,
      subOscillator,
      noiseSource,
      envelopeGain,
      sourceMixGain,
      levelGain,
      levelGainB,
      subLevelGain,
      noiseLevelGain,
      filter,
      voicePanner,
      midiNote,
      startedAt: now,
      envelope,
      pitchEnvelope,
      pitchEnvelopeStartedAt: now,
      filterEnvelope,
      filterEnvelopeAmount,
      filterEnvelopeStartedAt: now,
      filterReleaseStartedAt: null,
      filterReleaseStartAmount: 0,
      velocity: noteVelocity,
      phaseB: this.phaseMode === "random" ? Math.random() : 0,
      stopping: false,
      cleanedUp: false,
    };
    sourceMixGain.gain.setValueAtTime(this.sourceMixCompensation(), now);
    this.voices.set(id, voice);
    this.lastMidiNote = midiNote;
    const basePhase = this.phaseMode === "random" ? Math.random() : 0;
    if (basePhase > 0) oscillator.setPeriodicWave(createPhaseShiftedWave(this.context, this.waveform, basePhase));
    oscillator.start(now);
    for (let index = 0; index < unisonLayers.length; index += 1) {
      const layer = unisonLayers[index];
      const phase = calculateUnisonPhase(basePhase, index, unisonLayers.length, this.unisonPhaseSpread);
      if (phase > 0) layer.oscillator.setPeriodicWave(createPhaseShiftedWave(this.context, this.waveform, phase));
      layer.oscillator.start(now);
    }
    const phaseB = voice.phaseB;
    const phaseSub = this.phaseMode === "random" ? Math.random() : 0;
    if (phaseB > 0) {
      oscillatorB.setPeriodicWave(this.hardSyncEnabled
        ? createHardSyncWave(this.context, this.oscillatorBWaveform, this.hardSyncRatio, phaseB)
        : createPhaseShiftedWave(this.context, this.oscillatorBWaveform, phaseB));
    }
    if (phaseSub > 0) subOscillator.setPeriodicWave(createPhaseShiftedWave(this.context, "sine", phaseSub));
    oscillatorB.start(now);
    subOscillator.start(now);
    // Start each voice at an independent point in the shared noise buffer.
    noiseSource.start(now, Math.random() * (this.noiseBuffer?.duration ?? 0));
  }

  noteOff(id: string, releaseOverride?: number): void {
    const voice = this.voices.get(id);
    if (!voice || voice.stopping || !this.context) return;
    voice.stopping = true;

    const now = this.context.currentTime;
    const release = this.clamp(releaseOverride ?? voice.envelope.release, 0.005, 8);
    const elapsed = Math.max(0, now - voice.startedAt);
    const attack = Math.max(0.001, voice.envelope.attack);
    const decay = Math.max(0.001, voice.envelope.decay);
    let currentLevel: number;
    if (elapsed < attack) {
      currentLevel = elapsed / attack;
    } else if (elapsed < attack + decay) {
      const decayProgress = (elapsed - attack) / decay;
      currentLevel = 1 + (voice.envelope.sustain - 1) * decayProgress;
    } else {
      currentLevel = voice.envelope.sustain;
    }

    const pitchLevelNow = calculateEnvelopeLevel(voice.pitchEnvelope, voice.pitchEnvelopeStartedAt, now);
    const pitchDetuneNow = voice.pitchEnvelope.amount * pitchLevelNow * 100;
    const pitchReleaseEnd = now + voice.pitchEnvelope.release;
    const pitchOscillators = [voice.oscillator, voice.oscillatorB, voice.subOscillator, ...voice.unisonLayers.map((layer) => layer.oscillator)];
    pitchOscillators.forEach((source) => {
      source.detune.cancelScheduledValues(now);
      source.detune.setValueAtTime(pitchDetuneNow, now);
      source.detune.linearRampToValueAtTime(0, pitchReleaseEnd);
    });

    const filterAmountNow = this.currentFilterEnvelopeAmount(voice, now);
    voice.filterReleaseStartedAt = now;
    voice.filterReleaseStartAmount = filterAmountNow;
    voice.filter.detune.cancelScheduledValues(now);
    voice.filter.detune.setValueAtTime(filterAmountNow * 100, now);
    voice.filter.detune.linearRampToValueAtTime(0, now + voice.filterEnvelope.release);

    voice.envelopeGain.gain.cancelScheduledValues(now);
    voice.envelopeGain.gain.setValueAtTime(Math.max(0.0001, scaleLevelByVelocity(currentLevel, voice.velocity)), now);
    voice.envelopeGain.gain.exponentialRampToValueAtTime(0.0001, now + release);
    this.scheduleVoiceStop(id, voice, now + Math.max(release, voice.pitchEnvelope.release) + 0.02);
  }

  releaseAllNotes(): void {
    for (const id of [...this.voices.keys()]) this.noteOff(id, 0.035);
  }

  playTestTone(): void {
    if (!this.context || this.context.state !== "running" || !this.masterGain) {
      throw new Error("Start the audio engine before playing the test tone.");
    }
    const oscillator = this.context.createOscillator();
    const voiceGain = this.context.createGain();
    const now = this.context.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(440, now);
    voiceGain.gain.setValueAtTime(0, now);
    voiceGain.gain.linearRampToValueAtTime(0.12, now + 0.015);
    voiceGain.gain.setValueAtTime(0.12, now + 0.22);
    voiceGain.gain.linearRampToValueAtTime(0, now + 0.32);
    oscillator.connect(voiceGain);
    if (!this.voiceBus) throw new Error("Audio FX bus is unavailable.");
    voiceGain.connect(this.voiceBus);
    oscillator.start(now);
    oscillator.stop(now + 0.34);
    oscillator.onended = () => {
      oscillator.disconnect();
      voiceGain.disconnect();
    };
  }

  async stop(): Promise<void> {
    const context = this.context;
    this.voices.clear();
    this.context = null;
    this.masterGain = null;
    this.voiceBus = null;
    this.waveshaper = null;
    this.delayNode = null;
    this.delayFeedback = null;
    this.delayWetGain = null;
    this.reverbWetGain = null;
    this.lfoOscillator = null;
    this.lfoGain = null;
    if (context && context.state !== "closed") await context.close();
  }

  private stealVoice(): void {
    const candidates = [...this.voices.entries()];
    if (candidates.length === 0) return;

    // Reuse the slot occupied by a releasing voice before interrupting a held note.
    const releasing = candidates.filter(([, voice]) => voice.stopping);
    const pool = releasing.length > 0 ? releasing : candidates;
    pool.sort(([, a], [, b]) => a.startedAt - b.startedAt);
    const [id, voice] = pool[0];
    const now = this.context?.currentTime ?? 0;

    voice.stopping = true;
    voice.envelopeGain.gain.cancelScheduledValues(now);
    voice.envelopeGain.gain.setTargetAtTime(0, now, 0.002);
    // Remove the slot immediately; the short fade continues while the replacement voice starts.
    if (this.voices.get(id) === voice) this.voices.delete(id);
    this.scheduleVoiceStop(id, voice, now + 0.008);
  }

  private scheduleVoiceStop(id: string, voice: ActiveVoice, stopAt: number): void {
    voice.oscillator.onended = () => this.cleanupVoice(id, voice);
    const sources: Array<OscillatorNode | AudioBufferSourceNode> = [
      voice.oscillator,
      ...voice.unisonLayers.map((layer) => layer.oscillator),
      voice.oscillatorB,
      voice.subOscillator,
      voice.noiseSource,
    ];
    for (const source of sources) {
      try {
        source.stop(stopAt);
      } catch {
        // A source may already have been stopped during a rapid retrigger or shutdown.
      }
    }
  }

  private cleanupVoice(id: string, voice: ActiveVoice): void {
    if (voice.cleanedUp) return;
    voice.cleanedUp = true;
    voice.oscillator.disconnect();
    voice.oscillatorPanner.disconnect();
    for (const layer of voice.unisonLayers) { layer.oscillator.disconnect(); layer.gain.disconnect(); layer.panner.disconnect(); }
    voice.oscillatorB.disconnect();
    voice.subOscillator.disconnect();
    voice.noiseSource.disconnect();
    voice.envelopeGain.disconnect();
    voice.sourceMixGain.disconnect();
    voice.levelGain.disconnect();
    voice.levelGainB.disconnect();
    voice.subLevelGain.disconnect();
    voice.noiseLevelGain.disconnect();
    // A voice may outlive its AudioContext during shutdown/restart. The engine's
    // current LFO can then belong to a different context, so guard this cross-context disconnect.
    try {
      this.lfoGain?.disconnect(voice.filter.detune);
    } catch {
      // The source may already be disconnected or belong to a closed AudioContext.
    }
    voice.filter.disconnect();
    voice.voicePanner.disconnect();
    if (this.voices.get(id) === voice) this.voices.delete(id);
  }

  private scheduleNoteFrequency(param: AudioParam, fromMidi: number, toMidi: number, tuning: number, now: number): void {
    const target = this.midiToFrequency(toMidi, tuning);
    if (this.glideTime <= 0 || fromMidi === toMidi) {
      param.setValueAtTime(target, now);
      return;
    }
    param.setValueAtTime(this.midiToFrequency(fromMidi, tuning), now);
    param.linearRampToValueAtTime(target, now + this.glideTime);
  }

  private updateOscillatorVoiceGains(voice: ActiveVoice, now: number): void {
    const compensation = 1 / Math.sqrt(voice.unisonLayers.length + 1);
    const gain = this.oscillatorEnabled ? this.oscillatorLevel * VOICE_LEVEL_SCALE * compensation : 0;
    voice.levelGain.gain.setTargetAtTime(gain, now, 0.012);
    for (const layer of voice.unisonLayers) layer.gain.gain.setTargetAtTime(gain, now, 0.012);
    this.updateVoiceMixGain(voice, now);
  }

  private getUnisonLayerPitch(index: number, layerCount: number): { semitones: number; pan: number } {
    return calculateUnisonLayerPitch(index, layerCount, this.unisonDetuneCents, this.unisonWidth);
  }

  private sourceMixCompensation(): number {
    const squared = (this.oscillatorEnabled ? this.oscillatorLevel : 0) ** 2
      + (this.oscillatorBEnabled ? this.oscillatorBLevel ** 2 : 0)
      + (this.subEnabled ? this.subLevel ** 2 : 0)
      + (this.noiseEnabled ? this.noiseLevel ** 2 : 0);
    return squared > 1 ? 1 / Math.sqrt(squared) : 1;
  }

  private updateVoiceMixGain(voice: ActiveVoice, now: number): void {
    voice.sourceMixGain.gain.setTargetAtTime(this.sourceMixCompensation(), now, 0.018);
  }

  private currentFilterEnvelopeAmount(voice: ActiveVoice, now: number): number {
    return calculateFilterEnvelopeAmount(
      voice.filterEnvelope,
      voice.filterEnvelopeAmount,
      voice.filterEnvelopeStartedAt,
      voice.filterReleaseStartedAt,
      voice.filterReleaseStartAmount,
      now,
    );
  }

  private midiToFrequency(midiNote: number, tuneSemitones = this.tuneSemitones): number {
    return 440 * Math.pow(2, (midiNote + tuneSemitones - 69) / 12);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  private applyDistortionCurve(): void {
    if (!this.waveshaper) return;
    if (this.distortionAmount <= 0) {
      this.waveshaper.curve = null;
      return;
    }
    const samples = 2048;
    const curve = new Float32Array(samples);
    const drive = 1 + this.distortionAmount * 0.28;
    const normalizer = Math.tanh(drive);
    for (let index = 0; index < samples; index += 1) {
      const input = (index * 2) / (samples - 1) - 1;
      curve[index] = Math.tanh(input * drive) / normalizer;
    }
    this.waveshaper.curve = curve;
  }

  private applyMasterGain(): void {
    if (!this.masterGain || !this.context) return;
    const target = this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(target, this.context.currentTime, 0.015);
  }
}

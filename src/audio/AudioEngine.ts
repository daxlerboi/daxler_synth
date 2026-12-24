export type AudioEngineStatus = "offline" | "starting" | "ready" | "error";
export type OscillatorWaveform = OscillatorType;
export type FilterMode = "lowpass" | "highpass" | "bandpass";

export interface FilterSettings {
  cutoff: number;
  resonance: number;
  mode: FilterMode;
}

export interface AmpEnvelope {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

interface ActiveVoice {
  oscillator: OscillatorNode;
  envelopeGain: GainNode;
  levelGain: GainNode;
  filter: BiquadFilterNode;
  midiNote: number;
  startedAt: number;
  envelope: AmpEnvelope;
  stopping: boolean;
}

const DEFAULT_ENVELOPE: AmpEnvelope = {
  attack: 0.012,
  decay: 0.18,
  sustain: 0.72,
  release: 0.16,
};

const MAX_POLYPHONY = 8;
const VOICE_LEVEL_SCALE = 0.18;

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.75;
  private muted = false;
  private voices = new Map<string, ActiveVoice>();
  private waveform: OscillatorWaveform = "sawtooth";
  private oscillatorLevel = 0.75;
  private tuneSemitones = 0;
  private envelope: AmpEnvelope = { ...DEFAULT_ENVELOPE };
  private filterSettings: FilterSettings = { cutoff: 12000, resonance: 18, mode: "lowpass" };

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
      masterGain.gain.value = this.muted ? 0 : this.masterVolume;
      masterGain.connect(context.destination);
      this.context = context;
      this.masterGain = masterGain;
    }
    if (this.context.state !== "running") await this.context.resume();
    if (this.context.state !== "running") {
      throw new Error("The browser did not allow the audio engine to start.");
    }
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
  }): void {
    if (settings.waveform) {
      this.waveform = settings.waveform;
      for (const voice of this.voices.values()) {
        if (!voice.stopping) voice.oscillator.type = this.waveform;
      }
    }
    if (settings.level !== undefined && Number.isFinite(settings.level)) {
      this.oscillatorLevel = Math.min(1, Math.max(0, settings.level));
      const now = this.context?.currentTime ?? 0;
      for (const voice of this.voices.values()) {
        if (!voice.stopping) {
          voice.levelGain.gain.setTargetAtTime(this.oscillatorLevel * VOICE_LEVEL_SCALE, now, 0.012);
        }
      }
    }
    if (settings.tuneSemitones !== undefined && Number.isFinite(settings.tuneSemitones)) {
      this.tuneSemitones = Math.min(48, Math.max(-48, settings.tuneSemitones));
      const now = this.context?.currentTime ?? 0;
      for (const voice of this.voices.values()) {
        if (!voice.stopping) {
          voice.oscillator.frequency.setTargetAtTime(this.midiToFrequency(voice.midiNote), now, 0.012);
        }
      }
    }
  }

  setFilterSettings(settings: Partial<FilterSettings>): void {
    const next = { ...this.filterSettings, ...settings };
    this.filterSettings = {
      cutoff: this.clamp(Number.isFinite(next.cutoff) ? next.cutoff : this.filterSettings.cutoff, 20, 20000),
      resonance: this.clamp(Number.isFinite(next.resonance) ? next.resonance : this.filterSettings.resonance, 0, 100),
      mode: next.mode === "highpass" || next.mode === "bandpass" ? next.mode : "lowpass",
    };
    if (!this.context) return;
    const now = this.context.currentTime;
    const maxFrequency = Math.min(20000, this.context.sampleRate * 0.475);
    const frequency = this.clamp(this.filterSettings.cutoff, 20, maxFrequency);
    const q = 0.0001 + Math.pow(this.filterSettings.resonance / 100, 2) * 18;
    for (const voice of this.voices.values()) {
      if (voice.stopping) continue;
      voice.filter.type = this.filterSettings.mode;
      voice.filter.frequency.setTargetAtTime(frequency, now, 0.018);
      voice.filter.Q.setTargetAtTime(q, now, 0.018);
    }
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

  noteOn(id: string, midiNote: number): void {
    if (!this.context || this.context.state !== "running" || !this.masterGain) {
      throw new Error("Power on the audio engine before playing notes.");
    }
    if (!Number.isFinite(midiNote) || midiNote < 0 || midiNote > 127) return;

    this.noteOff(id, 0.008);
    const activeVoices = [...this.voices.entries()].filter(([, voice]) => !voice.stopping);
    if (activeVoices.length >= MAX_POLYPHONY) {
      const [oldestId] = activeVoices[0];
      this.noteOff(oldestId, 0.018);
    }

    const oscillator = this.context.createOscillator();
    const envelopeGain = this.context.createGain();
    const levelGain = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    const now = this.context.currentTime;
    const envelope = { ...this.envelope };
    const attackEnd = now + Math.max(0.001, envelope.attack);
    const decayEnd = attackEnd + Math.max(0.001, envelope.decay);
    const peak = 1;

    oscillator.type = this.waveform;
    oscillator.frequency.setValueAtTime(this.midiToFrequency(midiNote), now);
    envelopeGain.gain.setValueAtTime(0.0001, now);
    envelopeGain.gain.linearRampToValueAtTime(peak, attackEnd);
    envelopeGain.gain.linearRampToValueAtTime(Math.max(0.0001, envelope.sustain), decayEnd);
    levelGain.gain.setValueAtTime(this.oscillatorLevel * VOICE_LEVEL_SCALE, now);
    filter.type = this.filterSettings.mode;
    filter.frequency.setValueAtTime(this.clamp(this.filterSettings.cutoff, 20, Math.min(20000, this.context.sampleRate * 0.475)), now);
    filter.Q.setValueAtTime(0.0001 + Math.pow(this.filterSettings.resonance / 100, 2) * 18, now);

    oscillator.connect(envelopeGain);
    envelopeGain.connect(levelGain);
    levelGain.connect(filter);
    filter.connect(this.masterGain);

    const voice: ActiveVoice = {
      oscillator,
      envelopeGain,
      levelGain,
      filter,
      midiNote,
      startedAt: now,
      envelope,
      stopping: false,
    };
    this.voices.set(id, voice);
    oscillator.start(now);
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

    voice.envelopeGain.gain.cancelScheduledValues(now);
    voice.envelopeGain.gain.setValueAtTime(Math.max(0.0001, currentLevel), now);
    voice.envelopeGain.gain.exponentialRampToValueAtTime(0.0001, now + release);
    voice.oscillator.stop(now + release + 0.02);
    voice.oscillator.onended = () => {
      voice.oscillator.disconnect();
      voice.envelopeGain.disconnect();
      voice.levelGain.disconnect();
      voice.filter.disconnect();
      if (this.voices.get(id) === voice) this.voices.delete(id);
    };
  }

  releaseAllNotes(): void {
    for (const id of this.voices.keys()) this.noteOff(id, 0.035);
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
    voiceGain.connect(this.masterGain);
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
    if (context && context.state !== "closed") await context.close();
  }

  private midiToFrequency(midiNote: number): number {
    return 440 * Math.pow(2, (midiNote + this.tuneSemitones - 69) / 12);
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
  }

  private applyMasterGain(): void {
    if (!this.masterGain || !this.context) return;
    const target = this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(target, this.context.currentTime, 0.015);
  }
}

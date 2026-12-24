export type AudioEngineStatus = "offline" | "starting" | "ready" | "error";
export type OscillatorWaveform = OscillatorType;

interface ActiveVoice {
  oscillator: OscillatorNode;
  gain: GainNode;
  stopping: boolean;
}

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.75;
  private muted = false;
  private voices = new Map<string, ActiveVoice>();
  private waveform: OscillatorWaveform = "sawtooth";
  private oscillatorLevel = 0.75;
  private tuneSemitones = 0;

  get status(): AudioContextState | "offline" {
    return this.context?.state ?? "offline";
  }

  get activeVoiceCount(): number {
    return this.voices.size;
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
        if (!voice.stopping) voice.gain.gain.setTargetAtTime(this.oscillatorLevel * 0.18, now, 0.012);
      }
    }
    if (settings.tuneSemitones !== undefined && Number.isFinite(settings.tuneSemitones)) {
      this.tuneSemitones = Math.min(48, Math.max(-48, settings.tuneSemitones));
      const now = this.context?.currentTime ?? 0;
      for (const [id, voice] of this.voices) {
        if (!voice.stopping) {
          const midiNote = Number(id.split(":").at(-1));
          if (Number.isFinite(midiNote)) {
            voice.oscillator.frequency.setTargetAtTime(this.midiToFrequency(midiNote), now, 0.012);
          }
        }
      }
    }
  }

  noteOn(id: string, midiNote: number): void {
    if (!this.context || this.context.state !== "running" || !this.masterGain) {
      throw new Error("Power on the audio engine before playing notes.");
    }
    if (!Number.isFinite(midiNote) || midiNote < 0 || midiNote > 127) return;
    this.noteOff(id, 0.008);

    const oscillator = this.context.createOscillator();
    const voiceGain = this.context.createGain();
    const now = this.context.currentTime;
    oscillator.type = this.waveform;
    oscillator.frequency.setValueAtTime(this.midiToFrequency(midiNote), now);
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(Math.max(0.0001, this.oscillatorLevel * 0.18), now + 0.012);
    oscillator.connect(voiceGain);
    voiceGain.connect(this.masterGain);
    this.voices.set(id, { oscillator, gain: voiceGain, stopping: false });
    oscillator.start(now);
  }

  noteOff(id: string, releaseSeconds = 0.09): void {
    const voice = this.voices.get(id);
    if (!voice || voice.stopping || !this.context) return;
    voice.stopping = true;
    const now = this.context.currentTime;
    const release = Math.max(0.01, releaseSeconds);
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
    voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + release);
    voice.oscillator.stop(now + release + 0.015);
    voice.oscillator.onended = () => {
      voice.oscillator.disconnect();
      voice.gain.disconnect();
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

  private applyMasterGain(): void {
    if (!this.masterGain || !this.context) return;
    const target = this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(target, this.context.currentTime, 0.015);
  }
}

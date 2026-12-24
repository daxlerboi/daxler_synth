export type AudioEngineStatus = "offline" | "starting" | "ready" | "error";

export class AudioEngine {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterVolume = 0.75;
  private muted = false;

  get status(): AudioContextState | "offline" {
    return this.context?.state ?? "offline";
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

    if (this.context.state !== "running") {
      await this.context.resume();
    }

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
    this.context = null;
    this.masterGain = null;
    if (context && context.state !== "closed") {
      await context.close();
    }
  }

  private applyMasterGain(): void {
    if (!this.masterGain || !this.context) return;
    const target = this.muted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(target, this.context.currentTime, 0.015);
  }
}

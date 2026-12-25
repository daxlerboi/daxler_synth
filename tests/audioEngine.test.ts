import { afterEach, describe, expect, it, vi } from "vitest";
import { AudioEngine } from "../src/audio/AudioEngine";

class MockAudioParam {
  value = 0;
  calls: Array<{ method: string; args: number[] }> = [];
  setValueAtTime(value: number, time: number) { this.value = value; this.calls.push({ method: "setValueAtTime", args: [value, time] }); }
  setTargetAtTime(value: number, time: number, constant: number) { this.value = value; this.calls.push({ method: "setTargetAtTime", args: [value, time, constant] }); }
  linearRampToValueAtTime(value: number, time: number) { this.value = value; this.calls.push({ method: "linearRampToValueAtTime", args: [value, time] }); }
  exponentialRampToValueAtTime(value: number, time: number) { this.value = value; this.calls.push({ method: "exponentialRampToValueAtTime", args: [value, time] }); }
  cancelScheduledValues(time: number) { this.calls.push({ method: "cancelScheduledValues", args: [time] }); }
}

class MockNode {
  connections: MockNode[] = [];
  kind = "node";
  connect(destination: MockNode) { this.connections.push(destination); return destination; }
  disconnect(destination?: MockNode) {
    if (destination) this.connections = this.connections.filter((node) => node !== destination);
    else this.connections = [];
  }
}
class MockGain extends MockNode { gain = new MockAudioParam(); kind = "gain"; }
class MockOscillator extends MockNode {
  frequency = new MockAudioParam();
  detune = new MockAudioParam();
  type: OscillatorType = "sine";
  onended: (() => void) | null = null;
  started = false;
  stoppedAt: number | null = null;
  kind = "oscillator";
  start() { this.started = true; }
  stop(time = 0) { this.stoppedAt = time; }
  setPeriodicWave() {}
}
class MockBufferSource extends MockOscillator { buffer: AudioBuffer | null = null; loop = false; kind = "buffer-source"; }
class MockPanner extends MockNode { pan = new MockAudioParam(); kind = "panner"; }
class MockFilter extends MockNode {
  frequency = new MockAudioParam(); detune = new MockAudioParam(); Q = new MockAudioParam();
  type: BiquadFilterType = "lowpass"; kind = "filter";
}
class MockWaveShaper extends MockNode { curve: Float32Array | null = null; oversample: OverSampleType = "none"; kind = "waveshaper"; }
class MockDelay extends MockNode { delayTime = new MockAudioParam(); kind = "delay"; }
class MockConvolver extends MockNode { normalize = true; buffer: AudioBuffer | null = null; kind = "convolver"; }
class MockCompressor extends MockNode {
  threshold = new MockAudioParam(); knee = new MockAudioParam(); ratio = new MockAudioParam();
  attack = new MockAudioParam(); release = new MockAudioParam(); kind = "compressor";
}

class MockAudioContext {
  state: AudioContextState = "running";
  currentTime = 1;
  sampleRate = 8000;
  destination = new MockNode();
  nodes: MockNode[] = [];
  private add<T extends MockNode>(node: T): T { this.nodes.push(node); return node; }
  createGain() { return this.add(new MockGain()); }
  createOscillator() { return this.add(new MockOscillator()); }
  createBufferSource() { return this.add(new MockBufferSource()); }
  createStereoPanner() { return this.add(new MockPanner()); }
  createBiquadFilter() { return this.add(new MockFilter()); }
  createWaveShaper() { return this.add(new MockWaveShaper()); }
  createDelay() { return this.add(new MockDelay()); }
  createConvolver() { return this.add(new MockConvolver()); }
  createDynamicsCompressor() { return this.add(new MockCompressor()); }
  createBuffer(channels: number, length: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { duration: length / this.sampleRate, getChannelData: (channel: number) => data[channel] } as AudioBuffer;
  }
  createPeriodicWave() { return {} as PeriodicWave; }
  async resume() { this.state = "running"; }
  async close() { this.state = "closed"; }
}

const contexts: MockAudioContext[] = [];
class TestAudioContext extends MockAudioContext {
  constructor() { super(); contexts.push(this); }
}

afterEach(() => {
  vi.unstubAllGlobals();
  contexts.length = 0;
});

function installAudioContext() {
  vi.stubGlobal("AudioContext", TestAudioContext);
  vi.stubGlobal("window", { AudioContext: TestAudioContext });
}

describe("AudioEngine lifecycle and voice handling", () => {
  it("routes voice audio through the FX chain before master output", async () => {
    installAudioContext();
    const engine = new AudioEngine();
    await engine.start();
    const context = contexts[0];
    const gainNodes = context.nodes.filter((node) => node.kind === "gain");
    const voiceBus = gainNodes[1];
    const waveshaper = context.nodes.find((node) => node.kind === "waveshaper")!;
    const compressor = context.nodes.find((node) => node.kind === "compressor")!;
    const masterGain = gainNodes[0];
    engine.noteOn("graph-note", 60);
    const voicePanners = context.nodes.filter((node) => node.kind === "panner");
    expect(voicePanners[1].connections).toContain(voiceBus);
    expect(voiceBus.connections).toContain(waveshaper);
    expect(waveshaper.connections.some((node) => node.kind === "delay")).toBe(true);
    expect(waveshaper.connections.some((node) => node.kind === "convolver")).toBe(true);
    expect(compressor.connections).toContain(masterGain);
    expect(masterGain.connections).toContain(context.destination);
    await engine.stop();
  });

  it("caps polyphony at eight voices and steals the oldest voice", async () => {
    installAudioContext();
    const engine = new AudioEngine();
    await engine.start();
    for (let note = 0; note < 9; note += 1) engine.noteOn(`note-${note}`, 48 + note);
    const oscillators = contexts[0].nodes.filter((node): node is MockOscillator => node instanceof MockOscillator && node.kind === "oscillator");
    expect(oscillators[1].stoppedAt).toBeCloseTo(1.008);
    expect(oscillators[4].stoppedAt).toBeNull();
    expect(engine.activeVoiceCount).toBe(8);
    await engine.stop();
  });

  it("schedules a release and ignores a repeated note-off safely", async () => {
    installAudioContext();
    const engine = new AudioEngine();
    await engine.start();
    engine.noteOn("held", 60);
    const context = contexts[0];
    const gains = context.nodes.filter((node): node is MockGain => node instanceof MockGain);
    engine.noteOff("held");
    expect(engine.activeVoiceCount).toBe(0);
    expect(gains.some((gain) => gain.gain.calls.some((call) => call.method === "exponentialRampToValueAtTime"))).toBe(true);
    expect(() => engine.noteOff("held")).not.toThrow();
    await engine.stop();
  });

  it("supports rapid same-ID retriggering without losing the replacement voice", async () => {
    installAudioContext();
    const engine = new AudioEngine();
    await engine.start();
    engine.noteOn("key-a", 60);
    engine.noteOn("key-a", 64);
    expect(engine.activeVoiceCount).toBe(1);
    engine.noteOff("key-a");
    expect(engine.activeVoiceCount).toBe(0);
    await engine.stop();
  });

  it("closes and recreates its AudioContext on restart", async () => {
    installAudioContext();
    const engine = new AudioEngine();
    await engine.start();
    engine.noteOn("before-shutdown", 60);
    const firstContext = contexts[0];
    await engine.stop();
    expect(engine.activeVoiceCount).toBe(0);
    expect(firstContext.state).toBe("closed");
    await engine.start();
    expect(contexts).toHaveLength(2);
    expect(contexts[1].state).toBe("running");
    engine.noteOn("after-restart", 64);
    expect(engine.activeVoiceCount).toBe(1);
    await engine.stop();
  });
});

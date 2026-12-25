import { describe, expect, it } from "vitest";
import { isPatchSettings } from "../src/audio/patchValidation";

const validPatch = {
  waveform: "saw", waveformB: "sine", filterMode: "lowpass",
  level: 75, levelB: 50, tune: 0, tuneB: 0, fineTune: 0, fineTuneB: 0,
  pitchBend: 0, pan: 0, distortion: 0, glideTime: 0, delayTime: 320,
  delayFeedback: 28, delayMix: 0, reverbMix: 0, lfoRate: 2, lfoDepth: 0,
  unisonVoices: 1, unisonDetune: 18, unisonWidth: 65, subLevel: 35, noiseLevel: 20,
  attack: 12, decay: 180, sustain: 72, release: 160, cutoff: 4000, resonance: 18,
  filterAttack: 5, filterDecay: 350, filterSustain: 0, filterRelease: 180, filterAmount: 24,
  enabled: true, oscillatorBEnabled: false, subEnabled: false, noiseEnabled: false, legatoOnly: true,
};

describe("patch validation", () => {
  it("accepts a complete patch within the UI parameter ranges", () => {
    expect(isPatchSettings(validPatch)).toBe(true);
  });

  it.each([
    ["level", 101], ["tuneB", 25], ["fineTuneB", -101], ["pan", 1.1],
    ["delayTime", 9], ["delayFeedback", 86], ["lfoRate", 0], ["unisonVoices", 2],
    ["release", 4], ["cutoff", 20001], ["filterAmount", 49], ["pitchEnvAmount", 25],
    ["hardSyncRatio", 8.1], ["unisonPhaseSpread", 361],
  ])("rejects out-of-range %s values", (key, value) => {
    expect(isPatchSettings({ ...validPatch, [key]: value })).toBe(false);
  });

  it("accepts older v1 patches without optional newer controls", () => {
    expect(isPatchSettings(validPatch)).toBe(true);
  });

  it("rejects non-finite values and malformed arrays", () => {
    expect(isPatchSettings({ ...validPatch, level: Number.NaN })).toBe(false);
    expect(isPatchSettings([])).toBe(false);
  });
});

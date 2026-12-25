import { describe, expect, it } from "vitest";
import {
  calculateEnvelopeLevel,
  calculateFilterEnvelopeAmount,
  calculateUnisonLayerPitch,
  calculateUnisonPhase,
  scaleLevelByVelocity,
} from "../src/audio/dspMath";

describe("unison layer calculations", () => {
  it("spreads symmetric layers with consistent detune and pan", () => {
    const leftNear = calculateUnisonLayerPitch(0, 4, 20, 50);
    const rightNear = calculateUnisonLayerPitch(1, 4, 20, 50);
    const leftWide = calculateUnisonLayerPitch(2, 4, 20, 50);
    const rightWide = calculateUnisonLayerPitch(3, 4, 20, 50);

    expect(leftNear.semitones).toBeCloseTo(-0.05);
    expect(rightNear.semitones).toBeCloseTo(0.05);
    expect(leftWide.semitones).toBeCloseTo(-0.1);
    expect(rightWide.semitones).toBeCloseTo(0.1);
    expect(leftNear.pan).toBeCloseTo(-0.25);
    expect(rightWide.pan).toBeCloseTo(0.5);
  });

  it("returns neutral values when there are no unison layers", () => {
    expect(calculateUnisonLayerPitch(0, 0, 30, 80)).toEqual({ semitones: 0, pan: 0 });
  });
});

describe("filter envelope calculations", () => {
  const envelope = { attack: 0.1, decay: 0.2, sustain: 0.25, release: 0.2 };

  it("calculates attack, decay and sustain in semitone space", () => {
    expect(calculateFilterEnvelopeAmount(envelope, 12, 0, null, 0, 0.05)).toBeCloseTo(6);
    expect(calculateFilterEnvelopeAmount(envelope, 12, 0, null, 0, 0.1)).toBeCloseTo(12);
    expect(calculateFilterEnvelopeAmount(envelope, 12, 0, null, 0, 0.2)).toBeCloseTo(7.5);
    expect(calculateFilterEnvelopeAmount(envelope, 12, 0, null, 0, 0.4)).toBeCloseTo(3);
  });

  it("releases smoothly from the measured release-start amount", () => {
    expect(calculateFilterEnvelopeAmount(envelope, 12, 0, 0.4, 3, 0.5)).toBeCloseTo(1.5);
    expect(calculateFilterEnvelopeAmount(envelope, 12, 0, 0.4, 3, 0.6)).toBeCloseTo(0);
  });
});

describe("pitch envelope ADSR calculations", () => {
  const envelope = { attack: 0.1, decay: 0.2, sustain: 0.25 };
  it("rises through attack and decays to sustain", () => {
    expect(calculateEnvelopeLevel(envelope, 1, 1.05)).toBeCloseTo(0.5);
    expect(calculateEnvelopeLevel(envelope, 1, 1.2)).toBeCloseTo(0.625);
    expect(calculateEnvelopeLevel(envelope, 1, 1.4)).toBeCloseTo(0.25);
  });
  it("clamps pre-attack elapsed time to zero", () => {
    expect(calculateEnvelopeLevel(envelope, 1, 0.5)).toBe(0);
  });
});

describe("velocity scaling", () => {
  it("scales level and clamps out-of-range velocity", () => {
    expect(scaleLevelByVelocity(0.8, 0.5)).toBeCloseTo(0.4);
    expect(scaleLevelByVelocity(0.8, 2)).toBeCloseTo(0.8);
    expect(scaleLevelByVelocity(0.8, -1)).toBe(0);
  });
});

describe("unison phase distribution", () => {
  it("keeps the base phase when there are no layers", () => {
    expect(calculateUnisonPhase(0.25, 0, 0, 180)).toBeCloseTo(0.25);
  });
  it("distributes layers across the configured phase spread", () => {
    expect(calculateUnisonPhase(0, 0, 2, 180)).toBeCloseTo(1 / 6);
    expect(calculateUnisonPhase(0, 1, 2, 180)).toBeCloseTo(1 / 3);
  });
  it("wraps phase and clamps spread to one full cycle", () => {
    expect(calculateUnisonPhase(0.9, 0, 1, 360)).toBeCloseTo(0.4);
    expect(calculateUnisonPhase(0.9, 0, 1, 720)).toBeCloseTo(0.4);
  });
});

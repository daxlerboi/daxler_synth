const ranges: Record<string, readonly [number, number]> = {
  level: [0, 100], levelB: [0, 100],
  tune: [-24, 24], tuneB: [-24, 24], fineTune: [-100, 100], fineTuneB: [-100, 100],
  pitchBend: [-2, 2], pan: [-1, 1], distortion: [0, 100], glideTime: [0, 2000],
  delayTime: [10, 1500], delayFeedback: [0, 85], delayMix: [0, 100], reverbMix: [0, 100],
  lfoRate: [0.05, 20], lfoDepth: [0, 100],
  unisonDetune: [0, 50], unisonWidth: [0, 100],
  subLevel: [0, 100], noiseLevel: [0, 100],
  attack: [0, 2000], decay: [0, 3000], sustain: [0, 100], release: [5, 4000],
  cutoff: [20, 20000], resonance: [0, 100],
  filterAttack: [0, 2000], filterDecay: [0, 3000], filterSustain: [0, 100],
  filterRelease: [5, 4000], filterAmount: [-48, 48],
  pitchEnvAmount: [-24, 24], pitchEnvAttack: [0, 1000], pitchEnvDecay: [0, 2000],
  pitchEnvSustain: [0, 100], pitchEnvRelease: [5, 2000],
  hardSyncRatio: [1.01, 8], unisonPhaseSpread: [0, 360],
};

const optionalNumericKeys = new Set([
  "pitchEnvAmount", "pitchEnvAttack", "pitchEnvDecay", "pitchEnvSustain",
  "pitchEnvRelease", "hardSyncRatio", "unisonPhaseSpread",
]);

export function isPatchSettings<T extends Record<string, unknown>>(value: unknown): value is T {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  const requiredNumericKeys = [
    "level", "levelB", "tune", "tuneB", "fineTune", "fineTuneB", "pitchBend", "pan",
    "distortion", "glideTime", "delayTime", "delayFeedback", "delayMix", "reverbMix",
    "lfoRate", "lfoDepth", "unisonVoices", "unisonDetune", "unisonWidth", "subLevel",
    "noiseLevel", "attack", "decay", "sustain", "release", "cutoff", "resonance",
    "filterAttack", "filterDecay", "filterSustain", "filterRelease", "filterAmount",
  ];
  const optionalKeys = [...optionalNumericKeys];
  const booleanKeys = ["enabled", "oscillatorBEnabled", "subEnabled", "noiseEnabled", "legatoOnly"];
  if (
    !["sine", "saw", "square", "triangle"].includes(String(candidate.waveform)) ||
    !["sine", "saw", "square", "triangle"].includes(String(candidate.waveformB)) ||
    !["lowpass", "highpass", "bandpass"].includes(String(candidate.filterMode)) ||
    !requiredNumericKeys.every((key) => typeof candidate[key] === "number" && Number.isFinite(candidate[key])) ||
    !optionalKeys.every((key) => candidate[key] === undefined || (typeof candidate[key] === "number" && Number.isFinite(candidate[key]))) ||
    !booleanKeys.every((key) => typeof candidate[key] === "boolean") ||
    (candidate.hardSyncEnabled !== undefined && typeof candidate.hardSyncEnabled !== "boolean") ||
    (candidate.phaseMode !== undefined && candidate.phaseMode !== "reset" && candidate.phaseMode !== "random")
  ) return false;

  if (![1, 3, 5, 7].includes(candidate.unisonVoices as number)) return false;
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const raw = candidate[key];
    if (raw === undefined && optionalNumericKeys.has(key)) continue;
    if (typeof raw !== "number" || raw < min || raw > max) return false;
  }
  return true;
}

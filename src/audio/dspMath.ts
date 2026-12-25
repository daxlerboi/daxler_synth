export interface FilterEnvelopeShape {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export function calculateUnisonLayerPitch(
  index: number,
  layerCount: number,
  detuneCents: number,
  width: number,
): { semitones: number; pan: number } {
  if (layerCount <= 0) return { semitones: 0, pan: 0 };
  const pair = Math.floor(index / 2) + 1;
  const direction = index % 2 === 0 ? -1 : 1;
  const fraction = pair / Math.ceil(layerCount / 2);
  return {
    semitones: direction * detuneCents * fraction / 200,
    pan: direction * width / 100 * fraction,
  };
}

export function calculateFilterEnvelopeAmount(
  envelope: FilterEnvelopeShape,
  amount: number,
  startedAt: number,
  releaseStartedAt: number | null,
  releaseStartAmount: number,
  now: number,
): number {
  if (releaseStartedAt !== null) {
    const progress = Math.min(1, Math.max(0, (now - releaseStartedAt) / envelope.release));
    return releaseStartAmount * (1 - progress);
  }
  const elapsed = Math.max(0, now - startedAt);
  const attack = Math.max(0.001, envelope.attack);
  const decay = Math.max(0.001, envelope.decay);
  if (elapsed < attack) return amount * (elapsed / attack);
  if (elapsed < attack + decay) {
    const progress = (elapsed - attack) / decay;
    return amount * (1 + (envelope.sustain - 1) * progress);
  }
  return amount * envelope.sustain;
}

export function calculateEnvelopeLevel(
  envelope: Pick<FilterEnvelopeShape, "attack" | "decay" | "sustain">,
  startedAt: number,
  now: number,
): number {
  const elapsed = Math.max(0, now - startedAt);
  const attack = Math.max(0.001, envelope.attack);
  const decay = Math.max(0.001, envelope.decay);
  if (elapsed < attack) return elapsed / attack;
  if (elapsed < attack + decay) {
    const progress = (elapsed - attack) / decay;
    return 1 + (envelope.sustain - 1) * progress;
  }
  return envelope.sustain;
}

export function scaleLevelByVelocity(level: number, velocity: number): number {
  return level * Math.min(1, Math.max(0, velocity));
}

export function calculateUnisonPhase(basePhase: number, index: number, layerCount: number, spreadDegrees: number): number {
  if (layerCount <= 0) return ((basePhase % 1) + 1) % 1;
  const spread = Math.min(360, Math.max(0, Number.isFinite(spreadDegrees) ? spreadDegrees : 0)) / 360;
  // Keep every layer inside the spread arc; never land the final layer back on the master phase at 360°.
  const phase = basePhase + ((index + 1) / (layerCount + 1)) * spread;
  return ((phase % 1) + 1) % 1;
}

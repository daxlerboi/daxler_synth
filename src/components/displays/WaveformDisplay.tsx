export type WaveformType = "sine" | "saw" | "square" | "triangle";

const paths: Record<WaveformType, string> = {
  sine: "M0 32 C16 2 32 2 48 32 S80 62 96 32 S128 2 144 32 S176 62 192 32 S224 2 240 32 S272 62 288 32 S320 2 336 32 S368 62 384 32",
  saw: "M0 58 L48 6 L48 58 L96 6 L96 58 L144 6 L144 58 L192 6 L192 58 L240 6 L240 58 L288 6 L288 58 L336 6 L336 58 L384 6",
  square: "M0 10 H48 V54 H96 V10 H144 V54 H192 V10 H240 V54 H288 V10 H336 V54 H384",
  triangle: "M0 54 L48 10 L96 54 L144 10 L192 54 L240 10 L288 54 L336 10 L384 54",
};

export function WaveformDisplay({ type = "saw" }: { type?: WaveformType }) {
  return (
    <div className="waveform-display" role="img" aria-label={`${type} waveform preview`}>
      <svg viewBox="0 0 384 64" preserveAspectRatio="none">
        <path className="waveform-gridline" d="M0 32 H384" />
        <path className="waveform-path" d={paths[type]} />
      </svg>
    </div>
  );
}

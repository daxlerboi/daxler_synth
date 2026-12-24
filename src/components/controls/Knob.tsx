import { useRef, type CSSProperties, type PointerEvent, type KeyboardEvent } from "react";

export interface KnobProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  size?: number;
  onChange: (value: number) => void;
}

export function Knob({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = "",
  size = 58,
  onChange,
}: KnobProps) {
  const dragOrigin = useRef<{ y: number; value: number } | null>(null);
  const range = max - min;
  const normalized = range > 0 ? Math.min(1, Math.max(0, (value - min) / range)) : 0;
  const angle = -135 + normalized * 270;
  const style = {
    "--knob-angle": `${angle}deg`,
    "--knob-progress": `${normalized * 75}%`,
    width: size,
    height: size,
  } as CSSProperties;

  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOrigin.current = { y: event.clientY, value };
  };
  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!dragOrigin.current) return;
    const sensitivity = range / 180;
    const next = dragOrigin.current.value + (dragOrigin.current.y - event.clientY) * sensitivity;
    onChange(clamp(min + Math.round((next - min) / step) * step));
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const increments: Record<string, number> = {
      ArrowUp: step,
      ArrowRight: step,
      ArrowDown: -step,
      ArrowLeft: -step,
      PageUp: step * 10,
      PageDown: -step * 10,
    };
    if (event.key === "Home") {
      event.preventDefault();
      onChange(min);
    } else if (event.key === "End") {
      event.preventDefault();
      onChange(max);
    } else if (event.key in increments) {
      event.preventDefault();
      onChange(clamp(value + increments[event.key]));
    }
  };

  return (
    <div className="knob-control">
      <span className="control-label">{label}</span>
      <button
        className="knob"
        style={style}
        type="button"
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value}${unit}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => { dragOrigin.current = null; }}
        onPointerCancel={() => { dragOrigin.current = null; }}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => onChange(min)}
      >
        <span className="knob-indicator" />
      </button>
      <output className="control-value">{value}{unit}</output>
    </div>
  );
}

import { useId, useRef, type CSSProperties, type PointerEvent, type KeyboardEvent } from "react";

export interface KnobProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  size?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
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
  disabled = false,
}: KnobProps) {
  const labelId = useId();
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
  const snap = (next: number) => {
    if (step <= 0) return clamp(next);
    const snapped = min + Math.round((clamp(next) - min) / step) * step;
    const precision = Math.max(0, (String(step).split(".")[1] ?? "").length);
    return clamp(Number(snapped.toFixed(Math.min(precision + 2, 10))));
  };
  const stopDrag = () => {
    dragOrigin.current = null;
  };
  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0 || range <= 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOrigin.current = { y: event.clientY, value };
  };
  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    if (!dragOrigin.current || disabled) return;
    const sensitivity = range / 180;
    const next = dragOrigin.current.value + (dragOrigin.current.y - event.clientY) * sensitivity;
    onChange(snap(next));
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
      onChange(snap(value + increments[event.key]));
    }
  };

  return (
    <div className="knob-control">
      <span className="control-label" id={labelId}>{label}</span>
      <button
        className="knob"
        style={style}
        type="button"
        role="slider"
        disabled={disabled}
        aria-labelledby={labelId}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value}${unit}`}
        aria-orientation="vertical"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        onLostPointerCapture={stopDrag}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => onChange(min)}
      >
        <span className="knob-indicator" />
      </button>
      <output className="control-value">{value}{unit}</output>
    </div>
  );
}

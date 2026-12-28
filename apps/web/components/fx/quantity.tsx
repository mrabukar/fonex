import { Icon } from "./icon";

export function Quantity({
  value,
  name = "",
  onChange,
  min = 1,
  max = Infinity,
  tall = false,
}: {
  value: number;
  name?: string;
  onChange: (next: number) => void;
  /** 0 lets the last one be removed. */
  min?: number;
  max?: number;
  tall?: boolean;
}) {
  const removes = min === 0 && value === 1;
  return (
    <div className="qty" style={tall ? { height: 54 } : undefined}>
      <button
        type="button"
        aria-label={removes ? "Remove from cart" : `One fewer ${name}`.trim()}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Icon name={removes ? "trash" : "minus"} size={18} />
      </button>
      <output aria-live="polite">{value}</output>
      <button
        type="button"
        aria-label={`One more ${name}`.trim()}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

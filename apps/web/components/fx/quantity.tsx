import { Icon } from "./icon";

export function Quantity({
  value,
  name = "",
  onChange,
  max = Infinity,
  tall = false,
}: {
  value: number;
  name?: string;
  onChange: (next: number) => void;
  max?: number;
  tall?: boolean;
}) {
  return (
    <div className="qty" style={tall ? { height: 54 } : undefined}>
      <button
        type="button"
        aria-label={`One fewer ${name}`.trim()}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Icon name="minus" size={18} />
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

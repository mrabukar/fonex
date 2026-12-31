import { Icon } from "@/components/fx/icon";

export function SearchBox({
  label,
  value,
  onChange,
  minWidth = 240,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  minWidth?: number;
}) {
  return (
    <label className="srch" style={{ height: 44, minWidth }}>
      <Icon name="search" size={18} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        placeholder={label}
      />
    </label>
  );
}

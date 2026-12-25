export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: { value: T; label: string; count: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="atab" role="group" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          className={t.value === value ? "on" : undefined}
          aria-pressed={t.value === value}
          onClick={() => onChange(t.value)}
        >
          {t.label}
          <i>{t.count}</i>
        </button>
      ))}
    </div>
  );
}

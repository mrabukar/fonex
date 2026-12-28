export function Option({
  id,
  on,
  title,
  note,
  off = false,
  mark,
  onPick,
}: {
  id?: string;
  on: boolean;
  title: string;
  note: string;
  /** It stays readable, so shoppers can see why they can't choose it. */
  off?: boolean;
  /** A logo on the right. */
  mark?: React.ReactNode;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      id={id}
      className={on ? "opt on" : "opt"}
      role="radio"
      aria-checked={on}
      aria-disabled={off || undefined}
      onClick={off ? undefined : onPick}
    >
      <span className="rad" />
      <span style={{ minWidth: 0, flex: 1 }}>
        <b>{title}</b>
        <br />
        <span className="sm mut">{note}</span>
      </span>
      {mark}
    </button>
  );
}

export const arcs = [
  "M30.9 -95.1A100 100 0 0 1 92.1 39.1A97 97 0 0 0 27.8 -85.6Z",
  "M66.9 74.3A100 100 0 0 1 -79.9 60.2A97 97 0 0 0 60.2 66.9Z",
  "M-97.8 20.8A100 100 0 0 1 -12.2 -99.3A97 97 0 0 0 -88 18.7Z",
];

/** The three arcs of the Fonex logo. */
export function Orbit({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      className={className ? `orbit ${className}` : "orbit"}
      viewBox="-104 -104 208 208"
      aria-hidden="true"
      style={style}
    >
      <path d={arcs.join("")} />
    </svg>
  );
}

/** The same arcs, filled one by one as an order moves. */
export function OrbitProgress({ reached, label }: { reached: number; label: string }) {
  return (
    <svg
      viewBox="-104 -104 208 208"
      role="img"
      aria-label={label}
      style={{ position: "absolute", width: "80%", overflow: "visible" }}
    >
      {arcs.map((d, i) => (
        <path key={d} d={d} fill={reached > i ? "#F5A623" : "#3A3E86"} />
      ))}
    </svg>
  );
}

/** Small stage mark used in the admin. */
export function StageMark({
  stage,
  large = false,
}: {
  stage: "s0" | "s1" | "s2" | "s3" | "sx";
  large?: boolean;
}) {
  return (
    <svg
      className={`a3 ${stage}${large ? " big" : ""}`}
      width={large ? undefined : 26}
      height={large ? undefined : 26}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={large ? 2.2 : 3.4}
      aria-hidden="true"
    >
      <path d="M13.56 3.14A9 9 0 0 1 20.80 13.87" />
      <path d="M18.89 17.79A9 9 0 0 1 5.98 18.69" />
      <path d="M3.54 15.08A9 9 0 0 1 9.22 3.44" />
    </svg>
  );
}

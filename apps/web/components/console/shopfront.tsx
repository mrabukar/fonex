const paints = ["#e4502f", "#0f7a56", "#1f7fb8", "#d9890a"];

/**
 * A small painted shop. Its place on the street picks the colour, so it stays the same.
 * Without known hours it keeps its colour, but the shutter is down.
 */
export function Shopfront({
  place,
  state,
}: {
  place: number;
  state: "open" | "closed" | "unknown";
}) {
  const paint = paints[place % paints.length];
  const closed = state === "closed";
  return (
    <svg viewBox="0 0 160 104" aria-hidden="true">
      <rect x="4" y="10" width="152" height="94" fill={closed ? "#eceff5" : "#ffe0a3"} />
      {state === "open" ? (
        <>
          <rect x="10" y="30" width="84" height="56" rx="3" fill="#fff6df" />
          <rect x="18" y="56" width="14" height="24" rx="3" fill={paint} />
          <rect x="38" y="62" width="12" height="18" rx="3" fill="#12144f" />
          <rect x="56" y="52" width="15" height="28" rx="3" fill="#f5a623" />
          <rect x="77" y="66" width="11" height="14" rx="3" fill="#a9dcea" />
          <rect x="10" y="80" width="84" height="6" fill={paint} />
          <rect x="104" y="36" width="46" height="68" rx="3" fill={paint} />
          <rect x="110" y="42" width="34" height="34" rx="2" fill="#fff6df" />
        </>
      ) : (
        <>
          <rect x="10" y="28" width="140" height="76" fill="#d5dae6" />
          {[38, 47, 56, 65, 74, 83, 92].map((y) => (
            <path key={y} d={`M10 ${y}H150`} stroke="#b4bccd" strokeWidth="2" />
          ))}
        </>
      )}
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          d={`M${i * 20} 0h20v24a10 10 0 0 1-20 0z`}
          fill={i % 2 ? (closed ? "#e3e7f0" : "#ffeecb") : closed ? "#aab2c5" : paint}
        />
      ))}
    </svg>
  );
}

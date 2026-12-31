/**
 * A cut-out product photo. The files in /public/shop are already small WebP images
 * and are sized by their tile in CSS, so they don't go through the image optimizer.
 */
export function Pic({
  src,
  alt = "",
  eager = false,
  className,
  style,
}: {
  src: string;
  alt?: string;
  eager?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={className}
      style={style}
    />
  );
}

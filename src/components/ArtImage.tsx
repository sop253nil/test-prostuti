import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import type { LucideIcon } from "lucide-react";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height"> & {
  src: string;
  size: number;
  /** Shown in the same spot when the artwork cannot be loaded, so no broken-image box ever appears. */
  fallback: LucideIcon;
};

/** Owner-supplied artwork with a graceful icon fallback. */
export function ArtImage({ src, size, fallback: Icon, className, onError, ...rest }: Props) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    setFailed(false);
    // An error that fired before React attached its handler still counts.
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && img.getAttribute("src")) setFailed(true);
  }, [src]);
  if (failed) {
    return (
      <span className={`${className ?? ""} art-fallback`} style={{ width: size, height: size }} aria-hidden="true">
        <Icon strokeWidth={2.2} />
      </span>
    );
  }
  return (
    <img
      ref={ref}
      src={src}
      width={size}
      height={size}
      className={className}
      alt=""
      draggable={false}
      {...rest}
      onError={(event) => {
        setFailed(true);
        onError?.(event);
      }}
    />
  );
}

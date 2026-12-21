/** The owner's site icon, served from `public/brand`; CSS shows the copy that matches the light/dark theme. */
export const BRAND = {
  markLight: "/brand/mark-light.png",
  markDark: "/brand/mark-dark.png",
  wordmarkLight: "/brand/wordmark-light.png",
  wordmarkDark: "/brand/wordmark-dark.png",
  faviconLight: "/brand/favicon-light.png",
  faviconDark: "/brand/favicon-dark.png",
} as const;

export function BrandMark() {
  return (
    <>
      <img className="brand-mark brand-light" src={BRAND.markLight} alt="" width={256} height={235} decoding="async" draggable={false} />
      <img className="brand-mark brand-dark" src={BRAND.markDark} alt="" width={256} height={244} decoding="async" draggable={false} />
    </>
  );
}

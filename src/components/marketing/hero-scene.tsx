/**
 * Rolling hills behind the home hero. Still, because moving shapes this large slow down scrolling.
 * Decorative only, drawn with theme tokens,
 * so there is no video to download and no third-party request. The last curve uses the page
 * background, which blends the hero into the section below. The hills stop just above it so that no
 * dark edge shows at the bottom of the drawing.
 */
export function HeroScene() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <svg
        viewBox="0 0 1440 420"
        preserveAspectRatio="none"
        focusable="false"
        className="absolute inset-x-0 bottom-0 h-56 w-full sm:h-96"
      >
        <path
          d="M0 150 C220 40 420 60 640 140 S1080 230 1440 70 V410 H0 Z"
          className="fill-surface-muted"
        />
        <path
          d="M0 250 C260 150 470 200 700 250 S1180 290 1440 170 V410 H0 Z"
          className="fill-border"
        />
        <path d="M0 330 C240 270 480 300 760 345 S1220 360 1440 285 V410 H0 Z" className="fill-brand-navy" />
        <path d="M0 385 C300 340 620 420 900 395 S1280 365 1440 390 V420 H0 Z" className="fill-background" />
      </svg>
    </div>
  );
}

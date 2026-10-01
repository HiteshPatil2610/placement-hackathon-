/**
 * The landing page's fixed backdrop — Light Blue Atmosphere (Concept A): a
 * static blue light from the upper right with two soft arcs, and a faint gold
 * wash at the lower left, on the pale canvas set by `.lp`. Colour within the
 * chapters still comes from their own bands, aurora washes and numerals
 * (`chapter-art.tsx`).
 */
export default function LandingBackground() {
  return (
    <div className="lp-bg" aria-hidden>
      <div className="lp-bg-atmos" />
      <div className="lp-bg-arcs" />
    </div>
  );
}

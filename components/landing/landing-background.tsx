/**
 * The landing page's fixed backdrop: the Oxford six-column grid and a faint
 * paper grain. Colour comes from the chapters themselves — their tinted
 * bands, the aurora washes and the chapter numerals (`chapter-art.tsx`).
 */
export default function LandingBackground() {
  return (
    <div className="lp-bg" aria-hidden>
      <div className="lp-bg-grid" />
      <div className="lp-bg-grain" />
    </div>
  );
}

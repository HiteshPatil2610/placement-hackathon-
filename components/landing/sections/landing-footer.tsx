import Link from 'next/link';

interface LandingFooterProps {
  onJump: (id: string) => void;
  onContact: () => void;
}

/**
 * Section 17 — quieter than before. The giant wordmark rises as you arrive,
 * the last beat of the convergence above it.
 */
export default function LandingFooter({ onJump, onContact }: LandingFooterProps) {
  const jump = (id: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    onJump(id);
  };

  return (
    <footer className="lp-footer">
      <div className="lp-footer-grid">
        <div>
          <div className="brand-mark lp-footer-brand">
            <span className="brand-dot" />
            <span>CampusHire</span>
          </div>
          <p>The connected campus placement platform.</p>
        </div>

        <div>
          <h3>Platform</h3>
          <a href="#students" onClick={jump('students')}>Students</a>
          <a href="#placement-cell" onClick={jump('placement-cell')}>Placement cell</a>
          <a href="#product" onClick={jump('product')}>Product</a>
          <a href="#how-it-works" onClick={jump('how-it-works')}>How it works</a>
        </div>

        <div>
          <h3>Access</h3>
          <Link href="/sign-in">Sign in</Link>
          <Link href="/sign-up">Create student account</Link>
        </div>

        <div>
          <h3>Resources</h3>
          <button type="button" onClick={onContact}>
            Contact placement cell
          </button>
          <Link href="/privacy">Privacy policy</Link>
          <Link href="/terms">Terms of use</Link>
        </div>
      </div>

      <div className="lp-footer-base">© 2026 CampusHire. Built for campus placement cells.</div>

      <div className="lp-wordmark" data-parallax="-0.12" aria-hidden>
        CampusHire
      </div>
    </footer>
  );
}

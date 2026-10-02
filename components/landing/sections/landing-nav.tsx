'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Menu, PlayCircle, X } from 'lucide-react';
import { CHAPTERS } from '../landing-content';

interface LandingNavProps {
  isAuthenticated: boolean;
  dashboardHref: string;
  onWatchIntro: () => void;
  onJump: (id: string) => void;
}

/**
 * Spacious at the top, compact and sticky once the page scrolls (driven by
 * `.is-scrolled` on the root). The brand mark is the intro's landing spot.
 */
export default function LandingNav({
  isAuthenticated,
  dashboardHref,
  onWatchIntro,
  onJump,
}: LandingNavProps) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // A section link moves focus to that section's heading, not back here.
  const keepFocus = useRef(false);
  const releaseBackground = useRef<() => void>(() => {});

  // The compact menu behaves like a small dialog: focus moves in and is kept
  // in, Escape or a click outside closes it, and focus returns to the button.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    const toggle = toggleRef.current;
    const items = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>('a, button') ?? []);
    items()[0]?.focus();
    // The page behind stays where it is while the menu is open.
    document.documentElement.classList.add('landing-locked');
    const background = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.lp-main, .lp-footer, .lp-rail, .lp-skip-link, .lp-nav-brand, .lp-nav-links, .lp-nav-actions > :not(.lp-menu-toggle)'
      )
    ).map((element) => ({ element, inert: element.inert }));
    background.forEach(({ element }) => { element.inert = true; });
    releaseBackground.current = () => {
      background.forEach(({ element, inert }) => { element.inert = inert; });
      document.documentElement.classList.remove('landing-locked');
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const list = [toggle, ...items()].filter(Boolean) as HTMLElement[];
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panel?.contains(target) && !toggle?.contains(target)) setOpen(false);
    };
    // Wide screens show the links inline; the panel has no business there.
    const wide = window.matchMedia('(min-width: 981px)');
    const onWide = () => {
      if (wide.matches) setOpen(false);
    };

    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      wide.removeEventListener('change', onWide);
      releaseBackground.current();
      releaseBackground.current = () => {};
      if (!keepFocus.current) {
        const target = toggle?.getClientRects().length
          ? toggle
          : document.querySelector<HTMLElement>('.lp-nav-brand');
        target?.focus({ preventScroll: true });
      }
      keepFocus.current = false;
    };
  }, [open]);

  const go = (id: string) => {
    keepFocus.current = true;
    setOpen(false);
    releaseBackground.current();
    onJump(id);
  };

  return (
    <>
      <header className="lp-nav">
        <Link href="/" className="brand-mark lp-nav-brand" data-nav-brand>
          <span className="brand-dot" />
          <span>CampusHire</span>
        </Link>

        <nav className="lp-nav-links" aria-label="Landing page sections">
          {CHAPTERS.slice(0, 4).map((chapter) => (
            <a
              key={chapter.id}
              href={`#${chapter.id}`}
              data-chapter-link={chapter.id}
              onClick={(event) => {
                event.preventDefault();
                onJump(chapter.id);
              }}
            >
              {chapter.label}
            </a>
          ))}
        </nav>

        <div className="lp-nav-actions">
          <button type="button" className="btn btn-ghost btn-sm lp-watch" onClick={onWatchIntro}>
            <PlayCircle size={15} aria-hidden />
            <span>Watch intro</span>
          </button>
          {isAuthenticated ? (
            <Link href={dashboardHref} className="btn btn-primary btn-sm glow-border glow-border--comet glow-border--spin">
              Go to dashboard
            </Link>
          ) : (
            <Link href="/sign-in" className="btn btn-primary btn-sm glow-border glow-border--comet glow-border--spin">
              Login
            </Link>
          )}
          <button
            ref={toggleRef}
            type="button"
            className="lp-menu-toggle"
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-controls="lp-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
        </div>

        <div
          ref={panelRef}
          id="lp-menu"
          className="lp-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          hidden={!open}
        >
          <nav aria-label="Landing page sections">
            {CHAPTERS.slice(0, 4).map((chapter) => (
              <a
                key={chapter.id}
                href={`#${chapter.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  go(chapter.id);
                }}
              >
                {chapter.label}
              </a>
            ))}
          </nav>
          <div className="lp-menu-actions">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                keepFocus.current = true;
                setOpen(false);
                releaseBackground.current();
                onWatchIntro();
              }}
            >
              <PlayCircle size={16} aria-hidden /> Watch introduction
            </button>
            {isAuthenticated ? (
              <Link href={dashboardHref} className="btn btn-primary">
                Go to dashboard
              </Link>
            ) : (
              <>
                <Link href="/sign-in" className="btn btn-primary">
                  Login
                </Link>
                <Link href="/sign-up" className="btn btn-outline">
                  Create student account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Chapter rail: where you are in the tour. Large screens only. */}
      <nav className="lp-rail" aria-label="Page progress">
        {CHAPTERS.map((chapter, index) => (
          <a
            key={chapter.id}
            href={`#${chapter.id}`}
            data-chapter-link={chapter.id}
            onClick={(event) => {
              event.preventDefault();
              onJump(chapter.id);
            }}
          >
            <span className="lp-rail-dot" aria-hidden />
            <span className="lp-rail-label">
              {String(index + 1).padStart(2, '0')} · {chapter.label}
            </span>
          </a>
        ))}
      </nav>
    </>
  );
}

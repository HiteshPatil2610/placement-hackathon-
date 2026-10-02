'use client';

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import Sidebar from './sidebar';
import MobileNav from './mobile-nav';
import { createLayoutGlide } from './layout-glide';
import type { ShellRole } from './nav-config';
import {
  INITIAL_SHELL_NAV_STATE,
  PHONE_QUERY,
  readCollapsedPreference,
  shellNavReducer,
  writeCollapsedPreference,
} from './shell-state';
import { getUnreadCountAction } from '@/features/notifications/actions/get-unread-count-action';

export interface AppShellProps {
  role: ShellRole;
  children: React.ReactNode;
}

/** Layout effect in the browser (before paint); a plain effect on the server. */
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Chassis & floating screen: a black frame that holds the navigation and
 * bezels the page. The page scrolls inside the rounded canvas (`.app-canvas`).
 *
 * By width (ui-context.md §1.4b):
 * - ≥ 768px: the sidebar — the 56px dock by default, expanded in place to
 *   260px when the user chooses, and remembered (`shell-state.ts`). Tablets
 *   behave exactly like desktops; the page reflows into the narrower canvas.
 * - < 768px: no side rail — a compact top bar whose menu opens the
 *   navigation as a full-width panel from the top (`mobile-nav.tsx`). The
 *   sidebar choice is untouched and applies again on a wider screen.
 */
export default function AppShell({ role, children }: AppShellProps) {
  const [nav, dispatch] = useReducer(shellNavReducer, INITIAL_SHELL_NAV_STATE);
  const [unreadCount, setUnreadCount] = useState(0);
  // Springs and cross-fades switch on only after the stored preference is
  // applied, so a reload sets the saved width instead of animating to it.
  const [animate, setAnimate] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const collapsedRef = useRef(nav.collapsed);
  collapsedRef.current = nav.collapsed;

  // Blocks that move because of something the user did glide into place
  // (sidebar width, filters, expanding sections, window resize).
  useEffect(() => {
    if (!contentRef.current) return;
    return createLayoutGlide(contentRef.current);
  }, []);

  // Read after hydration (never on the server) but before the browser paints
  // the hydrated tree, so a saved expanded choice is set, not sprung.
  useIsoLayoutEffect(() => {
    const query = window.matchMedia(PHONE_QUERY);
    dispatch({ type: 'resolve', collapsed: readCollapsedPreference(safeLocalStorage()), isPhone: query.matches });
    const sync = () => dispatch({ type: 'viewport', isPhone: query.matches });
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Runs after the stored preference has committed; only the next frame
  // enables motion.
  useEffect(() => {
    if (!nav.preferenceResolved) return;
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, [nav.preferenceResolved]);

  // One unread count for every navigation surface.
  useEffect(() => {
    getUnreadCountAction()
      .then((result) => {
        if (result.success) setUnreadCount(result.count);
      })
      .catch(() => {
        // Silently ignore if unauthenticated
      });
  }, []);

  // Only an explicit expand/collapse is saved — never a resize or the phone panel.
  const toggleSidebar = useCallback(() => {
    writeCollapsedPreference(safeLocalStorage(), !collapsedRef.current);
    dispatch({ type: 'toggleSidebar' });
  }, []);

  const setPhoneNavOpen = useCallback((open: boolean) => dispatch({ type: 'phoneNav', open }), []);

  return (
    <div className="app-frame relative flex select-none flex-col overflow-hidden bg-black font-sans md:flex-row">
      <MobileNav role={role} unreadCount={unreadCount} open={nav.phoneNavOpen} onOpenChange={setPhoneNavOpen} />
      {/* Phones never show the side rail; `hidden` also takes it out of the
          tab order and the accessibility tree. */}
      <div className="hidden h-full shrink-0 md:flex">
        <Sidebar
          role={role}
          collapsed={nav.collapsed}
          animate={animate}
          unreadCount={unreadCount}
          onToggle={toggleSidebar}
        />
      </div>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-black px-1.5 pb-1.5 md:py-2 md:pl-0 md:pr-2 lg:py-2.5 lg:pr-2.5">
        <div className="app-canvas relative h-full w-full flex-1 overflow-hidden rounded-[14px] shadow-[inset_0_0_0_1px_rgba(195,154,103,0.18)] md:rounded-[18px]">
          <div ref={contentRef} className="app-content page-enter h-full select-text overflow-y-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

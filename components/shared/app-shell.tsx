'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Sidebar from './sidebar';
import MobileNav from './mobile-nav';
import { createLayoutGlide } from './layout-glide';
import type { ShellRole } from './nav-config';
import { getUnreadCountAction } from '@/features/notifications/actions/get-unread-count-action';

export interface AppShellProps {
  role: ShellRole;
  children: React.ReactNode;
}

const COLLAPSED_KEY = 'campushire.sidebar.collapsed';

/** Below this width the sidebar cannot expand in place (tablets, phones). */
const COMPACT_QUERY = '(max-width: 1023px)';

/**
 * Chassis & floating screen: a black frame that holds the navigation and
 * bezels the page. The page scrolls inside the rounded canvas (`.app-canvas`).
 *
 * By width (ui-context.md §1.4b):
 * - ≥ 1024px: the sidebar, expanded or docked by the user's saved choice
 *   (with none saved: docked below 1280px, expanded from 1280px).
 * - 768–1023px: always the 56px dock; the full navigation opens as a drawer
 *   over the page instead of squeezing it. The saved choice is untouched and
 *   applies again on a wider screen.
 * - < 768px: no side rail — a compact top bar and the same drawer.
 */
export default function AppShell({ role, children }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [compact, setCompact] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  // Springs and cross-fades switch on only after the stored preference is
  // applied, so a reload sets the saved width instead of animating to it.
  const [animate, setAnimate] = useState(false);
  const [resolved, setResolved] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  // Blocks that move because of something the user did glide into place
  // (sidebar width, filters, expanding sections, window resize).
  useEffect(() => {
    if (!contentRef.current) return;
    return createLayoutGlide(contentRef.current);
  }, []);

  // Read after mount so server and first client render agree.
  useEffect(() => {
    // No saved choice yet: dock by default below 1280px, where an expanded
    // 260px rail would take too much of the page (responsive spec §3).
    const defaultCollapsed = window.innerWidth < 1280;
    try {
      const stored = localStorage.getItem(COLLAPSED_KEY);
      setCollapsed(stored === null ? defaultCollapsed : stored === '1');
    } catch {
      // Storage blocked — fall back to the width default.
      setCollapsed(defaultCollapsed);
    }
    const query = window.matchMedia(COMPACT_QUERY);
    const sync = () => {
      setCompact(query.matches);
      // A drawer opened on a narrow screen has no place on a wide one.
      if (!query.matches) setDrawerOpen(false);
    };
    sync();
    query.addEventListener('change', sync);
    setResolved(true);
    return () => query.removeEventListener('change', sync);
  }, []);

  // Runs after the stored preference has committed (and been set, not
  // sprung); only the next frame enables motion.
  useEffect(() => {
    if (!resolved) return;
    const frame = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(frame);
  }, [resolved]);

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

  const toggleSidebar = useCallback(() => {
    if (compact) {
      // No room to expand in place: the full navigation opens over the page.
      setDrawerOpen(true);
      return;
    }
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // Non-critical convenience.
      }
      return next;
    });
  }, [compact]);

  return (
    <div className="app-frame relative flex select-none flex-col overflow-hidden bg-black font-sans md:flex-row">
      <MobileNav role={role} unreadCount={unreadCount} open={drawerOpen} onOpenChange={setDrawerOpen} />
      {/* Phones never show the side rail; `hidden` also takes it out of the
          tab order and the accessibility tree. */}
      <div className="hidden h-full shrink-0 md:flex">
        <Sidebar
          role={role}
          collapsed={compact || collapsed}
          canExpand={!compact}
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

'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useAppSessionActions, useAppUser } from '@/components/auth/app-session';
import {
  Settings,
  LogOut,
  Search,
  PanelLeftClose,
} from 'lucide-react';
import { DOCK, SIDEBAR_SPRING } from './dock-geometry';
import { createSpringDriver, type SpringDriver } from './spring-driver';
import { useDockAperture, type DockItem } from './dock-aperture';
import { startSidebarMorph, type SidebarMorph } from './sidebar-morph';
import {
  ROLE_LABELS,
  SETTINGS_HREF,
  isNavActive,
  navGroupsFor,
  searchNav,
  type NavGroup,
  type ShellRole,
} from './nav-config';

/**
 * Instant click feedback for a nav link.
 *
 * Even with the route shell prefetched there is a gap between the click and
 * the skeleton painting, and during it the *old* page is still on screen — so
 * a click can read as "nothing happened". `useLinkStatus` reports the pending
 * transition from inside the Link with no network involved, so this paints on
 * the very first frame after the click. It must be rendered as a descendant of
 * the `<Link>` whose status it reports.
 */
export function NavPendingSpinner() {
  const { pending } = useLinkStatus();

  if (!pending) return null;

  return <span className="nav-spinner" role="status" aria-label="Loading" />;
}

/** Endpoint ids in the aperture's label registry (nav items use their href). */
const OPEN_ID = 'endpoint:open';
const ACCOUNT_ID = 'endpoint:account';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Layout effect in the browser (before paint); a plain effect on the server. */
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** React 18 has no `inert` prop, so set the DOM property directly. */
function useInert(ref: React.RefObject<HTMLElement | null>, inert: boolean) {
  useIsoLayoutEffect(() => {
    if (ref.current) ref.current.inert = inert;
  }, [ref, inert]);
}

export interface SidebarProps {
  role: ShellRole;
  collapsed: boolean;
  onToggle: () => void;
  /** Unread notifications, fetched once by the shell for every nav surface. */
  unreadCount: number;
  /** False until the stored preference is applied: the first width is set, not sprung. */
  animate?: boolean;
}

export default function Sidebar({
  role,
  collapsed,
  onToggle,
  unreadCount,
  animate = true,
}: SidebarProps) {
  const pathname = usePathname();
  const { signOut } = useAppSessionActions();
  const { user } = useAppUser();
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  /** The search row stays mounted so it can slide open and shut. */
  const searchRowRef = useRef<HTMLDivElement>(null);
  const expandedNavRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const collapsedLayerRef = useRef<HTMLDivElement>(null);
  const expandedLayerRef = useRef<HTMLDivElement>(null);
  const dockScrollerRef = useRef<HTMLElement>(null);
  const openButtonRef = useRef<HTMLButtonElement | null>(null);
  const collapseButtonRef = useRef<HTMLButtonElement>(null);
  const collapsedAccountRef = useRef<HTMLButtonElement | null>(null);
  const expandedAccountRef = useRef<HTMLButtonElement>(null);
  const widthSpring = useRef<SpringDriver | null>(null);
  const morph = useRef<SidebarMorph | null>(null);
  // The first render's width, kept constant so React never rewrites the
  // width the spring owns.
  const initialWidth = useRef<number>(collapsed ? DOCK.collapsedWidth : DOCK.expandedWidth);
  // Where focus should land once the destination layer is interactive.
  const pendingFocus = useRef<'toggle' | 'account' | null>(null);

  const groups = navGroupsFor(role);
  const allItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const settingsHref = SETTINGS_HREF[role];

  const railIsDock = useCallback(
    () => (asideRef.current?.getBoundingClientRect().width ?? Infinity) <= DOCK.collapsedWidth + 1,
    []
  );

  const dockItems = useMemo<DockItem[]>(
    () => [
      { id: OPEN_ID, label: 'Open sidebar' },
      ...allItems.map((item) => ({ id: item.href, label: item.label })),
      { id: ACCOUNT_ID, label: 'Account options' },
    ],
    [allItems]
  );
  const { triggerProps, aperture, reset: resetAperture } = useDockAperture({
    items: dockItems,
    enabled: collapsed && !menuOpen,
    scrollerRef: dockScrollerRef,
    // Not while the rail is still collapsing: the capsule's fixed left edge
    // assumes the 56px dock.
    canShow: railIsDock,
  });

  const displayName = user?.fullName || user?.firstName || 'User';
  const initials =
    displayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';

  // Width: one spring owns it. It is set (not sprung) until the stored
  // preference has been applied, so a reload never animates from the default.
  useEffect(() => {
    widthSpring.current = createSpringDriver(
      SIDEBAR_SPRING,
      initialWidth.current,
      (width) => {
        if (asideRef.current) asideRef.current.style.width = `${width}px`;
        // The shared icons ride the same spring (sidebar-morph.ts).
        if (morph.current?.frame(width)) morph.current = null;
      },
      prefersReducedMotion
    );
    return () => {
      widthSpring.current?.stop();
      morph.current?.end();
    };
  }, []);

  useIsoLayoutEffect(() => {
    const width = collapsed ? DOCK.collapsedWidth : DOCK.expandedWidth;
    const spring = widthSpring.current;
    if (!spring) {
      if (asideRef.current) asideRef.current.style.width = `${width}px`;
      return;
    }
    morph.current?.end();
    morph.current = null;
    if (!animate) {
      spring.jump(width);
      return;
    }
    const source = (collapsed ? expandedLayerRef : collapsedLayerRef).current;
    const dest = (collapsed ? collapsedLayerRef : expandedLayerRef).current;
    const visible = (asideRef.current?.getClientRects().length ?? 0) > 0;
    if (source && dest && visible && !prefersReducedMotion() && spring.get() !== width) {
      morph.current = startSidebarMorph(source, dest, !collapsed);
      morph.current.frame(spring.get());
    }
    spring.set(width);
  }, [collapsed, animate]);

  // A mode change the user did not start from a toggle (the saved choice
  // being applied after mount) would strand focus in the layer about to go
  // inert. Runs before that layer is made inert, and queues the usual hand-over.
  useIsoLayoutEffect(() => {
    const leaving = (collapsed ? expandedLayerRef : collapsedLayerRef).current;
    if (!pendingFocus.current && leaving?.contains(document.activeElement)) pendingFocus.current = 'toggle';
  }, [collapsed]);

  // Only the destination layer is interactive or announced.
  useInert(collapsedLayerRef, !collapsed);
  useInert(expandedLayerRef, collapsed);

  // Hand focus to the destination toggle / account trigger once it is live.
  useEffect(() => {
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target === 'toggle') (collapsed ? openButtonRef : collapseButtonRef).current?.focus({ preventScroll: true });
    if (target === 'account') (collapsed ? collapsedAccountRef : expandedAccountRef).current?.focus({ preventScroll: true });
  }, [collapsed]);

  // A route change clears any stale label and any finished nav search.
  useEffect(() => {
    resetAperture();
    setSearching(false);
    setQuery('');
  }, [pathname, resetAperture]);

  const isActive = (href: string) => isNavActive(pathname, href);

  useEffect(() => {
    // Closed, the row is out of the tab order and the accessibility tree
    // (React 18 has no `inert` prop, so set the DOM property directly).
    if (searchRowRef.current) searchRowRef.current.inert = !searching;
    if (searching) searchRef.current?.focus({ preventScroll: true });
  }, [searching]);

  // Close the account menu on outside click / Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  function closeSearch() {
    setSearching(false);
    setQuery('');
  }

  /** Collapse/expand: close transient overlays and carry keyboard focus over. */
  const toggle = useCallback(() => {
    const active = document.activeElement;
    if (menuOpen && menuRef.current?.contains(active)) pendingFocus.current = 'account';
    else if (active === openButtonRef.current || active === collapseButtonRef.current) pendingFocus.current = 'toggle';
    setMenuOpen(false);
    resetAperture();
    onToggle();
  }, [menuOpen, onToggle, resetAperture]);

  function handleSignOut() {
    signOut({ redirectUrl: '/sign-in' });
  }

  const trimmed = query.trim().toLowerCase();
  const visibleGroups: NavGroup[] = trimmed ? [{ items: searchNav(groups, trimmed) }] : groups;
  const accountMenu = menuOpen && (
    <div
      role="menu"
      className={`z-50 w-52 rounded-xl border border-neutral-800 bg-neutral-950 p-1 shadow-xl ${
        // Collapsed: fixed beside the rail (the rail clips its own overflow),
        // bottom-aligned with the account trigger's box.
        collapsed ? 'fixed bottom-[19px] left-[66px]' : 'absolute bottom-full left-2 right-2 mb-2 w-auto'
      }`}
    >
      <div className="px-3 py-2">
        <p className="truncate text-sm font-medium text-white">{displayName}</p>
        <p className="truncate text-xs text-neutral-400">{ROLE_LABELS[role]}</p>
      </div>
      <Link
        role="menuitem"
        href={settingsHref}
        onClick={() => setMenuOpen(false)}
        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-neutral-200 hover:bg-[#141414] hover:text-white"
      >
        <Settings size={16} />
        Settings
      </Link>
      <button
        role="menuitem"
        type="button"
        onClick={handleSignOut}
        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-neutral-200 hover:bg-[#141414] hover:text-white"
      >
        <LogOut size={16} />
        Log out
      </button>
    </div>
  );

  const avatar = user?.imageUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={user.imageUrl} alt="" data-morph="account" data-morph-size={32} className="h-8 w-8 rounded-full object-cover" />
  ) : (
    <span
      data-morph="account"
      data-morph-size={32}
      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-white"
    >
      {initials}
    </span>
  );

  // One 36px soft-square target for every dock trigger (ui-context.md §1.4a).
  const dockTrigger =
    'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-neutral-400';

  const openProps = triggerProps(OPEN_ID);
  const accountProps = triggerProps(ACCOUNT_ID);

  return (
    <aside
      ref={asideRef}
      style={{ width: initialWidth.current }}
      className={`relative h-full shrink-0 overflow-hidden bg-black text-white ${animate ? '' : 'dock-static'}`}
    >
      {/* Collapsed dock: pinned top trigger, scrolling middle, pinned account. */}
      <div
        ref={collapsedLayerRef}
        className="dock-layer flex flex-col"
        style={{ width: DOCK.collapsedWidth }}
        data-active={collapsed}
        aria-hidden={!collapsed}
      >
        {/* Top endpoint: 19px clearance + 36px trigger, centre at 37px. */}
        <div className="flex h-[55px] shrink-0 items-end justify-center">
          <button
            type="button"
            {...openProps}
            ref={(el) => {
              openProps.ref(el);
              openButtonRef.current = el;
            }}
            onClick={toggle}
            aria-label="Open sidebar"
            aria-expanded={false}
            data-sidebar-toggle
            className={`${dockTrigger} hover:bg-[#141414]`}
          >
            <span data-morph="brand" data-morph-size={18} className="h-[18px] w-[18px] rounded-full bg-[var(--gold)] shadow-[0_0_10px_rgba(195,154,103,0.55)]" />
          </button>
        </div>

        <nav
          ref={dockScrollerRef}
          aria-label="Primary"
          // Scrolls on short screens without a scrollbar eating the rail's
          // width, so the icons stay on the endpoints' centre line.
          className="flex min-h-0 w-full flex-1 flex-col items-center space-y-0.5 overflow-y-auto pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {groups.map((group, groupIndex) => (
            <div
              key={group.title ?? `group-${groupIndex}`}
              className={`flex w-full flex-col items-center space-y-0.5 ${
                groupIndex > 0 ? 'mt-1.5 border-t border-neutral-900 pt-1.5' : ''
              }`}
            >
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    {...triggerProps(item.href)}
                    data-morph={item.href}
                    data-morph-size={20}
                    className={`${dockTrigger} ${
                      active
                        ? 'bg-[var(--accent)] text-white shadow-[inset_0_0_0_1px_rgba(84,140,214,0.4)]'
                        : 'text-neutral-300 hover:bg-[#141414] hover:text-white'
                    }`}
                  >
                    <Icon size={20} />
                    {item.badge && unreadCount > 0 && (
                      <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--gold)]" />
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom endpoint: 74px footer, account centre at H − 37px in both modes. */}
        <div ref={collapsed ? menuRef : undefined} className="flex h-[74px] shrink-0 items-center justify-center">
          <button
            type="button"
            {...accountProps}
            ref={(el) => {
              accountProps.ref(el);
              collapsedAccountRef.current = el;
            }}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Account options"
            aria-haspopup="menu"
            aria-expanded={collapsed && menuOpen}
            className={`${dockTrigger} hover:bg-[#141414]`}
          >
            {avatar}
          </button>
          {collapsed && accountMenu}
        </div>
      </div>

      {/* Expanded sidebar. */}
      <div
        ref={expandedLayerRef}
        className="dock-layer flex flex-col"
        style={{ width: DOCK.expandedWidth }}
        data-active={!collapsed}
        aria-hidden={collapsed}
      >
        <div className="flex h-[55px] shrink-0 items-end justify-between px-4">
          <div className="flex h-9 items-center">
            <Link href="/" className="flex items-center gap-2 text-base font-semibold">
              <span
                data-morph="brand"
                data-morph-size={18}
                className="h-[18px] w-[18px] rounded-full bg-[var(--gold)] shadow-[0_0_10px_rgba(195,154,103,0.55)]"
              />
              <span data-morph-fade>CampusHire</span>
            </Link>
          </div>
          <div data-morph-fade className="flex h-9 items-center gap-0.5">
            <button
              type="button"
              onClick={() => (searching ? closeSearch() : setSearching(true))}
              aria-label="Search navigation"
              aria-pressed={searching}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-200 hover:bg-[#141414] hover:text-white ${
                searching ? 'bg-[#141414] text-white' : 'text-neutral-400'
              }`}
            >
              <Search size={16} />
            </button>
            <button
              ref={collapseButtonRef}
              type="button"
              onClick={toggle}
              aria-label="Collapse sidebar"
              aria-expanded
              data-sidebar-toggle
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-[#141414] hover:text-white"
            >
              <PanelLeftClose size={16} />
            </button>
          </div>
        </div>

        <div
          ref={searchRowRef}
          data-morph-fade
          className={`nav-search-reveal ${searching ? 'is-open' : ''}`}
          aria-hidden={!searching}
        >
          <div className="nav-search-reveal-inner">
          <div className="px-3 pb-3 pt-1">
            <input
              ref={searchRef}
              tabIndex={searching ? 0 : -1}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') closeSearch();
                if (e.key === 'Enter' && trimmed) {
                  // Follow the first result as a real link click, so the
                  // unsaved-changes guard sees it exactly like a pointer click.
                  // A current-page result closes the search here; otherwise
                  // the route change does, and a cancelled one keeps it.
                  const first = expandedNavRef.current?.querySelector<HTMLAnchorElement>('a[href]');
                  if (!first) return;
                  e.preventDefault();
                  const current = first.getAttribute('aria-current') === 'page';
                  first.click();
                  if (current) closeSearch();
                }
              }}
              placeholder="Search pages…"
              aria-label="Search pages"
              className="nav-search select-text"
            />
          </div>
          </div>
        </div>

        <nav ref={expandedNavRef} aria-label="Primary" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2 pt-1">
          {visibleGroups.map((group, groupIndex) => (
            <div key={group.title ?? `group-${groupIndex}`} className="space-y-0.5">
              {group.title && !trimmed && (
                <div data-morph-fade className="px-3 pb-1 pt-3 text-[11px] italic text-[var(--gold)]">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center justify-between rounded-full px-3 py-2 text-sm transition-colors duration-200 ${
                      active
                        ? 'bg-[var(--accent)] font-medium text-white shadow-[inset_0_0_0_1px_rgba(84,140,214,0.4)]'
                        : 'text-neutral-300 hover:bg-[#141414] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={16} data-morph={item.href} data-morph-size={16} />
                      <span data-morph-fade>{item.label}</span>
                    </span>
                    <span data-morph-fade className="flex items-center gap-2">
                      {item.badge && unreadCount > 0 && <span className="badge badge-gold">{unreadCount}</span>}
                      <NavPendingSpinner />
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
          {trimmed && visibleGroups[0].items.length === 0 && (
            <p className="px-3 py-2 text-xs text-neutral-500">No matching pages.</p>
          )}
        </nav>

        {/* Same 74px footer box: the avatar's centre sits at H − 37px. The top
            hairline is an inset shadow, so it adds no height to shift it. */}
        <div
          ref={collapsed ? undefined : menuRef}
          className="relative flex h-[74px] shrink-0 items-center px-3 shadow-[inset_0_1px_0_#171717]"
        >
          {!collapsed && accountMenu}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              ref={expandedAccountRef}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Account options"
              aria-haspopup="menu"
              aria-expanded={!collapsed && menuOpen}
              className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left hover:bg-[#141414]"
            >
              {avatar}
              <span data-morph-fade className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">{displayName}</span>
                <span className="block truncate text-xs text-neutral-400">{ROLE_LABELS[role]}</span>
              </span>
            </button>
            <Link
              href={settingsHref}
              aria-label="Settings"
              data-morph-fade
              className="flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-[#141414] hover:text-white"
            >
              <Settings size={16} />
            </Link>
          </div>
        </div>
      </div>

      {aperture}
    </aside>
  );
}

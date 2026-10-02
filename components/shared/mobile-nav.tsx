'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useClerk, useUser } from '@clerk/nextjs';
import { Bell, LogOut, Menu, Settings, X } from 'lucide-react';
import { NavPendingSpinner } from './sidebar';
import {
  ROLE_LABELS,
  SETTINGS_HREF,
  isNavActive,
  navGroupsFor,
  searchNav,
  type NavGroup,
  type ShellRole,
} from './nav-config';

interface MobileNavProps {
  role: ShellRole;
  unreadCount: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PANEL_ID = 'phone-navigation-panel';

const isVisible = (el: HTMLElement | null): el is HTMLElement =>
  !!el && el !== document.body && el.isConnected && !el.closest('[inert]') && el.getClientRects().length > 0;

/**
 * Phone navigation (< 768px, ui-context.md §1.4b).
 *
 * Closed: a compact black top bar — menu, CampusHire, notifications — in
 * place of the side rail. Open: the bezel extends downward into one
 * full-width black panel over a dimmed page. Its top row sits exactly where
 * the bar was (close, brand, notifications), and below it are the nav
 * search, the role's grouped links, and the account, Settings and Log out.
 *
 * Same routes as the sidebar (`nav-config.ts`). Built on the Radix dialog the
 * app already uses: focus is trapped, Escape and the backdrop close it, the
 * page behind is inert, and focus returns to the menu button.
 */
export default function MobileNav({ role, unreadCount, open, onOpenChange }: MobileNavProps) {
  const groups = navGroupsFor(role);
  const pathname = usePathname();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  /** Ordinary close: back to the menu button. Closed because the window grew
   *  past 768px: the bar is gone, so hand focus to the sidebar's visible
   *  toggle instead of dropping it on the page. */
  function returnFocus(event: Event) {
    const sidebarToggle = Array.from(document.querySelectorAll<HTMLElement>('[data-sidebar-toggle]')).find(isVisible);
    const target = isVisible(menuButtonRef.current) ? menuButtonRef.current : sidebarToggle;
    if (target) {
      event.preventDefault();
      target.focus({ preventScroll: true });
    }
  }

  const notificationsHref = groups.flatMap((g) => g.items).find((item) => item.badge)?.href;
  const unreadLabel = unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications';
  const close = () => onOpenChange(false);

  return (
    <>
      <header className="phone-bar flex shrink-0 items-center gap-1 bg-black text-white md:hidden">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={open ? PANEL_ID : undefined}
          className="mobile-nav-target"
        >
          <Menu size={22} aria-hidden />
        </button>
        <div className="flex min-w-0 flex-1 justify-center">
          <Link href="/" className="flex min-w-0 items-center gap-2 text-base font-semibold">
            <BrandDot />
            <span className="truncate">CampusHire</span>
          </Link>
        </div>
        {notificationsHref ? (
          <NotificationsLink href={notificationsHref} unreadCount={unreadCount} label={unreadLabel} />
        ) : (
          <span className="w-11 shrink-0" aria-hidden />
        )}
      </header>

      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="phone-nav-backdrop fixed inset-0 z-50 bg-black/55" />
          <DialogPrimitive.Content
            ref={contentRef}
            id={PANEL_ID}
            // Focus the close button, never the search box: opening the menu
            // must not raise the software keyboard.
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              contentRef.current?.querySelector<HTMLElement>('[data-phone-nav-close]')?.focus();
            }}
            onCloseAutoFocus={returnFocus}
            className="phone-nav-panel z-50 text-white focus:outline-none"
          >
            <div className="phone-nav-head flex shrink-0 items-center gap-1">
              <DialogPrimitive.Close aria-label="Close navigation" data-phone-nav-close className="mobile-nav-target">
                <X size={22} aria-hidden />
              </DialogPrimitive.Close>
              <div className="flex min-w-0 flex-1 justify-center">
                {/* An h2: the global heading colour is dark, so set white here. */}
                <DialogPrimitive.Title className="m-0 flex min-w-0 items-center gap-2 text-base font-semibold text-white">
                  <BrandDot />
                  <span className="truncate">CampusHire</span>
                </DialogPrimitive.Title>
              </div>
              {notificationsHref ? (
                <NotificationsLink
                  href={notificationsHref}
                  unreadCount={unreadCount}
                  label={unreadLabel}
                  onClick={() => {
                    // Already there: nothing will navigate, so close now.
                    if (isNavActive(pathname, notificationsHref)) close();
                  }}
                />
              ) : (
                <span className="w-11 shrink-0" aria-hidden />
              )}
              <DialogPrimitive.Description className="sr-only">
                {ROLE_LABELS[role]} navigation
              </DialogPrimitive.Description>
            </div>
            <PanelBody role={role} groups={groups} unreadCount={unreadCount} onClose={close} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

function BrandDot() {
  return <span className="h-[16px] w-[16px] shrink-0 rounded-full bg-[var(--gold)] shadow-[0_0_10px_rgba(195,154,103,0.55)]" />;
}

interface NotificationsLinkProps {
  href: string;
  unreadCount: number;
  label: string;
  onClick?: () => void;
}

function NotificationsLink({ href, unreadCount, label, onClick }: NotificationsLinkProps) {
  return (
    <Link href={href} aria-label={label} onClick={onClick} className="mobile-nav-target relative">
      <Bell size={21} aria-hidden />
      {unreadCount > 0 && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[var(--gold)]" aria-hidden />}
    </Link>
  );
}

interface PanelBodyProps {
  role: ShellRole;
  groups: NavGroup[];
  unreadCount: number;
  onClose: () => void;
}

/** Mounted only while the panel is open, so every opening starts with an empty search. */
function PanelBody({ role, groups, unreadCount, onClose }: PanelBodyProps) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  const { user } = useUser();
  const [query, setQuery] = useState('');
  const openedOn = useRef(pathname);
  const navRef = useRef<HTMLElement>(null);

  // An accepted navigation closes the panel once the new page is current. A
  // navigation the unsaved-changes guard cancels never changes the path, so
  // the panel (and the page's draft) stay as they were.
  useEffect(() => {
    if (pathname !== openedOn.current) onClose();
  }, [pathname, onClose]);

  const trimmed = query.trim();
  const visibleGroups: NavGroup[] = trimmed ? [{ items: searchNav(groups, trimmed) }] : groups;
  const displayName = user?.fullName || user?.firstName || 'User';
  const initials =
    displayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';

  return (
    <div className="phone-nav-body">
      <div className="shrink-0 px-3 pb-2 pt-1">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !trimmed) return;
            // Follow the first result as a real link click, so the
            // unsaved-changes guard and the close rules above treat it
            // exactly like a tap.
            const first = navRef.current?.querySelector<HTMLAnchorElement>('a[href]');
            if (!first) return;
            e.preventDefault();
            first.click();
          }}
          placeholder="Search pages…"
          aria-label="Search pages"
          enterKeyHint="go"
          className="w-full select-text rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-base text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
        />
      </div>

      <nav ref={navRef} aria-label="Primary" className="phone-nav-links px-2 pb-3">
        {visibleGroups.map((group, groupIndex) => (
          <div key={group.title ?? `group-${groupIndex}`} className={groupIndex > 0 && !trimmed ? 'mt-1' : ''}>
            {group.title && !trimmed && (
              <div className="px-3 pb-1 pt-3 text-xs italic text-[var(--gold)]">{group.title}</div>
            )}
            {group.items.map((item) => {
              const active = isNavActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    // Already here: nothing will navigate, so close now.
                    if (active) onClose();
                  }}
                  className={`flex min-h-[44px] items-center justify-between gap-3 rounded-full px-3 text-[15px] ${
                    active
                      ? 'bg-[var(--accent)] font-medium text-white shadow-[inset_0_0_0_1px_rgba(84,140,214,0.4)]'
                      : 'text-neutral-200 hover:bg-[#141414] hover:text-white'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon size={18} aria-hidden className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {item.badge && unreadCount > 0 && <span className="badge badge-gold">{unreadCount}</span>}
                    <NavPendingSpinner />
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
        {trimmed && visibleGroups[0].items.length === 0 && (
          <p className="px-3 py-2 text-sm text-neutral-400" role="status">
            No matching pages.
          </p>
        )}
      </nav>

      <div className="mobile-nav-footer shrink-0 border-t border-neutral-900 px-3 pt-3">
        <div className="flex items-center gap-3 px-1 pb-2">
          {user?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.imageUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-white">
              {initials}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-white">{displayName}</span>
            <span className="block truncate text-xs text-neutral-400">{ROLE_LABELS[role]}</span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            href={SETTINGS_HREF[role]}
            onClick={() => {
              if (isNavActive(pathname, SETTINGS_HREF[role])) onClose();
            }}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-neutral-800 text-sm text-neutral-200 hover:bg-[#141414] hover:text-white"
          >
            <Settings size={16} aria-hidden />
            Settings
          </Link>
          <button
            type="button"
            onClick={() => signOut({ redirectUrl: '/sign-in' })}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-neutral-800 text-sm text-neutral-200 hover:bg-[#141414] hover:text-white"
          >
            <LogOut size={16} aria-hidden />
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}

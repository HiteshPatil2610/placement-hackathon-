'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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

/**
 * Navigation for screens too narrow for the sidebar (ui-context.md §1.4b).
 *
 * - Phones (< 768px): a compact top bar — menu, CampusHire, notifications —
 *   replaces the side rail, which would otherwise take most of the width.
 * - Phones and tablets (< 1024px): the full role navigation opens as a drawer
 *   over the page instead of squeezing it. The tablet dock's "Open sidebar"
 *   opens the same drawer.
 *
 * Same routes as the sidebar (`nav-config.ts`), the same nav search, unread
 * badge, Settings and Log out. Built on the Radix dialog the app already uses:
 * focus moves in and is trapped, Escape and the backdrop close it, the page
 * behind is inert, and focus returns to the control that opened it.
 */
export default function MobileNav({ role, unreadCount, open, onOpenChange }: MobileNavProps) {
  const groups = navGroupsFor(role);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  // Remember what opened the drawer (the top bar's menu, or the tablet dock's
  // "Open sidebar") so closing can hand focus back to it.
  useEffect(() => {
    if (open) openerRef.current = document.activeElement as HTMLElement | null;
  }, [open]);

  /** A tap does not always focus the button that was tapped (Safari never
   *  does), so fall back to the visible menu button rather than the page. */
  function returnFocus(event: Event) {
    const visible = (el: HTMLElement | null) => !!el && el !== document.body && el.isConnected && el.getClientRects().length > 0;
    const target = visible(openerRef.current) ? openerRef.current : visible(menuButtonRef.current) ? menuButtonRef.current : null;
    if (target) {
      event.preventDefault();
      target.focus({ preventScroll: true });
    }
  }
  const notificationsHref = groups.flatMap((g) => g.items).find((item) => item.badge)?.href;
  const unreadLabel = unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications';

  return (
    <>
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 bg-black px-1.5 text-white md:hidden">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Open navigation"
          aria-haspopup="dialog"
          aria-expanded={open}
          className="mobile-nav-target"
        >
          <Menu size={22} aria-hidden />
        </button>
        <Link href="/" className="flex min-w-0 items-center gap-2 text-base font-semibold">
          <span className="h-[16px] w-[16px] shrink-0 rounded-full bg-[var(--gold)] shadow-[0_0_10px_rgba(195,154,103,0.55)]" />
          <span className="truncate">CampusHire</span>
        </Link>
        {notificationsHref ? (
          <Link href={notificationsHref} aria-label={unreadLabel} className="mobile-nav-target relative">
            <Bell size={21} aria-hidden />
            {unreadCount > 0 && (
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[var(--gold)]" aria-hidden />
            )}
          </Link>
        ) : (
          <span className="w-11" aria-hidden />
        )}
      </header>

      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="mobile-nav-backdrop fixed inset-0 z-50 bg-black/55" />
          <DialogPrimitive.Content
            onCloseAutoFocus={returnFocus}
            className="mobile-nav-drawer fixed inset-y-0 left-0 z-50 flex w-[min(320px,86vw)] flex-col bg-black text-white shadow-2xl focus:outline-none"
          >
            <DrawerBody role={role} groups={groups} unreadCount={unreadCount} onClose={() => onOpenChange(false)} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}

interface DrawerBodyProps {
  role: ShellRole;
  groups: NavGroup[];
  unreadCount: number;
  onClose: () => void;
}

function DrawerBody({ role, groups, unreadCount, onClose }: DrawerBodyProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { signOut } = useClerk();
  const { user } = useUser();
  const [query, setQuery] = useState('');
  const openedOn = useRef(pathname);

  // Choosing a route closes the drawer: close once the new page is current.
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
    <>
      <div className="flex h-[56px] shrink-0 items-center justify-between pl-4 pr-1.5">
        {/* An h2: the global heading colour is dark, so set white here. */}
        <DialogPrimitive.Title className="m-0 flex items-center gap-2 text-base font-semibold text-white">
          <span className="h-[16px] w-[16px] rounded-full bg-[var(--gold)] shadow-[0_0_10px_rgba(195,154,103,0.55)]" />
          CampusHire
        </DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">
          {ROLE_LABELS[role]} navigation
        </DialogPrimitive.Description>
        <DialogPrimitive.Close aria-label="Close navigation" className="mobile-nav-target">
          <X size={22} aria-hidden />
        </DialogPrimitive.Close>
      </div>

      <div className="shrink-0 px-3 pb-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            const first = visibleGroups[0]?.items[0];
            if (e.key === 'Enter' && trimmed && first) {
              router.push(first.href);
              onClose();
            }
          }}
          placeholder="Search pages…"
          aria-label="Search pages"
          className="w-full select-text rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2.5 text-base text-white placeholder:text-neutral-500 focus:border-neutral-500 focus:outline-none"
        />
      </div>

      <nav aria-label="Primary" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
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
                  className={`flex min-h-[44px] items-center justify-between rounded-full px-3 text-[15px] ${
                    active
                      ? 'bg-[var(--accent)] font-medium text-white shadow-[inset_0_0_0_1px_rgba(84,140,214,0.4)]'
                      : 'text-neutral-200 hover:bg-[#141414] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon size={18} aria-hidden />
                    <span>{item.label}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    {item.badge && unreadCount > 0 && <span className="badge badge-gold">{unreadCount}</span>}
                    <NavPendingSpinner />
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
        {trimmed && visibleGroups[0].items.length === 0 && (
          <p className="px-3 py-2 text-sm text-neutral-400">No matching pages.</p>
        )}
      </nav>

      <div className="mobile-nav-footer shrink-0 border-t border-neutral-900 px-3 pt-3">
        <div className="flex items-center gap-3 px-1 pb-2">
          {user?.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.imageUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--accent)] text-xs font-semibold text-white">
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
    </>
  );
}

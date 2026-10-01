'use client';

import { useEffect, useRef } from 'react';

/** Stable comparison key for a form draft (Dates serialise to ISO strings). */
export function draftKey(value: unknown): string {
  return JSON.stringify(value) ?? '';
}

/** What the guard needs to know about a clicked link. */
export interface LinkClick {
  href: string;
  target: string;
  download: boolean;
  button: number;
  modified: boolean;
  defaultPrevented: boolean;
}

/**
 * Whether following this click would leave the current page inside the app
 * — the case the guard confirms. New tabs, downloads, other sites (covered by
 * the browser's own prompt) and links to the same page are not leaving.
 */
export function linkLeavesPage(click: LinkClick, currentHref: string): boolean {
  if (click.defaultPrevented || click.button !== 0 || click.modified) return false;
  if (click.download) return false;
  if (click.target && click.target !== '_self') return false;
  const current = new URL(currentHref);
  const url = new URL(click.href, current);
  if (url.origin !== current.origin) return false;
  return url.pathname !== current.pathname || url.search !== current.search;
}

export const UNSAVED_CHANGES_MESSAGE =
  'You have unsaved changes. Leave this page and discard them?';

/**
 * Asks before a page with unsaved edits is left (UI audit F08):
 *
 * - reloading, closing the tab or going to another site — the browser's own
 *   "Leave site?" prompt (`beforeunload`);
 * - an in-app link (sidebar, breadcrumbs, cards) — a confirm before the
 *   client-side navigation starts;
 * - the browser Back button — one extra history entry for the same URL is
 *   added while there are edits, so Back lands on this page first and can ask.
 *
 * Nothing is saved or discarded here; the caller owns the draft.
 */
export function useUnsavedChangesGuard(
  isDirty: boolean,
  message: string = UNSAVED_CHANGES_MESSAGE
): void {
  const guardEntryPushed = useRef(false);
  const dirtyRef = useRef(isDirty);
  dirtyRef.current = isDirty;

  // Once the page is clean again, Back may use up the extra entry; a later
  // edit then adds a fresh one.
  useEffect(() => {
    function onCleanPopState() {
      if (!dirtyRef.current) guardEntryPushed.current = false;
    }
    window.addEventListener('popstate', onCleanPopState);
    return () => window.removeEventListener('popstate', onCleanPopState);
  }, []);

  useEffect(() => {
    if (!isDirty) return;

    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      // Older browsers need a return value to show the prompt.
      event.returnValue = '';
    }

    // Capture phase on the document runs before Next's <Link> handler, so a
    // cancelled navigation never starts.
    function onClick(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target : null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const leaves = linkLeavesPage(
        {
          href: anchor.href,
          target: anchor.target,
          download: anchor.hasAttribute('download'),
          button: event.button,
          modified: event.metaKey || event.ctrlKey || event.shiftKey || event.altKey,
          defaultPrevented: event.defaultPrevented,
        },
        window.location.href
      );
      if (leaves && !window.confirm(message)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    let leaving = false;
    function onPopState() {
      if (leaving) return;
      if (window.confirm(message)) {
        leaving = true;
        window.history.back();
      } else {
        window.history.pushState(window.history.state, '', window.location.href);
      }
    }

    if (!guardEntryPushed.current) {
      guardEntryPushed.current = true;
      window.history.pushState(window.history.state, '', window.location.href);
    }

    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPopState);
    };
  }, [isDirty, message]);
}

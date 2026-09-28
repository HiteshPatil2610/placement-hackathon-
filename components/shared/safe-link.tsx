import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { safeHttpUrl } from '@/lib/security/safe-url';
import { isFileRef } from '@/lib/files/file-ref';

export interface SafeLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel'> {
  /** A stored, user-supplied URL. Anything but http(s) is never linked. */
  href: string | null | undefined;
  children: ReactNode;
  /**
   * What to show instead when there is no safe link. Defaults to "—". The
   * unsafe value itself is never shown, so a stored script cannot be copied
   * out of an admin screen either.
   */
  fallback?: ReactNode;
}

/**
 * The only way to render a user-supplied URL as a link (SEC-001).
 *
 * The href is the normalised http(s) URL from `safeHttpUrl` — never the raw
 * value — and every other scheme (`javascript:`, `data:`, `vbscript:`, …,
 * in any letter case or with leading whitespace) renders `fallback` instead
 * of an anchor. This does not trust that the value was validated when it was
 * saved: rows written before that check existed pass through here too.
 * Opens in a new tab without an opener reference.
 *
 * A private file reference (`/api/files/<id>`, SEC-003) is linked as is: it
 * is a same-origin path of a fixed shape, and the route authorizes the click.
 */
export default function SafeLink({ href, children, fallback = '—', style, ...rest }: SafeLinkProps) {
  const safe = isFileRef(href) ? href : safeHttpUrl(href);
  if (!safe) return <span>{fallback}</span>;
  return (
    <a
      {...rest}
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      style={{ color: 'var(--accent)', ...style }}
    >
      {children}
    </a>
  );
}

import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  usePathname: () => '/student-dashboard',
}));

vi.mock('@clerk/nextjs', () => ({
  useClerk: () => ({ signOut: vi.fn() }),
  useUser: () => ({ user: null }),
}));

import MobileNav from '../mobile-nav';

/**
 * The closed phone bar as rendered on the server. Opening, focus, scrolling
 * and motion need a browser and are covered by the manual matrix in
 * progress-tracker.md; this pins the bar's accessible contract.
 */
describe('MobileNav closed bar', () => {
  it('names the menu button and reports it collapsed, with no dangling panel reference', () => {
    const html = renderToStaticMarkup(<MobileNav role="student" unreadCount={0} open={false} onOpenChange={() => {}} />);
    expect(html).toContain('aria-label="Open navigation"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('aria-controls');
    expect(html).toContain('phone-bar');
  });

  it('announces the unread count on the notifications shortcut', () => {
    const none = renderToStaticMarkup(<MobileNav role="admin" unreadCount={0} open={false} onOpenChange={() => {}} />);
    expect(none).toContain('aria-label="Notifications"');
    const some = renderToStaticMarkup(<MobileNav role="admin" unreadCount={4} open={false} onOpenChange={() => {}} />);
    expect(some).toContain('aria-label="Notifications, 4 unread"');
  });

  it('links each role to its own notifications page', () => {
    const hrefs = {
      student: '/student-dashboard/notifications',
      admin: '/admin-dashboard/notifications',
      superadmin: '/super-admin-dashboard/notifications',
    } as const;
    for (const [role, href] of Object.entries(hrefs)) {
      const html = renderToStaticMarkup(
        <MobileNav role={role as keyof typeof hrefs} unreadCount={0} open={false} onOpenChange={() => {}} />
      );
      expect(html).toContain(`href="${href}"`);
    }
  });
});

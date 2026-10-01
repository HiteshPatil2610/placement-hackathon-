import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { draftKey, linkLeavesPage, type LinkClick } from '../use-unsaved-changes-guard';
import ProfileAvatar, { initialsFor } from '../profile-avatar';

const here = 'http://localhost:3000/student-dashboard/profile';
const click = (patch: Partial<LinkClick>): LinkClick => ({
  href: '/student-dashboard/drives',
  target: '',
  download: false,
  button: 0,
  modified: false,
  defaultPrevented: false,
  ...patch,
});

// UI audit F08: which navigations the unsaved-changes guard asks about.
describe('linkLeavesPage', () => {
  it('asks for an in-app link to another page or query', () => {
    expect(linkLeavesPage(click({}), here)).toBe(true);
    expect(linkLeavesPage(click({ href: '/student-dashboard/profile?x=1' }), here)).toBe(true);
  });

  it('does not ask for the same page, a hash, new tabs, downloads or modified clicks', () => {
    expect(linkLeavesPage(click({ href: '/student-dashboard/profile' }), here)).toBe(false);
    expect(linkLeavesPage(click({ href: '/student-dashboard/profile#academic' }), here)).toBe(false);
    expect(linkLeavesPage(click({ target: '_blank' }), here)).toBe(false);
    expect(linkLeavesPage(click({ download: true }), here)).toBe(false);
    expect(linkLeavesPage(click({ modified: true }), here)).toBe(false);
    expect(linkLeavesPage(click({ button: 1 }), here)).toBe(false);
    expect(linkLeavesPage(click({ defaultPrevented: true }), here)).toBe(false);
  });

  it('leaves other sites to the browser prompt', () => {
    expect(linkLeavesPage(click({ href: 'https://example.com/' }), here)).toBe(false);
  });
});

describe('draftKey', () => {
  it('is equal for equal drafts and differs after an edit', () => {
    const a = { name: 'Asha', dob: new Date('2004-05-01T00:00:00Z'), rows: [{ t: 'x' }] };
    const b = { name: 'Asha', dob: new Date('2004-05-01T00:00:00Z'), rows: [{ t: 'x' }] };
    expect(draftKey(a)).toBe(draftKey(b));
    expect(draftKey({ ...b, rows: [{ t: 'y' }] })).not.toBe(draftKey(a));
    expect(draftKey(undefined)).toBe('');
  });
});

// UI audit F13: no broken-image marker when there is no usable photo.
describe('ProfileAvatar', () => {
  it('shows initials at a fixed size when there is no photo', () => {
    const html = renderToStaticMarkup(
      <ProfileAvatar src={null} name="Asha Rao Patil" size={48} className="sid-avatar" />
    );
    expect(html).toContain('>AR<');
    expect(html).toContain('width:48px');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('<img');
  });

  it('renders the photo when one is given', () => {
    const html = renderToStaticMarkup(
      <ProfileAvatar src="https://example.com/a.png" name="Asha" size={52} />
    );
    expect(html).toContain('<img');
    expect(html).toContain('alt=""');
  });

  it('makes initials from awkward names', () => {
    expect(initialsFor('  asha   rao ')).toBe('AR');
    expect(initialsFor('')).toBe('?');
  });
});

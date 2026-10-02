import { describe, expect, it } from 'vitest';
import {
  INITIAL_SHELL_NAV_STATE,
  PHONE_QUERY,
  SIDEBAR_COLLAPSED_KEY,
  parseCollapsedPreference,
  readCollapsedPreference,
  shellNavReducer,
  writeCollapsedPreference,
  type ShellNavAction,
  type ShellNavState,
} from '../shell-state';

/** A minimal in-memory Storage for the read/write helpers. */
function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const throwing = {
  getItem: () => {
    throw new Error('SecurityError');
  },
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
};

function run(state: ShellNavState, ...actions: ShellNavAction[]): ShellNavState {
  return actions.reduce(shellNavReducer, state);
}

describe('sidebar preference storage', () => {
  it('keeps the key earlier releases wrote, so saved choices still apply', () => {
    expect(SIDEBAR_COLLAPSED_KEY).toBe('campushire.sidebar.collapsed');
  });

  it('reads 1 as docked and 0 as expanded', () => {
    expect(parseCollapsedPreference('1')).toBe(true);
    expect(parseCollapsedPreference('0')).toBe(false);
  });

  it('treats a missing, empty or unexpected value as no choice', () => {
    for (const value of [null, undefined, '', 'true', 'false', ' 1', '01', 'expanded']) {
      expect(parseCollapsedPreference(value)).toBeNull();
    }
  });

  it('defaults to the dock with no valid saved choice', () => {
    expect(readCollapsedPreference(memoryStorage())).toBe(true);
    expect(readCollapsedPreference(memoryStorage({ [SIDEBAR_COLLAPSED_KEY]: '' }))).toBe(true);
    expect(readCollapsedPreference(memoryStorage({ [SIDEBAR_COLLAPSED_KEY]: 'yes' }))).toBe(true);
    expect(readCollapsedPreference(null)).toBe(true);
  });

  it('restores a saved expanded or docked choice', () => {
    expect(readCollapsedPreference(memoryStorage({ [SIDEBAR_COLLAPSED_KEY]: '0' }))).toBe(false);
    expect(readCollapsedPreference(memoryStorage({ [SIDEBAR_COLLAPSED_KEY]: '1' }))).toBe(true);
  });

  it('survives storage that throws on read and write', () => {
    expect(readCollapsedPreference(throwing)).toBe(true);
    expect(() => writeCollapsedPreference(throwing, false)).not.toThrow();
  });

  it('writes 1 for docked and 0 for expanded', () => {
    const storage = memoryStorage();
    writeCollapsedPreference(storage, false);
    expect(storage.data.get(SIDEBAR_COLLAPSED_KEY)).toBe('0');
    writeCollapsedPreference(storage, true);
    expect(storage.data.get(SIDEBAR_COLLAPSED_KEY)).toBe('1');
  });
});

describe('phone breakpoint', () => {
  it('is exactly below 768px: 767 is a phone, 768 has the sidebar', () => {
    expect(PHONE_QUERY).toBe('(max-width: 767px)');
  });
});

describe('shellNavReducer', () => {
  it('renders docked, closed and unresolved before the saved choice is read', () => {
    expect(INITIAL_SHELL_NAV_STATE).toEqual({
      collapsed: true,
      isPhone: false,
      phoneNavOpen: false,
      preferenceResolved: false,
    });
  });

  it('applies the saved choice on any non-phone width, tablets included', () => {
    const expanded = run(INITIAL_SHELL_NAV_STATE, { type: 'resolve', collapsed: false, isPhone: false });
    expect(expanded).toMatchObject({ collapsed: false, preferenceResolved: true, phoneNavOpen: false });
  });

  it('lets the sidebar expand and collapse in place at every non-phone width', () => {
    const docked = run(INITIAL_SHELL_NAV_STATE, { type: 'resolve', collapsed: true, isPhone: false });
    const expanded = run(docked, { type: 'toggleSidebar' });
    expect(expanded.collapsed).toBe(false);
    expect(expanded.phoneNavOpen).toBe(false);
    expect(run(expanded, { type: 'toggleSidebar' }).collapsed).toBe(true);
  });

  it('keeps the sidebar choice through phone mode and the phone panel', () => {
    const expanded = run(INITIAL_SHELL_NAV_STATE, { type: 'resolve', collapsed: false, isPhone: false });
    const back = run(
      expanded,
      { type: 'viewport', isPhone: true },
      { type: 'phoneNav', open: true },
      { type: 'phoneNav', open: false },
      { type: 'phoneNav', open: true },
      { type: 'viewport', isPhone: false }
    );
    expect(back.collapsed).toBe(false);
    expect(back.phoneNavOpen).toBe(false);
  });

  it('closes the phone panel when the viewport leaves phone mode', () => {
    const open = run(
      INITIAL_SHELL_NAV_STATE,
      { type: 'resolve', collapsed: true, isPhone: true },
      { type: 'phoneNav', open: true }
    );
    expect(open.phoneNavOpen).toBe(true);
    const wide = run(open, { type: 'viewport', isPhone: false });
    expect(wide.phoneNavOpen).toBe(false);
    expect(wide.collapsed).toBe(true);
  });

  it('never opens the phone panel outside phone mode', () => {
    const desktop = run(INITIAL_SHELL_NAV_STATE, { type: 'resolve', collapsed: true, isPhone: false });
    expect(run(desktop, { type: 'phoneNav', open: true }).phoneNavOpen).toBe(false);
  });

  it('ignores a sidebar toggle while there is no rail', () => {
    const phone = run(INITIAL_SHELL_NAV_STATE, { type: 'resolve', collapsed: false, isPhone: true });
    expect(run(phone, { type: 'toggleSidebar' })).toBe(phone);
  });

  it('starts the phone panel closed on resolve, whatever came before', () => {
    const state = run(
      { ...INITIAL_SHELL_NAV_STATE, phoneNavOpen: true },
      { type: 'resolve', collapsed: true, isPhone: true }
    );
    expect(state.phoneNavOpen).toBe(false);
  });

  it('returns the same state for a viewport event that changes nothing', () => {
    const desktop = run(INITIAL_SHELL_NAV_STATE, { type: 'resolve', collapsed: false, isPhone: false });
    expect(run(desktop, { type: 'viewport', isPhone: false })).toBe(desktop);
  });
});

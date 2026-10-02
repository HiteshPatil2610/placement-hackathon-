/**
 * The authenticated shell's navigation state (ui-context.md §1.4b), kept as
 * pure functions so the rules can be unit tested without a DOM.
 *
 * Two separate things live here and must never be mixed:
 * - `collapsed` — the user's sidebar choice for every width from 768px. It is
 *   remembered in localStorage and written only by an explicit toggle.
 * - `phoneNavOpen` — whether the phone navigation panel is open. Transient:
 *   it always starts closed, is never stored, and closes when the viewport
 *   leaves phone mode.
 */

/** Storage key; unchanged from earlier releases so saved choices still apply. */
export const SIDEBAR_COLLAPSED_KEY = 'campushire.sidebar.collapsed';

/** Below 768px the shell has no side rail: a top bar and the phone panel. */
export const PHONE_QUERY = '(max-width: 767px)';

/**
 * A stored value: `'1'` docked, `'0'` expanded. Anything else (missing,
 * empty, unexpected) is not a choice, so the caller falls back to docked.
 */
export function parseCollapsedPreference(value: string | null | undefined): boolean | null {
  if (value === '1') return true;
  if (value === '0') return false;
  return null;
}

/** Reads the saved choice; docked when there is none or storage throws. */
export function readCollapsedPreference(storage: Pick<Storage, 'getItem'> | null | undefined): boolean {
  try {
    return parseCollapsedPreference(storage?.getItem(SIDEBAR_COLLAPSED_KEY)) ?? true;
  } catch {
    return true;
  }
}

/** Saves an explicit choice. A blocked store is ignored: the toggle still works. */
export function writeCollapsedPreference(storage: Pick<Storage, 'setItem'> | null | undefined, collapsed: boolean): void {
  try {
    storage?.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    // Non-critical convenience.
  }
}

export interface ShellNavState {
  /** Docked (true) or expanded; applies at every width from 768px. */
  collapsed: boolean;
  /** Viewport narrower than 768px. */
  isPhone: boolean;
  /** The phone navigation panel. */
  phoneNavOpen: boolean;
  /** The saved choice has been read (after mount, never on the server). */
  preferenceResolved: boolean;
}

/** Server render and first client render: docked, desktop layout, closed. */
export const INITIAL_SHELL_NAV_STATE: ShellNavState = {
  collapsed: true,
  isPhone: false,
  phoneNavOpen: false,
  preferenceResolved: false,
};

export type ShellNavAction =
  /** The saved choice and the viewport, read once after mount. */
  | { type: 'resolve'; collapsed: boolean; isPhone: boolean }
  /** The viewport crossed 768px. Never touches the sidebar choice. */
  | { type: 'viewport'; isPhone: boolean }
  /** The user expanded or collapsed the sidebar. */
  | { type: 'toggleSidebar' }
  /** The phone panel opened or closed. Never touches the sidebar choice. */
  | { type: 'phoneNav'; open: boolean };

export function shellNavReducer(state: ShellNavState, action: ShellNavAction): ShellNavState {
  switch (action.type) {
    case 'resolve':
      return {
        collapsed: action.collapsed,
        isPhone: action.isPhone,
        phoneNavOpen: false,
        preferenceResolved: true,
      };
    case 'viewport':
      if (action.isPhone === state.isPhone) return state;
      // Leaving phone mode closes the panel; it has no place beside a rail.
      return { ...state, isPhone: action.isPhone, phoneNavOpen: action.isPhone ? state.phoneNavOpen : false };
    case 'toggleSidebar':
      // There is no rail to toggle on a phone.
      if (state.isPhone) return state;
      return { ...state, collapsed: !state.collapsed };
    case 'phoneNav': {
      const open = action.open && state.isPhone;
      return open === state.phoneNavOpen ? state : { ...state, phoneNavOpen: open };
    }
  }
}

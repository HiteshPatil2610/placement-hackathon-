'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { draftKey } from '@/components/shared/use-unsaved-changes-guard';

type SaveHandler = () => void | Promise<void>;

interface ProfileSaveContextValue {
  /** Called by the active tab to publish its save handler. */
  register: (handler: SaveHandler | null, isSaving: boolean) => void;
  /** Runs the active tab's save handler. */
  save: () => void;
  /** True while the active tab is saving. */
  isSaving: boolean;
  /** True once a tab has registered a handler. */
  canSave: boolean;
}

const ProfileSaveContext = createContext<ProfileSaveContextValue | null>(null);

export function ProfileSaveProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const handlerRef = useRef<SaveHandler | null>(null);
  const [state, setState] = useState({ isSaving: false, canSave: false });

  const register = useCallback(
    (handler: SaveHandler | null, isSaving: boolean) => {
      handlerRef.current = handler;
      setState((previous) =>
        previous.isSaving === isSaving && previous.canSave === Boolean(handler)
          ? previous
          : { isSaving, canSave: Boolean(handler) }
      );
    },
    []
  );

  const save = useCallback(() => {
    void handlerRef.current?.();
  }, []);

  return (
    <ProfileSaveContext.Provider
      value={{ register, save, isSaving: state.isSaving, canSave: state.canSave }}
    >
      {children}
    </ProfileSaveContext.Provider>
  );
}

export function useProfileSave(): ProfileSaveContextValue {
  const value = useContext(ProfileSaveContext);
  if (!value) {
    throw new Error('useProfileSave must be used inside ProfileSaveProvider');
  }
  return value;
}

/**
 * Which profile section a tab belongs to, and whether it is the one on
 * screen. Every section stays mounted (so switching sections never loses a
 * draft — UI audit F08); only the visible one drives the header's Save.
 */
interface ProfileSectionValue {
  active: boolean;
  setDirty: (dirty: boolean) => void;
}

const ProfileSectionContext = createContext<ProfileSectionValue>({
  active: true,
  setDirty: () => {},
});

export function ProfileSectionProvider({
  active,
  setDirty,
  children,
}: ProfileSectionValue & { children: React.ReactNode }) {
  const value = useMemo(() => ({ active, setDirty }), [active, setDirty]);
  return (
    <ProfileSectionContext.Provider value={value}>
      {children}
    </ProfileSectionContext.Provider>
  );
}

/**
 * Publishes a tab's save handler so the header "Save changes" button can run
 * it — only while the tab's section is the visible one. The handler is
 * re-registered whenever it or the pending flag changes, and cleared when the
 * section is hidden or unmounted so a hidden tab's save can never fire.
 */
export function useRegisterProfileSave(
  handler: SaveHandler,
  isSaving: boolean
): void {
  const { register } = useProfileSave();
  const { active } = useContext(ProfileSectionContext);

  // Keep the latest closure without re-registering on every render.
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    if (!active) return;
    register(() => latest.current(), isSaving);
    return () => register(null, false);
  }, [register, isSaving, active]);
}


/**
 * Tracks whether a section's form differs from what was last loaded or
 * saved, and reports it to the profile page. Call `markSaved(value)` with the
 * exact value that was sent, only after the server confirmed it — a failed
 * or cancelled save leaves the section marked as unsaved.
 */
export function useProfileDraft<T>(value: T): {
  isDirty: boolean;
  markSaved: (saved: T) => void;
} {
  const { setDirty } = useContext(ProfileSectionContext);
  const [baseline, setBaseline] = useState(() => draftKey(value));
  const isDirty = draftKey(value) !== baseline;

  useEffect(() => {
    setDirty(isDirty);
  }, [isDirty, setDirty]);

  // A section that unmounts no longer holds a draft.
  useEffect(() => () => setDirty(false), [setDirty]);

  const markSaved = useCallback((saved: T) => setBaseline(draftKey(saved)), []);
  return { isDirty, markSaved };
}

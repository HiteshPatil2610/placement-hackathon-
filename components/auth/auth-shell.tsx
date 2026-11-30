"use client";

import { SignIn, SignUp } from "@clerk/nextjs";
import { IS_DEMO_CLIENT } from "@/lib/demo-mode";
import { DemoSignIn, DemoSignUpNote } from "@/features/demo/components/demo-sign-in";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

import "./auth-shell.css";

type AuthMode = "in" | "up";

const PATH: Record<AuthMode, string> = { in: "/sign-in", up: "/sign-up" };

/** How long the outgoing form stays mounted — long enough to finish sliding under the tile. */
const SLIDE_MS = 900;

const stagger = (i: 1 | 2 | 3) => ({ "--i": i }) as CSSProperties;

/**
 * Hides Clerk's striped "Development mode" footer while we use a development
 * instance — it is a banner for developers, not users, and a production
 * instance never shows it.
 */
const CLERK_APPEARANCE = {
  layout: { unsafe_disableDevelopmentModeWarnings: true },
  // Glowing borders (globals.css, ui-context.md §5.6): Gemini on the submit
  // pill, Google's own colours on the Google button — both on the white panel.
  elements: {
    formButtonPrimary: "glow-border glow-border--spin",
    socialButtonsBlockButton__google: "glow-border glow-border--google glow-border--spin",
  },
};

/**
 * Shown until Clerk's widget has mounted (CSS swaps the two on `.cl-card`),
 * at the height of the finished form so nothing shifts when it arrives.
 */
function FormSkeleton({ label }: { label: string }) {
  return (
    <div className="auth-skeleton" role="status" aria-live="polite">
      <span /><span /><span /><span /><span />
      <p className="sr-only">{label}</p>
    </div>
  );
}

/** React 18 has no `inert` prop, so set the DOM property directly. */
function useInert(ref: RefObject<HTMLElement | null>, inert: boolean) {
  useEffect(() => {
    if (ref.current) ref.current.inert = inert;
  }, [ref, inert]);
}

/**
 * Sign In / Sign Up screen. Lives in the app/(auth)/(split) layout so it stays mounted
 * across /sign-in ↔ /sign-up, which is what lets the tile and forms animate.
 *
 * Clerk's components use hash routing so both can be on screen during the
 * slide. The inactive one is unmounted once hidden, so the two never fight
 * over the URL hash during multi-step flows (email code, reset password).
 */
export function AuthShell() {
  const pathname = usePathname();
  const router = useRouter();
  const mode: AuthMode = pathname.startsWith(PATH.up) ? "up" : "in";
  const up = mode === "up";

  const [outgoing, setOutgoing] = useState<AuthMode | null>(null);
  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    setOutgoing(prevMode);
  }

  useEffect(() => {
    if (!outgoing) return;
    const t = setTimeout(() => setOutgoing(null), SLIDE_MS);
    return () => clearTimeout(t);
  }, [outgoing]);

  const signInPanel = useRef<HTMLElement>(null);
  const signUpPanel = useRef<HTMLElement>(null);
  const signInCopy = useRef<HTMLDivElement>(null);
  const signUpCopy = useRef<HTMLDivElement>(null);
  useInert(signInPanel, up);
  useInert(signUpPanel, !up);
  useInert(signUpCopy, up);
  useInert(signInCopy, !up);

  const showSignIn = !up || outgoing === "in";
  const showSignUp = up || outgoing === "up";

  // Keep ?redirect_url (set by middleware) when switching forms.
  const switchTo = (next: AuthMode) => router.push(PATH[next] + window.location.search, { scroll: false });

  return (
    <div className="auth-shell">
      <div className="auth-bezel">
        <div className="auth-bezel__sweep" aria-hidden />
        <div className="auth-card" data-mode={mode}>
          <div className="auth-card__inset" aria-hidden />
          <div className="auth-card__grid" aria-hidden>
            <span /><span /><span /><span /><span /><span />
          </div>

          <section ref={signInPanel} className={`auth-panel${up ? "" : " is-active"}`} aria-labelledby="sign-in-title">
            <div className="auth-form">
              <div className="auth-form__head">
                <span className="auth-form__eyebrow">Welcome Back</span>
                <h1 id="sign-in-title" className="auth-form__title">Sign In</h1>
                <p className="auth-form__lede">{IS_DEMO_CLIENT ? "Demo mode: sign in with any demo account." : "Continue with your university account or email."}</p>
              </div>
              <FormSkeleton label="Loading the sign-in form…" />
              {showSignIn && (IS_DEMO_CLIENT ? <DemoSignIn /> : <SignIn routing="hash" signUpUrl={PATH.up} appearance={CLERK_APPEARANCE} />)}
            </div>
          </section>

          <section ref={signUpPanel} className={`auth-panel${up ? " is-active" : ""}`} aria-labelledby="sign-up-title">
            <div className="auth-form">
              <div className="auth-form__head">
                <span className="auth-form__eyebrow">New Here</span>
                <h1 id="sign-up-title" className="auth-form__title">Create Account</h1>
                <p className="auth-form__lede">Register with Google or your email address.</p>
              </div>
              <FormSkeleton label="Loading the sign-up form…" />
              {showSignUp && (IS_DEMO_CLIENT ? <DemoSignUpNote /> : <SignUp routing="hash" signInUrl={PATH.in} appearance={CLERK_APPEARANCE} />)}
            </div>
          </section>

          <div className="auth-tile">
            <div className="auth-tile__surface">
              <div className="auth-tile__brand">CampusHire</div>

              <div ref={signUpCopy} className={`tile-copy${up ? "" : " is-active"}`}>
                <h2 className="tile-copy__item tile-copy__title" style={stagger(1)}>
                  New to CampusHire? Your Place Begins Here.
                </h2>
                <p className="tile-copy__item tile-copy__text" style={stagger(2)}>
                  Create an account to track applications, save programmes and join events.
                </p>
                <div className="tile-copy__item" style={stagger(3)}>
                  <button type="button" className="tile-btn glow-border glow-border--comet glow-border--dark glow-border--spin" onClick={() => switchTo("up")}>
                    Create Account
                  </button>
                </div>
              </div>

              <div ref={signInCopy} className={`tile-copy${up ? " is-active" : ""}`}>
                <h2 className="tile-copy__item tile-copy__title" style={stagger(1)}>
                  Welcome Back to a Legacy of Excellence.
                </h2>
                <p className="tile-copy__item tile-copy__text" style={stagger(2)}>
                  Already have an account? Sign in with your email and password.
                </p>
                <div className="tile-copy__item" style={stagger(3)}>
                  <button type="button" className="tile-btn glow-border glow-border--comet glow-border--dark glow-border--spin" onClick={() => switchTo("in")}>
                    Sign In
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

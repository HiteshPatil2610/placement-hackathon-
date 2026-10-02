'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { INTRO_SEEN_COOKIE, INTRO_VIDEO } from './landing-content';

export type IntroPhase = 'playing' | 'leaving' | 'closed';

interface IntroOverlayProps {
  /** `auto` = first visit (starts muted), `replay` = the visitor asked. */
  mode: 'auto' | 'replay';
  onPhaseChange: (phase: IntroPhase) => void;
}

const EASE_MORPH = 'cubic-bezier(0.65, 0, 0.35, 1)';

function rememberIntroSeen() {
  try {
    document.cookie = `${INTRO_SEEN_COOKIE}=1; Max-Age=31536000; Path=/; SameSite=Lax`;
  } catch {
    // Cookies blocked: the intro simply plays again next time.
  }
}

function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Section 00/01: the promo video as the first experience, then the handoff
 * into the page. At the end (or on "Skip intro", faster) the video fades, the
 * CampusHire mark it ends on is redrawn in the Oxford brand mark, scales down
 * and flies to the navbar's brand position while the page forms around it.
 */
export default function IntroOverlay({ mode, onPhaseChange }: IntroOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const leavingRef = useRef(false);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(mode === 'auto');
  const [blocked, setBlocked] = useState(false);
  const [time, setTime] = useState({ current: 0, duration: 0 });
  const [leaving, setLeaving] = useState(false);

  const close = useCallback(() => {
    document.documentElement.classList.remove('landing-locked');
    onPhaseChange('closed');
  }, [onPhaseChange]);

  const leave = useCallback(
    (kind: 'ended' | 'skip') => {
      if (leavingRef.current) return;
      leavingRef.current = true;
      rememberIntroSeen();
      videoRef.current?.pause();
      setLeaving(true);
      onPhaseChange('leaving');

      const overlay = overlayRef.current;
      const mark = markRef.current;
      const target = document.querySelector<HTMLElement>('[data-nav-brand]');
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (!overlay || !mark || !target || reduce || !mark.animate) {
        close();
        return;
      }

      const quick = kind === 'skip';
      const hold = quick ? 120 : 380;
      const fly = quick ? 620 : 950;

      // 1. The video gives way to the mark on the page's white.
      videoRef.current?.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: `scale(${quick ? 0.94 : 1.02})` },
        ],
        { duration: quick ? 360 : 520, easing: 'ease-out', fill: 'forwards' }
      );
      mark.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: quick ? 260 : 420,
        easing: 'ease-out',
        fill: 'forwards',
      });

      // 2. The mark scales down into the navbar's brand position.
      const from = mark.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const scale = to.height / from.height;
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);

      const flight = mark.animate(
        [
          { transform: 'translate(0, 0) scale(1)' },
          { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
        ],
        { duration: fly, delay: hold, easing: EASE_MORPH, fill: 'forwards' }
      );

      // 3. The backdrop clears as the mark lands; the page forms beneath.
      overlay.animate([{ backgroundColor: 'rgba(255,255,255,1)' }, { backgroundColor: 'rgba(255,255,255,0)' }], {
        duration: fly * 0.7,
        delay: hold + fly * 0.3,
        easing: 'ease-out',
        fill: 'forwards',
      });

      flight.finished.then(close, close);
      // Animations do not advance when the browser is not painting: the page
      // must never stay locked behind a skipped intro.
      window.setTimeout(close, hold + fly + 400);
    },
    [close, onPhaseChange]
  );

  // Lock the page behind the intro, start the video, focus "Skip intro".
  useEffect(() => {
    document.documentElement.classList.add('landing-locked');
    const video = videoRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (mode === 'auto' && reduce) {
      // Reduced motion: no cinematic entry, the landing page is the start.
      close();
      return;
    }

    skipRef.current?.focus({ preventScroll: true });
    if (video && !reduce) {
      video.muted = mode === 'auto';
      video.currentTime = 0;
      video.play().then(
        () => setPlaying(true),
        () => setBlocked(true)
      );
    } else {
      setBlocked(true);
    }

    return () => document.documentElement.classList.remove('landing-locked');
  }, [mode, close]);

  // Escape skips, as the visible "Skip intro" does.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') leave('skip');
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [leave]);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(
        () => {
          setPlaying(true);
          setBlocked(false);
        },
        () => setBlocked(true)
      );
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
  }

  const progress = time.duration > 0 ? time.current / time.duration : 0;

  return (
    <div
      ref={overlayRef}
      className="intro"
      data-mode={mode}
      data-leaving={leaving || undefined}
      role="dialog"
      aria-modal="true"
      aria-label="CampusHire introduction video"
    >
      <video
        ref={videoRef}
        className="intro-video"
        src={INTRO_VIDEO.src}
        poster={INTRO_VIDEO.poster}
        playsInline
        muted={muted}
        preload="auto"
        onTimeUpdate={(e) =>
          setTime({
            current: e.currentTarget.currentTime,
            duration: e.currentTarget.duration || 0,
          })
        }
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => leave('ended')}
        aria-label="CampusHire promo: sign up, build one profile, find eligible drives, apply and track every round."
      />

      <button
        type="button"
        className="intro-skip-top"
        hidden={leaving}
        onClick={() => leave('skip')}
      >
        Skip to site <ArrowRight size={16} aria-hidden />
      </button>

      {/* Portrait screens letterbox the video; the story is spelled out here. */}
      <p className="intro-caption">
        <strong>One platform for campus placements.</strong>
        <span className="intro-caption-detail">
          Sign up, build one verified profile, see the drives you are eligible
          for, apply once and track every round.
        </span>
      </p>

      <div className="intro-title" aria-hidden>
        <span className="intro-title-name">CampusHire</span>
        <span className="intro-title-line">The connected placement ecosystem.</span>
      </div>

      {/* The Oxford mark the video's logo becomes; flies to the navbar. */}
      <div ref={markRef} className="intro-mark" aria-hidden>
        <span className="brand-dot" />
        <span>CampusHire</span>
      </div>

      {blocked && !leaving && (
        <button type="button" className="intro-start" onClick={togglePlay}>
          <Play size={18} aria-hidden /> Play introduction
        </button>
      )}

      <div className="intro-controls" hidden={leaving}>
        <div className="intro-time" aria-hidden>
          <span>{formatTime(time.current)}</span>
          <span className="intro-track">
            <span
              className="intro-track-fill"
              style={{ transform: `scaleX(${progress})` }}
            />
          </span>
          <span>{formatTime(time.duration || 32)}</span>
        </div>
        <div className="intro-buttons">
          <button type="button" className="intro-btn" onClick={togglePlay}>
            {playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="intro-btn"
            onClick={toggleMute}
            aria-pressed={!muted}
          >
            {muted ? <VolumeX size={14} aria-hidden /> : <Volume2 size={14} aria-hidden />}
            {muted ? 'Sound off' : 'Sound on'}
          </button>
          <button
            ref={skipRef}
            type="button"
            className="intro-btn intro-skip"
            onClick={() => leave('skip')}
          >
            Skip intro <ArrowRight size={14} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

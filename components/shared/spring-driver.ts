import { stepSpring, springSettled, type SpringConfig, type SpringState } from './dock-geometry';

/**
 * One requestAnimationFrame spring for one value. It writes through `onFrame`
 * (straight to element styles), never through React state, so a spring frame
 * costs no re-render. Retargeting keeps the live value and velocity.
 */
export interface SpringDriver {
  /** Glide to `target` (or jump, under reduced motion). */
  set(target: number): void;
  /** Move instantly and stop: first reveal, reduced motion, measurement. */
  jump(value: number): void;
  get(): number;
  target(): number;
  stop(): void;
}

export function createSpringDriver(
  config: SpringConfig,
  initial: number,
  onFrame: (value: number) => void,
  reducedMotion: () => boolean = () => false
): SpringDriver {
  let state: SpringState = { value: initial, velocity: 0 };
  let goal = initial;
  let raf = 0;
  let last = 0;

  const tick = (now: number) => {
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    state = stepSpring(state, goal, config, dt);
    if (springSettled(state, goal)) {
      state = { value: goal, velocity: 0 };
      onFrame(goal);
      raf = 0;
      last = 0;
      return;
    }
    onFrame(state.value);
    raf = requestAnimationFrame(tick);
  };

  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const jump = (value: number) => {
    stop();
    state = { value, velocity: 0 };
    goal = value;
    onFrame(value);
  };

  return {
    set(target) {
      if (reducedMotion()) return jump(target);
      goal = target;
      if (!raf) raf = requestAnimationFrame(tick);
    },
    jump,
    get: () => state.value,
    target: () => goal,
    stop,
  };
}

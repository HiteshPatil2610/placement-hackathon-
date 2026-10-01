/**
 * Concentric Dock & Aperture — one contract for the sidebar's geometry and
 * motion (context/ui-context.md §1.4a). CSS and JS both read these values;
 * nothing here touches the DOM, so the formulas are unit-tested directly.
 */

export const DOCK = {
  /** Rail widths (the main canvas starts where the rail ends). */
  collapsedWidth: 56,
  expandedWidth: 260,
  /** The black bezel around the canvas, and the canvas corner radius. */
  bezel: 10,
  canvasRadius: 18,
  /** Every dock trigger — top, nav items, account — is one 36px target. */
  trigger: 36,
  triggerRadius: 12,
  /** Clearance above the top trigger and below the account trigger. */
  endpointPad: 19,
  /** The floating label capsule: one rigid size for every label in a role. */
  capsuleHeight: 34,
  /** Fallback width until the role's labels are measured. */
  capsuleWidth: 208,
  /** Text inset on each side (clear of the rounded ends) and the 1px border. */
  capsulePaddingX: 16,
  capsuleBorder: 1,
  /** Smallest gap kept between the capsule and the viewport's right edge. */
  capsuleRightClearance: 16,
} as const;

/** A true capsule: fully rounded ends, radius = half its height (17px). */
export const CAPSULE_RADIUS = DOCK.capsuleHeight / 2;

/** The capsule's fixed left edge: just inside the canvas, one bezel in. */
export const CAPSULE_LEFT = DOCK.collapsedWidth + DOCK.bezel;

/** Top and bottom endpoint boxes: 19 + 36 = 55 tall; footer 19 + 36 + 19. */
export const ENDPOINT_BOX = DOCK.endpointPad + DOCK.trigger;
export const FOOTER_HEIGHT = DOCK.endpointPad * 2 + DOCK.trigger;

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

/** Exact physics from the design reference — never a duration tween. */
export const SIDEBAR_SPRING: SpringConfig = { stiffness: 350, damping: 34, mass: 0.8 };
export const CAPSULE_SPRING: SpringConfig = { stiffness: 440, damping: 32, mass: 0.55 };
export const CROSS_FADE_MS = 160;
/** Crossing a group separator must not flicker the capsule. */
export const HIDE_GRACE_MS = 80;

/** The capsule top that centres it on a trigger. */
export function capsuleTopFor(rect: { top: number; height: number }): number {
  return rect.top + rect.height / 2 - DOCK.capsuleHeight / 2;
}

/** Endpoint trigger centres for a viewport of height `h`. */
export function endpointCentres(h: number): { top: number; bottom: number } {
  const half = DOCK.trigger / 2;
  return { top: DOCK.endpointPad + half, bottom: h - DOCK.endpointPad - half };
}

/**
 * The aperture invariant: the label track moves by the exact negative of the
 * capsule's live top, so a label at viewport row `itemTop` stays put while the
 * window glides over it.
 */
export function trackOffset(capsuleTop: number): number {
  return -capsuleTop;
}

/** Where a track row at `itemTop` appears in the viewport. Always `itemTop`. */
export function visibleRowTop(capsuleTop: number, itemTop: number): number {
  return capsuleTop + trackOffset(capsuleTop) + itemTop;
}

/** A middle row is shown only while its trigger's centre is in the scroller. */
export function centreInside(
  rect: { top: number; height: number },
  viewport: { top: number; bottom: number }
): boolean {
  const centre = rect.top + rect.height / 2;
  return centre >= viewport.top && centre <= viewport.bottom;
}

/**
 * A role's fixed capsule width: its longest label, measured in the real font,
 * plus the side padding and border. Computed once per role and then held for
 * every label in that role's dock — never resized per hover.
 */
export function capsuleWidthFor(labelWidths: number[]): number {
  if (labelWidths.length === 0) return DOCK.capsuleWidth;
  const longest = Math.max(...labelWidths);
  return Math.ceil(longest) + 2 * DOCK.capsulePaddingX + 2 * DOCK.capsuleBorder;
}

/** The capsule needs its full fixed width; on narrower viewports it is off. */
export function capsuleFits(viewportWidth: number, capsuleWidth: number = DOCK.capsuleWidth): boolean {
  return viewportWidth >= CAPSULE_LEFT + capsuleWidth + DOCK.capsuleRightClearance;
}

export interface SpringState {
  value: number;
  velocity: number;
}

/** Fixed internal step, so the result doesn't depend on the frame rate. */
const STEP = 1 / 240;
/** A long stall (background tab) is not replayed as one huge jump. */
const MAX_FRAME = 1 / 15;

/**
 * Advance a damped spring towards `target` by `dt` seconds with
 * semi-implicit Euler in fixed substeps. Deterministic for a given dt and
 * keeps velocity across retargets, so rapid moves stay continuous.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  config: SpringConfig,
  dt: number
): SpringState {
  let { value, velocity } = state;
  let remaining = Math.min(Math.max(dt, 0), MAX_FRAME);
  while (remaining > 0) {
    const h = Math.min(STEP, remaining);
    const force = -config.stiffness * (value - target) - config.damping * velocity;
    velocity += (force / config.mass) * h;
    value += velocity * h;
    remaining -= h;
  }
  return { value, velocity };
}

/** At rest: within a hundredth of a pixel and barely moving. */
export function springSettled(state: SpringState, target: number): boolean {
  return Math.abs(state.value - target) < 0.01 && Math.abs(state.velocity) < 0.01;
}

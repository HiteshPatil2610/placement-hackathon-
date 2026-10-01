import { describe, expect, it } from 'vitest';
import {
  CAPSULE_LEFT,
  CAPSULE_RADIUS,
  CAPSULE_SPRING,
  DOCK,
  FOOTER_HEIGHT,
  SIDEBAR_SPRING,
  capsuleFits,
  capsuleWidthFor,
  capsuleTopFor,
  centreInside,
  endpointCentres,
  springSettled,
  stepSpring,
  trackOffset,
  visibleRowTop,
} from '../dock-geometry';

describe('dock geometry contract', () => {
  it('makes the label a true capsule: radius is half its height', () => {
    expect(CAPSULE_RADIUS).toBe(DOCK.capsuleHeight / 2);
    expect(CAPSULE_RADIUS).toBe(17);
    expect(CAPSULE_LEFT).toBe(66);
  });

  it('puts the endpoint centres at 37px and H − 37px', () => {
    expect(endpointCentres(900)).toEqual({ top: 37, bottom: 863 });
    expect(FOOTER_HEIGHT).toBe(74);
  });

  it('places the endpoint capsules at 20px and H − 54px', () => {
    const h = 900;
    const { top, bottom } = endpointCentres(h);
    expect(capsuleTopFor({ top: top - 18, height: 36 })).toBe(20);
    expect(capsuleTopFor({ top: bottom - 18, height: 36 })).toBe(h - 54);
  });

  it('keeps every label row exactly still wherever the capsule is', () => {
    for (const capsuleTop of [0, 20, 133.37, 512.5, 846]) {
      expect(capsuleTop + trackOffset(capsuleTop)).toBeCloseTo(0, 10);
      expect(visibleRowTop(capsuleTop, 211.25)).toBeCloseTo(211.25, 10);
    }
  });

  it('shows a middle row only while its trigger centre is inside the scroller', () => {
    const viewport = { top: 70, bottom: 500 };
    expect(centreInside({ top: 100, height: 36 }, viewport)).toBe(true);
    expect(centreInside({ top: 40, height: 36 }, viewport)).toBe(false);
    expect(centreInside({ top: 490, height: 36 }, viewport)).toBe(false);
  });

  it("sizes a role's capsule to its longest label plus padding and border", () => {
    // Longest of three labels is 120.2px: ceil + 2 × 16 padding + 2 × 1 border.
    expect(capsuleWidthFor([64.5, 120.2, 98])).toBe(121 + 32 + 2);
    expect(capsuleWidthFor([])).toBe(DOCK.capsuleWidth);
  });

  it('turns the capsule off when the viewport cannot hold its fixed width', () => {
    expect(capsuleFits(300, 160)).toBe(true);
    expect(capsuleFits(230, 160)).toBe(false);
    expect(capsuleFits(1280)).toBe(true);
    expect(capsuleFits(CAPSULE_LEFT + DOCK.capsuleWidth + DOCK.capsuleRightClearance)).toBe(true);
    expect(capsuleFits(280)).toBe(false);
  });
});

describe('spring physics', () => {
  it('uses the exact reference parameters', () => {
    expect(SIDEBAR_SPRING).toEqual({ stiffness: 350, damping: 34, mass: 0.8 });
    expect(CAPSULE_SPRING).toEqual({ stiffness: 440, damping: 32, mass: 0.55 });
  });

  it('settles on the target and is frame-rate independent', () => {
    const run = (fps: number) => {
      let state = { value: 0, velocity: 0 };
      for (let t = 0; t < 1.5; t += 1 / fps) state = stepSpring(state, 204, SIDEBAR_SPRING, 1 / fps);
      return state;
    };
    const at60 = run(60);
    const at144 = run(144);
    expect(springSettled(at60, 204)).toBe(true);
    expect(at60.value).toBeCloseTo(at144.value, 2);
  });

  it('keeps velocity when retargeted mid-flight', () => {
    let state = { value: 0, velocity: 0 };
    for (let i = 0; i < 6; i++) state = stepSpring(state, 300, CAPSULE_SPRING, 1 / 60);
    const before = state.velocity;
    state = stepSpring(state, 100, CAPSULE_SPRING, 1 / 240);
    expect(before).toBeGreaterThan(0);
    expect(state.velocity).toBeGreaterThan(0);
  });

  it('clamps a stalled frame instead of jumping past the target', () => {
    const state = stepSpring({ value: 0, velocity: 0 }, 100, CAPSULE_SPRING, 5);
    expect(Number.isFinite(state.value)).toBe(true);
    expect(state.value).toBeLessThan(150);
  });
});

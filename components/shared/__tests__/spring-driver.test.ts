import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CAPSULE_SPRING, trackOffset } from '../dock-geometry';
import { createSpringDriver } from '../spring-driver';

/** A manual frame clock: each `advance` runs one rAF tick at +ms. */
let callbacks: FrameRequestCallback[] = [];
let now = 0;
function advance(ms: number, frames = 1) {
  for (let i = 0; i < frames; i++) {
    now += ms;
    const run = callbacks;
    callbacks = [];
    run.forEach((cb) => cb(now));
  }
}

beforeEach(() => {
  callbacks = [];
  now = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    callbacks.push(cb);
    return callbacks.length;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {
    callbacks = [];
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('spring driver', () => {
  it('drives both writes from one value, so the aperture cancels every frame', () => {
    const sums: number[] = [];
    const driver = createSpringDriver(CAPSULE_SPRING, 20, (top) => sums.push(top + trackOffset(top)));
    driver.set(400);
    advance(16, 60);
    expect(sums.length).toBeGreaterThan(5);
    expect(sums.every((sum) => sum === 0)).toBe(true);
    expect(driver.get()).toBe(400);
  });

  it('retargets mid-flight from the live position, without a restart', () => {
    const values: number[] = [];
    const driver = createSpringDriver(CAPSULE_SPRING, 0, (v) => values.push(v));
    driver.set(300);
    advance(16, 5);
    const mid = driver.get();
    driver.set(100);
    advance(16, 1);
    expect(mid).toBeGreaterThan(0);
    // Continuity: the next frame starts from where it was, not from 0 or 300.
    expect(Math.abs(values.at(-1)! - mid)).toBeLessThan(60);
    advance(16, 120);
    expect(driver.get()).toBe(100);
  });

  it('runs one loop per value, however often it is retargeted', () => {
    const driver = createSpringDriver(CAPSULE_SPRING, 0, () => {});
    driver.set(50);
    driver.set(80);
    driver.set(120);
    expect(callbacks).toHaveLength(1);
  });

  it('jumps without animating under reduced motion', () => {
    const values: number[] = [];
    const driver = createSpringDriver(CAPSULE_SPRING, 0, (v) => values.push(v), () => true);
    driver.set(250);
    expect(values).toEqual([250]);
    expect(callbacks).toHaveLength(0);
  });

  it('stops cleanly', () => {
    const driver = createSpringDriver(CAPSULE_SPRING, 0, () => {});
    driver.set(200);
    driver.stop();
    expect(callbacks).toHaveLength(0);
  });
});

/**
 * Layout glide for the signed-in page area.
 *
 * When something the user does changes the layout — the sidebar opening or
 * closing, a filter or search changing a list, a section expanding, the window
 * being resized — the blocks that move glide to their new place instead of
 * jumping there.
 *
 * How: every tracked block's layout position is remembered. When it changes,
 * the block is offset (CSS `translate`, which composes with any `transform`
 * the block already has) so it still appears where it was, and that offset
 * springs back to zero. During a continuous change (the sidebar's width
 * spring) this runs every frame, so blocks follow smoothly, and a sudden
 * re-flow — a grid dropping from three columns to two — becomes a glide.
 *
 * A re-flow that would make blocks cross or overlap — a block jumping to
 * another row *and* column, or changing size by a lot — doesn't slide: the
 * whole group it belongs to (its siblings) settles at once and fades in, so
 * a card never sweeps across its neighbours or sits on top of one at its new
 * size. Plain shifts (content above grows, a list filters, the sidebar's
 * spring nudging widths frame by frame) still glide.
 *
 * Only changes that follow a user action (pointer, key, input, resize) glide.
 * Anything else — first paint, a route's new content, images or fonts
 * arriving — is just re-measured, so nothing animates on load. Reduced motion
 * turns it off entirely. Nothing runs while the page is idle: two observers
 * wait, and the frame loop stops as soon as every block has settled.
 */

/** The blocks that glide: cards, tiles, list and table rows. Opt others in with `data-glide`. */
export const GLIDE_SELECTOR = [
  '.card',
  '.kpi-card',
  '.dash-stat-card',
  '.metric-card',
  '.drive-card',
  '.semester-card',
  '.entry-card',
  '.student-id-card',
  '.list-row',
  '.dash-list-item',
  '.activity-item',
  '.attn-item',
  '.table-wrap',
  'tbody > tr',
  '[data-glide]',
].join(', ');

/** A change counts as user-caused for this long after the last interaction. */
const INTENT_MS = 700;
/** Upper bound on tracked blocks; only the ones near the viewport animate. */
const MAX_TRACKED = 800;
/** Tables with more rows than this glide as a whole, not row by row. */
const MAX_GLIDING_ROWS = 150;
/** Upper bound on elements inspected when looking for wrapping rows and grids. */
const MAX_SCANNED = 5000;
/** Non-user changes are re-measured once things go quiet, not on every mutation. */
const IDLE_SNAPSHOT_MS = 150;
/**
 * Blocks that appear after an action fade in. More than this many at once is
 * a whole new page (a route change), which never animates in.
 */
const MAX_FADE_IN = 60;

/**
 * Items of a wrapping flex row or a grid jump when space changes — a button
 * group dropping under a heading, a card grid losing a column — so they are
 * tracked as well, wherever they are.
 */
function arrangesItems(el: Element): boolean {
  const style = getComputedStyle(el);
  if (style.display === 'grid' || style.display === 'inline-grid') return true;
  return (style.display === 'flex' || style.display === 'inline-flex') && style.flexWrap !== 'nowrap';
}
/** A size change bigger than this (px, or this share of the size) is a re-flow, not a glide. */
const REFLOW_SIZE_PX = 24;
const REFLOW_SIZE_SHARE = 0.12;
/** How long a re-flowed group takes to fade in at its new place. */
const REFLOW_FADE_MS = 220;
/** Critically damped return spring (stiffness k, damping 2√k). */
const STIFFNESS = 260;
const DAMPING = 2 * Math.sqrt(STIFFNESS);

interface Block {
  /** Layout position (without any glide offset) in scroll-content coordinates. */
  x: number;
  y: number;
  /** Layout size, to tell a re-flow (size jump) from a plain move. */
  w: number;
  h: number;
  /** Current glide offset and its velocity. */
  ox: number;
  oy: number;
  vx: number;
  vy: number;
}

export function createLayoutGlide(scroller: HTMLElement): () => void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const blocks = new WeakMap<HTMLElement, Block>();
  let tracked: HTMLElement[] = [];
  let listDirty = true;
  let lastIntent = 0;
  let raf = 0;
  let lastTime = 0;
  let quietFrames = 0;

  const markIntent = () => {
    lastIntent = performance.now();
  };
  const hasIntent = () => performance.now() - lastIntent < INTENT_MS;

  /** Each tracked block's nearest tracked ancestor (it carries the block along). */
  const parentOf = new Map<HTMLElement, HTMLElement>();


  function collect() {
    const wanted = new Set<Element>(scroller.querySelectorAll(GLIDE_SELECTOR));
    const all = scroller.querySelectorAll('*');
    const scan = Math.min(all.length, MAX_SCANNED);
    for (let i = 0; i < scan; i++) {
      const el = all[i];
      if (el.childElementCount > 1 && el instanceof HTMLElement && arrangesItems(el)) {
        for (const child of el.children) wanted.add(child);
      }
    }
    // A long table's rows move as one block (its wrapper still glides):
    // gliding hundreds of rows, most of them off screen, cost more than it
    // showed (UI audit F19 — measured at 390px with 600 rows).
    for (const body of scroller.querySelectorAll('tbody')) {
      if (body.childElementCount > MAX_GLIDING_ROWS) {
        for (const row of body.children) wanted.delete(row);
      }
    }
    // Document order (parents before children), HTML only, minus opt-outs.
    const ordered: HTMLElement[] = [];
    for (let i = 0; i < all.length && ordered.length < MAX_TRACKED; i++) {
      const el = all[i];
      if (wanted.has(el) && el instanceof HTMLElement && !el.closest('[data-no-glide]')) ordered.push(el);
    }
    tracked = ordered;
    const set = new Set(tracked);
    parentOf.clear();
    for (const el of tracked) {
      for (let node = el.parentElement; node && node !== scroller; node = node.parentElement) {
        if (set.has(node)) {
          parentOf.set(el, node);
          break;
        }
      }
    }
    listDirty = false;
  }

  /**
   * Layout position from the offset chain: unaffected by scrolling (the page's
   * or a table's) and by transforms (the glide's own offsets, a dialog's zoom),
   * so only real layout changes register as movement.
   */
  function layoutPosition(el: HTMLElement): [number, number] {
    let x = 0;
    let y = 0;
    for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null) {
      x += node.offsetLeft;
      y += node.offsetTop;
    }
    return [x, y];
  }

  /**
   * Read every block's layout position; when `animate`, turn any change into
   * an offset that keeps the block where it appeared. Returns whether any
   * block is still moving.
   */
  function measure(animate: boolean, dt: number): boolean {
    if (listDirty) collect();
    const [baseX, baseY] = layoutPosition(scroller);
    const top = scroller.scrollTop;
    const view = scroller.clientHeight;
    let moving = false;
    /** This frame's layout movement per block, so nested blocks move once. */
    const moved = new Map<HTMLElement, [number, number]>();

    // Pass 1: where every block is now, and which groups re-flow. A group is
    // the set of siblings under one parent (a grid, a wrapping row, a tbody).
    const now = new Map<HTMLElement, { x: number; y: number; w: number; h: number }>();
    const reflowGroups = new Set<Element>();
    const rawMove = new Map<HTMLElement, [number, number]>();
    for (const el of tracked) {
      if (!el.isConnected || (!el.offsetParent && getComputedStyle(el).position !== 'fixed')) continue;
      const [px, py] = layoutPosition(el);
      const pos = { x: px - baseX, y: py - baseY, w: el.offsetWidth, h: el.offsetHeight };
      now.set(el, pos);
      const block = blocks.get(el);
      if (!animate || !block) continue;
      const dx = pos.x - block.x;
      const dy = pos.y - block.y;
      rawMove.set(el, [dx, dy]);
      const parent = parentOf.get(el);
      const [cx, cy] = (parent && rawMove.get(parent)) || [0, 0];
      const ownX = dx - cx;
      const ownY = dy - cy;
      const w = Math.min(pos.w, block.w) || 1;
      const h = Math.min(pos.h, block.h) || 1;
      const sizeJump =
        Math.abs(pos.w - block.w) > Math.max(REFLOW_SIZE_PX, block.w * REFLOW_SIZE_SHARE) ||
        Math.abs(pos.h - block.h) > Math.max(REFLOW_SIZE_PX, block.h * REFLOW_SIZE_SHARE);
      // Jumped to another row and another column: it would cut across others.
      const wrapped = Math.abs(ownX) > w * 0.5 && Math.abs(ownY) > h * 0.5;
      if ((sizeJump || wrapped) && el.parentElement) reflowGroups.add(el.parentElement);
    }

    const writes: [HTMLElement, string][] = [];
    const appeared: HTMLElement[] = [];
    const refaded: HTMLElement[] = [];
    // Document order: a block's tracked ancestor is handled before it.
    for (const el of tracked) {
      const pos = now.get(el);
      // Detached or `display: none` (no offset parent, unless fixed).
      if (!pos) continue;
      const { x, y } = pos;
      const block = blocks.get(el);

      if (!block) {
        blocks.set(el, { x, y, w: pos.w, h: pos.h, ox: 0, oy: 0, vx: 0, vy: 0 });
        moved.set(el, [0, 0]);
        // A block the user's action just brought in fades in — unless its
        // tracked parent is new too (that one fades, carrying it).
        const parent = parentOf.get(el);
        if (animate && !(parent && appeared.includes(parent))) appeared.push(el);
        continue;
      }

      const dx = x - block.x;
      const dy = y - block.y;
      const resized = Math.abs(pos.w - block.w) > 0.5 || Math.abs(pos.h - block.h) > 0.5;
      block.x = x;
      block.y = y;
      block.w = pos.w;
      block.h = pos.h;
      moved.set(el, [dx, dy]);
      // A tracked ancestor that moved already carries this block along.
      const parent = parentOf.get(el);
      const [carriedX, carriedY] = (parent && moved.get(parent)) || [0, 0];
      const ownX = dx - carriedX;
      const ownY = dy - carriedY;
      const shifted = Math.abs(ownX) > 0.5 || Math.abs(ownY) > 0.5;

      // Far outside the viewport nobody sees it move: settle at once.
      const near = y + el.offsetHeight > top - view && y < top + view * 2;
      if (animate && near && el.parentElement && reflowGroups.has(el.parentElement) && (shifted || resized || block.ox || block.oy)) {
        // Its group re-flows: settle in the new place and fade in, rather than
        // slide across (or sit on top of) a neighbour.
        block.ox = block.oy = block.vx = block.vy = 0;
        writes.push([el, '']);
        if (!(parent && refaded.includes(parent))) refaded.push(el);
        continue;
      }
      if (animate && near && shifted) {
        // Keep the block where it was on screen…
        block.ox -= ownX;
        block.oy -= ownY;
      } else if (!animate || !near) {
        block.ox = block.oy = block.vx = block.vy = 0;
      }

      // …then spring the offset back to zero.
      if (block.ox !== 0 || block.oy !== 0) {
        if (dt > 0) {
          block.vx += (-STIFFNESS * block.ox - DAMPING * block.vx) * dt;
          block.vy += (-STIFFNESS * block.oy - DAMPING * block.vy) * dt;
          block.ox += block.vx * dt;
          block.oy += block.vy * dt;
        }
        const settled =
          Math.abs(block.ox) < 0.3 && Math.abs(block.oy) < 0.3 && Math.abs(block.vx) < 2 && Math.abs(block.vy) < 2;
        if (settled) {
          block.ox = block.oy = block.vx = block.vy = 0;
          writes.push([el, '']);
        } else {
          moving = true;
          writes.push([el, `${block.ox.toFixed(2)}px ${block.oy.toFixed(2)}px`]);
        }
      } else if (el.style.translate) {
        writes.push([el, '']);
      }
    }

    for (const [el, value] of writes) el.style.translate = value;
    if (appeared.length > 0 && appeared.length <= MAX_FADE_IN) {
      for (const el of appeared) {
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      }
    }
    if (refaded.length > 0 && refaded.length <= MAX_FADE_IN) {
      for (const el of refaded) {
        el.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: REFLOW_FADE_MS, easing: 'ease-out' });
      }
    }
    return moving;
  }

  function frame(now: number) {
    // Long gaps (a background tab) must not fling blocks: cap the step.
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 1 / 30) : 1 / 60;
    lastTime = now;
    const moving = measure(true, dt);
    // Keep watching a few frames after the last movement: a continuous change
    // (the sidebar's spring) keeps re-flowing the page between observer calls.
    quietFrames = moving ? 0 : quietFrames + 1;
    if (moving || quietFrames < 4) {
      raf = requestAnimationFrame(frame);
    } else {
      raf = 0;
      lastTime = 0;
    }
  }

  let idleTimer = 0;

  /** The layout may have changed: glide if the user caused it, else re-measure. */
  function onChange() {
    if (reduce.matches) return;
    if (raf) return; // already following every frame
    if (hasIntent()) {
      window.clearTimeout(idleTimer);
      // Observer callbacks run before the browser paints: offset the moved
      // blocks now, so the new layout never shows for a frame first.
      measure(true, 0);
      quietFrames = 0;
      raf = requestAnimationFrame(frame);
    } else {
      // Not the user's doing (data arriving, an image loading): just record the
      // new positions as the starting point for the next glide, once quiet.
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (!raf) measure(false, 0);
      }, IDLE_SNAPSHOT_MS);
    }
  }

  const resizeObserver = new ResizeObserver(onChange);
  const content = scroller.firstElementChild instanceof HTMLElement ? scroller.firstElementChild : scroller;
  resizeObserver.observe(scroller);
  if (content !== scroller) resizeObserver.observe(content);

  const mutationObserver = new MutationObserver((records) => {
    if (records.some((r) => r.type === 'childList')) listDirty = true;
    onChange();
  });
  // `style` is deliberately not watched: the glide itself writes it.
  mutationObserver.observe(scroller, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'hidden', 'open', 'aria-expanded', 'data-state', 'data-open'],
  });

  const onResize = () => {
    markIntent();
    onChange();
  };

  // Reduced motion switched on mid-glide: stop now and put every block in
  // its final place (UI audit F19). Switched off: start from where things are.
  const onReduceChange = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    lastTime = 0;
    for (const el of tracked) {
      const block = blocks.get(el);
      if (block) block.ox = block.oy = block.vx = block.vy = 0;
      if (el.style.translate) el.style.translate = '';
    }
    if (!reduce.matches) measure(false, 0);
  };
  reduce.addEventListener('change', onReduceChange);
  window.addEventListener('pointerdown', markIntent, true);
  window.addEventListener('keydown', markIntent, true);
  window.addEventListener('input', markIntent, true);
  window.addEventListener('change', markIntent, true);
  window.addEventListener('resize', onResize);

  // Starting positions, after the first paint.
  const first = requestAnimationFrame(() => measure(false, 0));

  return () => {
    cancelAnimationFrame(first);
    window.clearTimeout(idleTimer);
    if (raf) cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    mutationObserver.disconnect();
    window.removeEventListener('pointerdown', markIntent, true);
    window.removeEventListener('keydown', markIntent, true);
    window.removeEventListener('input', markIntent, true);
    window.removeEventListener('change', markIntent, true);
    window.removeEventListener('resize', onResize);
    reduce.removeEventListener('change', onReduceChange);
    for (const el of tracked) el.style.translate = '';
  };
}

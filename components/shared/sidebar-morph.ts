import { DOCK } from './dock-geometry';

/**
 * The sidebar's open / close morph (ui-context.md §1.4a, "Mode change").
 *
 * The dock and the expanded sidebar are two layers. Instead of only
 * cross-fading them, every element both layers share — the brand dot, each
 * nav item's icon, the account avatar — glides from where it sits in the old
 * layer to where it sits in the new one, resizing as it goes, while the
 * expanded layer's text (labels, group titles, name) fades in as the rail
 * opens or out as it closes.
 *
 * It is driven by the width spring itself (`frame(width)` on every spring
 * frame), so the motion keeps the owner-specified spring physics exactly and
 * overshoots with it. Shared elements carry `data-morph="<key>"` and
 * `data-morph-size` (their artwork size in px); expanded-only text carries
 * `data-morph-fade`.
 */
export interface SidebarMorph {
  /** Apply the frame for this rail width; returns true once the morph is done. */
  frame(width: number): boolean;
  /** Stop and clear every inline style. */
  end(): void;
}

const SPAN = DOCK.expandedWidth - DOCK.collapsedWidth;
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

interface Pair {
  el: HTMLElement;
  dx: number;
  dy: number;
  /** Starting scale: the source artwork's size over the destination's. */
  s0: number;
}

export function startSidebarMorph(source: HTMLElement, dest: HTMLElement, expanding: boolean): SidebarMorph {
  const pairs: Pair[] = [];
  for (const el of dest.querySelectorAll<HTMLElement>('[data-morph]')) {
    const key = el.dataset.morph!;
    const from = source.querySelector<HTMLElement>(`[data-morph="${CSS.escape(key)}"]`);
    if (!from) continue;
    const a = from.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (!a.width || !b.width) continue;
    const s0 = Number(from.dataset.morphSize) / Number(el.dataset.morphSize) || 1;
    pairs.push({
      el,
      dx: a.left + a.width / 2 - (b.left + b.width / 2),
      dy: a.top + a.height / 2 - (b.top + b.height / 2),
      s0,
    });
  }
  const fades = expanding ? Array.from(dest.querySelectorAll<HTMLElement>('[data-morph-fade]')) : [];
  const finalWidth = expanding ? DOCK.expandedWidth : DOCK.collapsedWidth;

  source.classList.add('morph-source');
  dest.classList.add('morph-dest');

  const end = () => {
    source.classList.remove('morph-source');
    dest.classList.remove('morph-dest');
    source.style.opacity = '';
    for (const { el } of pairs) {
      el.style.translate = '';
      el.style.scale = '';
    }
    for (const el of fades) el.style.opacity = '';
  };

  return {
    frame(width) {
      // 0 at the old width, 1 at the new one; past 1 while the spring overshoots.
      const t = expanding ? (width - DOCK.collapsedWidth) / SPAN : (DOCK.expandedWidth - width) / SPAN;
      const rest = 1 - t;
      for (const { el, dx, dy, s0 } of pairs) {
        el.style.translate = `${(dx * rest).toFixed(2)}px ${(dy * rest).toFixed(2)}px`;
        el.style.scale = (1 + (s0 - 1) * rest).toFixed(4);
      }
      if (expanding) {
        // The dock's own icons are drawn by the gliding copies.
        source.style.opacity = '0';
        const fade = clamp01((t - 0.35) / 0.65).toFixed(3);
        for (const el of fades) el.style.opacity = fade;
      } else {
        // Labels fade out quickly while the icons glide home.
        source.style.opacity = clamp01(1 - t * 1.8).toFixed(3);
      }
      if (width === finalWidth) {
        end();
        return true;
      }
      return false;
    },
    end,
  };
}

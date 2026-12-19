import type { Rect, Target } from "../model";
import { candidate, describeElement, hierarchy, pageHit, rendered, sampleArea } from "./index";

export type FrozenTargets = {
  trails: Target[][];
  at(x: number, y: number): Target[];
  area(rect: Rect): Target;
};

export function snapshot(priority?: Element): FrozenTargets {
  const { scrollX, scrollY, innerWidth, innerHeight } = window;
  const view = { scrollX, scrollY, innerWidth, innerHeight };
  const trails: Target[][] = [];
  const saved = new Map<Element, Target>();
  const start = performance.now();
  function capture(element: Element) {
    let target = saved.get(element);
    if (!target) {
      // Bound Finder searches across the frame. Unique, safe IDs still work afterwards.
      target = describeElement(element, saved.size < 32 && performance.now() - start < 10 ? 6 : 0);
      saved.set(element, target);
    }
    return target;
  }

  // Capture the actual hover hit first, even on deeply scrolled pages where
  // the walk may run out of time before it reaches the open menu.
  const hovered = priority?.matches(":hover:not(body,html)") ? candidate(priority) : null;
  const first = hovered && rendered(hovered) ? hierarchy(hovered).slice(0, 32).map(capture) : [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
  let probes = 0;
  for (let i = 0; i < 6000 && probes < 384 && saved.size < 512; i++) {
    if (probes >= 8 && performance.now() - start > 40) break;
    const el = walker.nextNode() as Element | null;
    if (!el) break;
    const box = el.getBoundingClientRect();
    const left = Math.max(0, box.left),
      right = Math.min(innerWidth, box.right);
    const top = Math.max(0, box.top),
      bottom = Math.min(innerHeight, box.bottom);
    if (left >= right || top >= bottom || candidate(el) !== el || !rendered(el)) continue;
    // Confirm paint order through the extension before the page can change.
    probes++;
    const hit = pageHit((left + right) / 2, (top + bottom) / 2);
    if (!hit || !el.contains(hit)) continue;
    const path = hierarchy(el);
    if (path.length && path.length <= 32) trails.push(el === hovered ? first : path.map(capture));
  }

  // Children precede containers. Neither lookup needs live elements or layout.
  saved.clear();
  trails.reverse();
  if (first.length && !trails.includes(first)) trails.unshift(first);
  function at(x: number, y: number) {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return [];
    return (
      trails.find((trail) => {
        const rect = trail[0]!.rect;
        return (
          x + scrollX >= rect.x &&
          x + scrollX < rect.x + rect.width &&
          y + scrollY >= rect.y &&
          y + scrollY < rect.y + rect.height
        );
      }) ?? []
    );
  }
  return {
    // Start keyboard traversal on the hovered control without putting a
    // hovered container in front of its children during pointer hit testing.
    trails: first.length ? [first, ...trails.filter((t) => t !== first)] : trails,
    at,
    area: (rect) =>
      sampleArea(
        rect,
        view,
        (x, y) => at(x, y)[0],
        (hit) => hit.selector,
      ),
  };
}

import type { Rect, Target } from "../model";
import { candidate, describeElement, hierarchy, rendered } from "./index";

export type FrozenTargets = {
  trails: Target[][];
  at(x: number, y: number): Target[];
  area(rect: Rect): Target;
};

function* intervals(edges: number[], limit: number) {
  let start = 0;
  for (const end of [...new Set(edges)].sort((a, b) => a - b)) {
    if (end > start && start < limit) {
      yield [start, Math.min(end, limit)] as const;
      start = end;
    }
  }
}

// Split at visible edges so the browser can hit exposed parts of overlapping
// controls independently. No stacking order or clipping rules to reconstruct.
function* regions(width: number, height: number) {
  const boxes: DOMRect[] = [];
  for (const el of document.body.getElementsByTagName("*")) {
    const b = el.getBoundingClientRect();
    if (b.bottom > 0 && b.top < height && b.right > 0 && b.left < width && b.width && b.height)
      boxes.push(b);
    if (boxes.length > 4096) return;
  }
  const rows = boxes.flatMap((b) => [Math.floor(b.top), Math.ceil(b.bottom)]);
  for (const [top, bottom] of intervals(rows, height)) {
    const row = boxes.filter((b) => b.top < bottom && b.bottom > top);
    const columns = row.flatMap((b) => [Math.floor(b.left), Math.ceil(b.right)]);
    for (const [left, right] of intervals(columns, width)) yield { left, right, top, bottom };
  }
}

export function snapshot(priority?: Element | null): FrozenTargets {
  const { scrollX, scrollY, innerWidth, innerHeight } = window;
  const saved = new Map<Element, Target>();
  const paths = new Map<Element, Target[]>();
  const hits: (Pick<DOMRect, "left" | "right" | "top" | "bottom"> & {
    x: number;
    y: number;
    trail: Target[];
  })[] = [];
  function capture(el: Element) {
    if (!saved.has(el)) saved.set(el, describeElement(el, saved.size < 32 ? 6 : 0));
    return saved.get(el)!;
  }
  const first = priority && candidate(priority);
  if (first && !first.matches("body,html,[data-pinpoint-root]")) capture(first);
  let probes = 0;
  for (const box of regions(innerWidth, innerHeight)) {
    if (++probes > 32768) {
      hits.length = 0;
      paths.clear();
      break;
    }
    const x = Math.floor((box.left + box.right) / 2);
    const y = Math.floor((box.top + box.bottom) / 2);
    const hit = document.elementFromPoint(x, y);
    if (!hit || hit === document.body || hit === document.documentElement) continue;
    const el = candidate(hit);
    if (!paths.has(el)) paths.set(el, rendered(el) ? hierarchy(el).slice(0, 32).map(capture) : []);
    const trail = paths.get(el)!;
    if (trail.length) hits.push({ ...box, x: x + scrollX, y: y + scrollY, trail });
  }
  const trails = [...paths.values()].filter((trail) => trail.length);
  const preferred = first && paths.get(first);
  if (preferred?.length) trails.unshift(...trails.splice(trails.indexOf(preferred), 1));
  const at = (x: number, y: number) =>
    hits.find((b) => x >= b.left && x < b.right && y >= b.top && y < b.bottom)?.trail ?? [];
  return {
    trails,
    at,
    area(rect) {
      const anchors = new Set<string>();
      for (const { x, y, trail } of hits) {
        if (x < rect.x || x >= rect.x + rect.width || y < rect.y || y >= rect.y + rect.height)
          continue;
        if (trail[0]?.selector) anchors.add(trail[0].selector);
        if (anchors.size === 5) break;
      }
      return { type: "area", label: "Area", rect, ...(anchors.size && { anchors: [...anchors] }) };
    },
  };
}

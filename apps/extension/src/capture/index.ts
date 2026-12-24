import { finder, idName } from "@medv/finder";
import type { Rect, Target } from "../model";
import { capturedNameLimit } from "../records/shared";
import { identify, observeOpeners } from "./identity";
export { snapshot, type FrozenTargets } from "./frozen";

const overlay = "[data-pinpoint-root]";
const controls =
  'button, a[href], input, select, textarea, summary, [role~="button" i], [role~="link" i], [role~="tab" i], [role~="menuitem" i], [role~="menuitemcheckbox" i], [role~="menuitemradio" i], [role~="checkbox" i], [role~="radio" i], [role~="switch" i], [role~="option" i], [role~="textbox" i], [role~="combobox" i], [role~="searchbox" i], [role~="spinbutton" i], [contenteditable]:not([contenteditable="false" i])';
const privateText = `${overlay}, script, style, noscript, template,
  input, textarea, select, option, datalist, [contenteditable],
  [role~="textbox" i], [role~="searchbox" i], [role~="combobox" i], [role~="spinbutton" i]`;
const omitText = `${privateText}, [hidden], [aria-hidden=true i]`;

function host(element: Element): Element {
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? host(root.host) : element;
}

export function candidate(element: Element): Element {
  const hit = host(element);
  return hit.closest(overlay) ?? hit.closest(controls) ?? hit;
}

export function hierarchy(element: Element): Element[] {
  if (host(element).closest(overlay)) return [];
  const path = [element];
  while (element !== document.body && element.parentElement) {
    element = element.parentElement;
    path.push(element);
  }
  return path;
}

export function bounds(element: Element): Rect {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + window.scrollX, y: top + window.scrollY, width, height };
}

function match(selector?: string): Element | null {
  // No attribute queries, selector lists or arbitrary pseudo-classes from storage.
  if (!selector || selector.length > 512 || /[,[\]]|:(?!nth-)/.test(selector)) return null;
  try {
    const matches = document.querySelectorAll(selector);
    return matches.length === 1 ? matches.item(0) : null;
  } catch {
    return null;
  }
}

function selectorFor(element: Element, maxNumberOfPathChecks = 64) {
  if (!document.contains(element)) return;
  const id = safeId(element);
  if (id && match(id) === element) return id;
  if (!maxNumberOfPathChecks) return;
  try {
    const selector = finder(element, {
      attr: () => false,
      seedMinLength: 1,
      timeoutMs: Infinity,
      optimizedMinLength: Infinity,
      maxNumberOfPathChecks,
    });
    if (match(selector) === element) return selector;
  } catch {
    // The document rectangle remains usable if finder cannot produce a selector.
  }
}

export function locate(target: Target): Element | null {
  const hit = target.type === "element" && match(target.selector);
  if (!hit || hit.closest(overlay) || (target.tag && hit.localName !== target.tag)) return null;
  return hit;
}

function safeId(element: Element) {
  const id = element.getAttribute("id");
  return id && id.length <= 64 && idName(id) ? `#${id}` : "";
}

function label(element: Element) {
  return element.localName.slice(0, 64) + safeId(element);
}

function hidden(element: Element) {
  const style = getComputedStyle(element);
  return (
    style.display === "none" ||
    style.visibility === "hidden" ||
    style.visibility === "collapse" ||
    style.opacity === "0" ||
    style.contentVisibility === "hidden"
  );
}

export function rendered(element: Element) {
  if (element.closest("[hidden], [aria-hidden=true i]") || hidden(element)) return false;
  if (element.checkVisibility) {
    return element.checkVisibility({
      opacityProperty: true,
      visibilityProperty: true,
      contentVisibilityAuto: true,
    });
  }
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (hidden(node)) return false;
  }
  return true;
}

function readText(element: Element, namedReference: boolean, limit: number, legacy = false) {
  const excluded = `${privateText}${legacy ? "" : ", svg"}`;
  const invisible = `${omitText}${legacy ? "" : ", svg"}`;
  if (document.designMode === "on" || element.closest(namedReference ? excluded : invisible))
    return "";
  let text = "";
  let remaining = 100;
  // Skip entire editor subtrees, including textarea and option default text.
  function visit(node: Node) {
    remaining--;
    if (node instanceof Text) {
      const chunk = node
        .substringData(0, limit * 2)
        .replace(/\s+/g, " ")
        .trim();
      if (chunk) text = text ? `${text} ${chunk}` : chunk;
    } else if (node instanceof Element) {
      const referenceRoot = namedReference && node === element;
      if (node.matches(referenceRoot ? excluded : invisible) || (!referenceRoot && hidden(node)))
        return;
      for (let child = node.firstChild; child; child = child.nextSibling) {
        if (!remaining || text.length >= limit) break;
        visit(child);
      }
    }
  }
  visit(element);
  return text.slice(0, limit);
}

const excerpt = (element: Element) => readText(element, false, 160);
const nameText = (element: Element, reference = false) =>
  readText(element, reference, capturedNameLimit);

function context(path: Element[]) {
  return path.slice(1, 5).reverse().map(label).join(" > ");
}

export function visibleElement(element: Element) {
  if (!element.isConnected || !rendered(element)) return false;
  const { left, top, width, height } = element.getBoundingClientRect();
  if (!width || !height) return false;
  const x = left + width / 2;
  const y = top + height / 2;
  if (x >= 0 && x < innerWidth && y >= 0 && y < innerHeight) {
    const front = pageHit(x, y);
    if (!front || !element.contains(front)) return false;
  }
  return true;
}

export function keyboardElements() {
  const candidates = document.querySelectorAll(
    `${controls}, h1, h2, h3, h4, h5, h6, [role~="heading" i], [tabindex], [contenteditable="true"]`,
  );
  const included = new Set<Element>();
  for (const node of candidates) {
    const el = candidate(node);
    const { left, top, right, bottom } = el.getBoundingClientRect();
    if (
      !el.closest(overlay) &&
      right > 0 &&
      bottom > 0 &&
      left < innerWidth &&
      top < innerHeight &&
      visibleElement(el)
    )
      included.add(el);
  }
  return [...included];
}

export function observeSurfaceOpeners() {
  return observeOpeners(nameText, rendered);
}

export function visibleTarget(target: Target): Element | null {
  const element = locate(target);
  if (!element || !visibleElement(element) || label(element) !== target.label) return null;
  if (target.context && target.context !== context(hierarchy(element))) return null;
  if (target.identity) {
    const current = identify(element, nameText, false);
    const saved = target.identity;
    if (
      current.role !== saved.role ||
      current.name !== saved.name ||
      current.within?.kind !== saved.within?.kind ||
      current.within?.name !== saved.within?.name ||
      current.surface?.kind !== saved.surface?.kind ||
      current.surface?.name !== saved.surface?.name
    )
      return null;
  }
  const currentExcerpt = target.identity ? excerpt(element) : readText(element, false, 160, true);
  return (target.excerpt ?? "") === currentExcerpt ? element : null;
}

export function describeElement(element: Element, maxNumberOfPathChecks?: number): Target {
  const target: Target = { type: "element", label: "Element", rect: bounds(element) };
  const path = hierarchy(element);
  if (!path.length) return target;
  target.label = label(element);
  target.tag = element.localName.slice(0, 64);
  const selector = selectorFor(element, maxNumberOfPathChecks);
  if (selector) target.selector = selector;
  const text = excerpt(element);
  if (text) target.excerpt = text;
  if (path.length > 1) target.context = context(path);
  target.identity = identify(element, nameText);
  return target;
}

export function pageHit(x: number, y: number) {
  return document.elementsFromPoint(x, y).find((el) => !el.closest(overlay));
}

export function describeArea(rect: Rect): Target {
  return sampleArea(
    rect,
    window,
    (x, y) => {
      const hit = pageHit(x, y);
      if (hit && hit !== document.body && hit !== document.documentElement) return candidate(hit);
    },
    (hit) => selectorFor(hit),
  );
}

export function sampleArea<T>(
  rect: Rect,
  view: Pick<Window, "scrollX" | "scrollY" | "innerWidth" | "innerHeight">,
  at: (x: number, y: number) => T | undefined,
  selector: (hit: T) => string | undefined,
): Target {
  const target: Target = { type: "area", label: "Area", rect: { ...rect } };
  const left = Math.max(0, rect.x - view.scrollX);
  const top = Math.max(0, rect.y - view.scrollY);
  const right = Math.min(view.innerWidth, rect.x + rect.width - view.scrollX);
  const bottom = Math.min(view.innerHeight, rect.y + rect.height - view.scrollY);
  if (left >= right || top >= bottom) return target;

  // Probe the center and four quadrants through the overlay, in viewport pixels.
  const hits = new Set<T>();
  for (const [u, v] of [
    [2, 2],
    [1, 1],
    [3, 1],
    [1, 3],
    [3, 3],
  ] as const) {
    const x = left + (u * (right - left)) / 4;
    const y = top + (v * (bottom - top)) / 4;
    const hit = at(x, y);
    if (hit) hits.add(hit);
  }
  const anchors = Array.from(hits, selector).filter((value) => value !== undefined);
  if (anchors.length) target.anchors = anchors;
  return target;
}

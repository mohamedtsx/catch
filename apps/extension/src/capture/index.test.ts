// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  candidate,
  describeArea,
  describeElement,
  hierarchy,
  locate,
  snapshot,
  visibleTarget,
} from "./index";
import { targetLabel } from "../target-label";

afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(document, "elementsFromPoint");
  Reflect.deleteProperty(document, "elementFromPoint");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("keeps the original hierarchy and document CSS bounds for nested control hits", () => {
  document.body.innerHTML = `<main><button><svg><path /></svg></button></main>`;
  const button = document.querySelector("button")!;
  const hit = candidate(document.querySelector("path")!);
  expect(hierarchy(hit)).toEqual([button, document.querySelector("main"), document.body]);
  vi.stubGlobal("scrollX", 50.75);
  vi.stubGlobal("scrollY", 211);
  vi.spyOn(button, "getBoundingClientRect").mockReturnValue(new DOMRect(-5.5, 7, 42, 31.5));
  expect(describeElement(hit).rect).toEqual({ x: 45.25, y: 218, width: 42, height: 31.5 });
});

it("relocates duplicate and unusual IDs, rejecting malformed, ambiguous or stale targets", () => {
  document.body.innerHTML = `<p id="item"></p><p id="item"></p><p id="1:fake, body"></p>`;
  for (const node of document.querySelectorAll("p")) {
    const target = describeElement(node);
    expect(locate(target)).toBe(node);
    for (const selector of ["#", "#item", "p, body", ":has(*)"]) {
      expect(locate({ ...target, selector })).toBeNull();
    }
    expect(locate({ ...target, tag: "button" })).toBeNull();
  }
});

it("keeps editable values, hidden content and extension drafts out of ancestor captures", () => {
  document.body.innerHTML = `<main>Public <input type="password" value="private">
    <textarea>private</textarea><select><option>private</option></select>
    <div contenteditable><span>private</span></div><span hidden>private</span>
    <div data-pinpoint-root>private</div> heading</main>`;
  const main = document.querySelector("main")!;
  expect(describeElement(main).excerpt).toBe("Public heading");
  expect(describeElement(main.querySelector("span")!).excerpt).toBeUndefined();
  expect(JSON.stringify(describeElement(main.querySelector("input")!))).not.toContain("private");
  const root = main.querySelector("[data-pinpoint-root]")!;
  const panel = root.attachShadow({ mode: "closed" }).appendChild(document.createElement("button"));
  expect(hierarchy(candidate(panel))).toEqual([]);
});

it("samples the visible area through the overlay in viewport coordinates", () => {
  document.body.innerHTML = `<div data-pinpoint-root></div><button id="add"><span>+</span></button>`;
  vi.stubGlobal("scrollX", 100);
  vi.stubGlobal("scrollY", 200);
  const stack = vi.fn(() => [document.querySelector("div"), document.querySelector("span")]);
  Object.assign(document, { elementsFromPoint: stack });
  const rect = { x: 80, y: 220, width: 100, height: 80 };
  const target = describeArea(rect);
  expect(stack).toHaveBeenNthCalledWith(1, 40, 60);
  expect(target.rect).toEqual(rect);
  expect(target.anchors).toHaveLength(1);
  expect(document.querySelector(target.anchors![0]!)).toBe(document.querySelector("button"));
  expect(locate(target)).toBeNull();
});

it("freezes the exposed control, trail and area anchors before removal and scrolling", () => {
  document.body.innerHTML = `<main><button id="save"><span>Save</span></button>
    <button>Covered</button><div style="opacity:0">private</div><textarea>private</textarea>
    <div data-pinpoint-root>private</div></main>`;
  const span = document.querySelector("span")!;
  vi.stubGlobal("scrollY", 200);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(8, 20, 60, 40));
  Object.assign(document, { elementFromPoint: () => span });
  const frozen = snapshot();
  document.body.replaceChildren();
  Reflect.deleteProperty(document, "elementFromPoint");
  vi.stubGlobal("scrollY", 0);
  const trail = frozen.at(10, 25);
  const rect = { x: 8, y: 220, width: 60, height: 40 };
  expect(trail.map((target) => target.tag)).toEqual(["button", "main", "body"]);
  expect(trail[0]).toMatchObject({ rect, excerpt: "Save", selector: "#save" });
  expect(JSON.stringify(trail)).not.toContain("private");
  expect(frozen.at(10, 225)).toEqual([]);
  expect(frozen.area(rect)).toMatchObject({ rect, anchors: ["#save"] });
});

it("keeps frozen hits, selectors and anchors identical regardless of clock speed", () => {
  document.body.innerHTML = "<button>Behind</button><button>Front</button>";
  const [back, front] = document.querySelectorAll("button");
  vi.spyOn(back!, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 20));
  vi.spyOn(front!, "getBoundingClientRect").mockReturnValue(new DOMRect(30, 0, 40, 20));
  Object.assign(document, { elementFromPoint: (x: number) => (x >= 30 && x < 70 ? front : back) });
  const inspect = () => {
    const map = snapshot();
    return {
      hits: [29, 30, 69, 70].map((x) => map.at(x, 10)[0]?.excerpt),
      trails: map.trails,
      area: map.area({ x: 30, y: 0, width: 40, height: 20 }),
    };
  };
  const original = inspect();
  expect(original.hits).toEqual(["Behind", "Front", "Front", "Behind"]);
  expect(original.area.anchors).toHaveLength(1);
  let clock = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (clock += 1000));
  expect(inspect()).toEqual(original);
});

it("discards the element map if visible boxes exceed the supported limit", () => {
  document.body.innerHTML = "<i></i>".repeat(4097);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 5, 5));
  const map = snapshot();
  expect(map.trails).toEqual([]);
  expect(map.at(1, 1)).toEqual([]);
  expect(map.area({ x: 0, y: 0, width: 5, height: 5 }).anchors).toBeUndefined();
});

it("rejects live pins for a hidden ancestor, removal or a same-tag replacement", () => {
  document.body.innerHTML = "<main><button>Save</button></main>";
  const main = document.querySelector("main")!;
  const button = main.firstElementChild!;
  const stack = vi.fn(() => [main.firstElementChild, main]);
  Object.assign(document, { elementsFromPoint: stack });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 10, 40, 20));
  const target = describeElement(button);
  expect(visibleTarget(target)).toBe(button);
  stack.mockReturnValueOnce([main]);
  expect(visibleTarget(target)).toBeNull();
  main.style.opacity = "0";
  expect(visibleTarget(target)).toBeNull();
  main.style.opacity = "1";
  button.remove();
  expect(visibleTarget(target)).toBeNull();
  main.innerHTML = "<button>Delete</button>";
  expect(locate(target)).toBe(main.firstElementChild);
  expect(visibleTarget(target)).toBeNull();
});

it("identifies icon-only controls, labeled fields and their sheet without reading editable values", () => {
  document.body.innerHTML = `<main>
    <button aria-label="Add a coupon">New coupon</button>
    <button aria-label="Close">×</button>
    <section role="dialog" aria-labelledby="heading">
      <h2 id="heading">Add coupon</h2>
      <span hidden id="close-name">Close</span>
      <button aria-labelledby="close-name"><svg><title>Do not use the icon name</title></svg></button>
      <button><svg><title>Another icon name</title></svg></button>
      <label for="amount">Discount amount</label><input id="amount" value="private">
      <button aria-labelledby="amount"></button>
    </section>
  </main>`;
  const buttons = Array.from(document.querySelectorAll("button"), (node) => describeElement(node));
  expect(targetLabel(buttons[0]!)).toMatchObject({ title: "New coupon", scope: "Main content" });
  expect(targetLabel(buttons[1]!)).toMatchObject({ title: "Close", scope: "Main content" });
  expect(targetLabel(buttons[2]!)).toMatchObject({ title: "Close", scope: "Dialog “Add coupon”" });
  expect(targetLabel(buttons[3]!)).toMatchObject({ title: "Unlabeled button" });
  expect(targetLabel(buttons[4]!)).toMatchObject({ title: "Unlabeled button" });
  const field = describeElement(document.querySelector("input")!);
  expect(targetLabel(field)).toMatchObject({ title: "Discount amount", role: "field" });
  expect(JSON.stringify({ buttons, field })).not.toMatch(/private|icon name/);
});

it("does not point to a renamed icon-only control under a saved selector", () => {
  document.body.innerHTML = `<section role="dialog" aria-label="Coupons"><button id="action" aria-label="Close"></button></section>`;
  const button = document.querySelector("button")!;
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(8, 20, 60, 40));
  Object.assign(document, { elementsFromPoint: () => [button] });
  const captured = describeElement(button);
  expect(visibleTarget(captured)).toBe(button);
  button.setAttribute("aria-label", "Delete");
  expect(visibleTarget(captured)).toBeNull();
});

it("preserves full names and distinguishes duplicate buttons in rows of the same sheet", () => {
  const name = "Unusually long but meaningful visible button name ".repeat(5).trim();
  document.body.innerHTML = `<section role="dialog" aria-label="Coupons"><table><tbody>
    <tr><th scope="row">Holiday</th><td><button>${name}</button></td></tr>
    <tr><td>Spring</td><td><button>${name}</button></td></tr>
  </tbody></table></section>`;
  const [holiday, spring] = Array.from(document.querySelectorAll("button"), (node) =>
    describeElement(node),
  );
  expect(targetLabel(holiday!)).toMatchObject({
    title: name,
    subtitle: "Coupons · Holiday",
    scope: "Dialog “Coupons” → Row “Holiday”",
  });
  expect(targetLabel(spring!)).toMatchObject({ title: name, subtitle: "Coupons · Spring" });
});

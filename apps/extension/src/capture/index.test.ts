// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { candidate, describeArea, describeElement, hierarchy, locate } from "./index";

afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(document, "elementsFromPoint");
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

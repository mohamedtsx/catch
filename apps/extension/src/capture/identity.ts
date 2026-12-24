import type { Target } from "../model";
import { capturedNameLimit } from "../records/shared";
import { namedText } from "../target-label";

type Identity = NonNullable<Target["identity"]>;
type Surface = NonNullable<Identity["surface"]>;
type ReadText = (element: Element, namedReference?: boolean) => string;
const dialogs = 'dialog,[role~="dialog" i],[role~="alertdialog" i]';
const menus = '[role~="menu" i],[role~="listbox" i]';
const headings = 'h1,h2,h3,h4,h5,h6,[role~="heading" i]';
const sections = 'section,nav,aside,article,[role~="region" i],[role~="group" i]';
const rows = 'tr,[role~="row" i]';
const surfaces = `${dialogs},${menus},[popover]`;
const controlledSurfaces = `${surfaces},${sections}`;
const editable =
  '[contenteditable],textarea,select,[role~="textbox" i],[role~="searchbox" i],[role~="combobox" i],[role~="spinbutton" i]';

function compact(value: string | null | undefined) {
  const cleaned = value
    ?.replace(/[\s\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]+/gu, " ")
    .trim();
  return cleaned ? namedText(cleaned.slice(0, capturedNameLimit).trimEnd()) : undefined;
}

function ownName(element: Element, text: ReadText) {
  const ids = element.getAttribute("aria-labelledby")?.trim().split(/\s+/u).slice(0, 8);
  const references = ids
    ?.map((id) => {
      const reference = document.getElementById(id);
      // Read text, never an embedded input's current/default value.
      return reference ? text(reference, true) : "";
    })
    .join(" ");
  return compact(references) ?? compact(element.getAttribute("aria-label"));
}

function roleOf(element: Element): Identity["role"] {
  for (const [selector, role] of [
    ['[role~="tab" i]', "tab"],
    ['[role~="menuitem" i],[role~="menuitemcheckbox" i],[role~="menuitemradio" i]', "menu item"],
    ['[role~="option" i]', "option"],
    ['[role~="switch" i]', "switch"],
    ['input[type="checkbox" i],[role~="checkbox" i]', "checkbox"],
    ['input[type="radio" i],[role~="radio" i]', "radio"],
    [
      'button,summary,[role~="button" i],input[type="button" i],input[type="submit" i],input[type="reset" i]',
      "button",
    ],
    ['a[href],[role~="link" i]', "link"],
    [headings, "heading"],
    [dialogs, "dialog"],
    [menus, "menu"],
    ['img,[role~="img" i]', "image"],
    ['tr,[role~="row" i]', "row"],
    ['main,section,nav,aside,article,[role~="region" i],[role~="main" i]', "section"],
    ["p,label,li,span,strong,em,dt,dd", "text"],
  ] as const) {
    if (element.matches(selector)) return role;
  }
  return element.matches(`input,${editable}`) ? "field" : "element";
}

function controlName(element: Element, role: Identity["role"], text: ReadText) {
  const explicit = ownName(element, text);
  if (["dialog", "menu", "section", "row", "element"].includes(role)) return explicit;
  const labels =
    "labels" in element ? (element.labels as NodeListOf<HTMLLabelElement> | null) : null;
  const associated = labels
    ? compact(
        Array.from(labels)
          .slice(0, 4)
          .map((label) => text(label))
          .join(" "),
      )
    : undefined;
  // A visible textual control title is recognizable; use markup labels when
  // the control is icon-only or an editable field whose value we never read.
  return (
    compact(text(element)) ??
    explicit ??
    associated ??
    (role === "image" ? compact(element.getAttribute("alt")) : undefined) ??
    (role === "button" && element.matches("input")
      ? compact(element.getAttribute("value"))
      : undefined) ??
    compact(element.getAttribute("title"))
  );
}

function rowName(element: Element, text: ReadText) {
  const heading = element.querySelector('[role~="rowheader" i], th[scope="row" i]');
  const firstCell = element.querySelector(
    ':scope > td:first-child, :scope > [role~="cell" i]:first-child',
  );
  const plainCell =
    firstCell &&
    !firstCell.querySelector(`button,a[href],input,${editable},[role~="button" i],[role~="link" i]`)
      ? firstCell
      : null;
  const label = heading ?? plainCell;
  return ownName(element, text) ?? (label ? compact(text(label)) : undefined);
}

function localContext(
  element: Element,
  stop: Element | null,
  text: ReadText,
): { node: Element; kind: "row" | "section"; name: string } | undefined {
  for (
    let node = element.parentElement;
    node && node !== stop && node !== document.body;
    node = node.parentElement
  ) {
    const kind = node.matches(rows) ? "row" : node.matches(sections) ? "section" : undefined;
    const name = kind === "row" ? rowName(node, text) : kind && surfaceName(node, text);
    if (kind && name) return { node, kind, name };
  }
}

function surfaceName(element: Element, text: ReadText) {
  const heading = element.querySelector(
    headings
      .split(",")
      .flatMap((selector) => [`:scope > ${selector}`, `:scope > header > ${selector}`])
      .join(","),
  );
  return ownName(element, text) ?? (heading ? compact(text(heading)) : undefined);
}

function controlledIds(element: Element) {
  return ["aria-controls", "popovertarget", "commandfor"].flatMap((attr) =>
    (element.getAttribute(attr) ?? "").trim().split(/\s+/u).filter(Boolean).slice(0, 8),
  );
}

const openers = new Map<Element, string>();

export function observeOpeners(text: ReadText, visible: (element: Element) => boolean) {
  const events = new AbortController();
  const frames = new Set<number>();
  function forgetClosed() {
    for (const surface of openers.keys())
      if (!surface.isConnected || !visible(surface)) openers.delete(surface);
  }
  const observer = new MutationObserver(() => {
    if (openers.size) forgetClosed();
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden", "open", "class", "style", "aria-hidden", "data-state"],
  });
  window.addEventListener("toggle", forgetClosed, { capture: true, signal: events.signal });
  function observe(event: Event) {
    const hit = event.target;
    if (!event.isTrusted || !(hit instanceof Element) || hit.closest("[data-pinpoint-root]"))
      return;
    if (
      event instanceof KeyboardEvent &&
      (event.repeat || !["Enter", " ", "ArrowDown"].includes(event.key))
    )
      return;
    if (event instanceof MouseEvent && event.button !== 0) return;
    const trigger = hit.closest(
      'button,summary,a[href],input,[role~="button" i],[role~="menuitem" i]',
    );
    if (!trigger) return;
    const ids = controlledIds(trigger);
    const collapsed = trigger.getAttribute("aria-expanded") === "false";
    if (!ids.length && !collapsed) return;
    const name = controlName(trigger, roleOf(trigger), text);
    if (!name) return;
    const possible = ids.length
      ? ids.map((id) => document.getElementById(id))
      : Array.from(document.querySelectorAll(controlledSurfaces));
    const alreadyOpen = new Set(possible.filter((surface) => surface && visible(surface)));
    const frame = requestAnimationFrame(() => {
      frames.delete(frame);
      // Some controls only expose aria-controls once they are expanded.
      const expanded = collapsed && trigger.getAttribute("aria-expanded") === "true";
      const associated = !ids.length && expanded ? controlledIds(trigger) : ids;
      for (const id of associated) {
        const surface = document.getElementById(id);
        if (!surface?.matches(controlledSurfaces) || alreadyOpen.has(surface) || !visible(surface))
          continue;
        openers.set(surface, name);
      }
    });
    frames.add(frame);
  }
  for (const event of ["pointerdown", "pointerup", "keydown", "click"])
    window.addEventListener(event, observe, { capture: true, signal: events.signal });
  return () => {
    events.abort();
    observer.disconnect();
    for (const frame of frames) cancelAnimationFrame(frame);
    openers.clear();
  };
}

export function identify(element: Element, text: ReadText, includeOpener = true): Identity {
  const role = roleOf(element);
  const overlay = element.closest(surfaces);
  const main = element.parentElement?.closest('main,[role~="main" i]') ?? null;
  const local = localContext(element, overlay ?? main, text);
  const name =
    controlName(element, role, text) ??
    (role === "row"
      ? rowName(element, text)
      : role === "dialog" || role === "menu" || role === "section"
        ? surfaceName(element, text)
        : role === "element" && !element.children.length
          ? compact(text(element))
          : undefined);
  let surface: Surface | undefined;
  let within: Identity["within"];
  if (overlay) {
    const kind = overlay.matches(dialogs) ? "dialog" : overlay.matches(menus) ? "menu" : "popover";
    const surfaceTitle = overlay !== element ? surfaceName(overlay, text) : undefined;
    const openedBy = includeOpener ? openers.get(overlay) : undefined;
    surface = {
      kind,
      ...(surfaceTitle && { name: surfaceTitle }),
      ...(openedBy && { openedBy }),
    };
    if (local) within = { kind: local.kind, name: local.name };
  } else if (local) {
    const openedBy = includeOpener ? openers.get(local.node) : undefined;
    surface = { kind: local.kind, name: local.name, ...(openedBy && { openedBy }) };
  } else if (main) {
    surface = { kind: "main" };
  }
  return { role, ...(name && { name }), ...(within && { within }), ...(surface && { surface }) };
}

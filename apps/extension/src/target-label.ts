import type { Target } from "./model";

export function namedText(value: string) {
  // An icon glyph or punctuation by itself does not identify a control.
  return /[\p{L}\p{N}]/u.test(value) ? value : undefined;
}

function legacyRole(tag?: string) {
  if (tag === "button" || tag === "summary") return "button";
  if (tag === "a") return "link";
  if (tag && /^h[1-6]$/u.test(tag)) return "heading";
  if (tag && ["input", "select", "textarea"].includes(tag)) return "field";
  return "element";
}

const capitalized = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export function targetLabel(target: Target) {
  if (target.type === "area") return { title: "Selected area" };
  const role = target.identity?.role ?? legacyRole(target.tag ?? target.label.split("#")[0]);
  const name =
    target.identity?.name ?? (!target.identity ? namedText(target.excerpt ?? "") : undefined);
  const actionable = [
    "button",
    "link",
    "field",
    "checkbox",
    "radio",
    "switch",
    "tab",
    "menu item",
    "option",
  ];
  const title = name ?? (actionable.includes(role) ? `Unlabeled ${role}` : capitalized(role));
  const surface = target.identity?.surface;
  const within = target.identity?.within;
  const location = [surface, within].filter((part) => part !== undefined);
  const contextName = (part: (typeof location)[number]) =>
    part.kind === "main" ? "Main content" : capitalized(part.kind);
  const surfaceSubtitle =
    surface?.name ?? (surface?.openedBy && `${contextName(surface)} · ${surface.openedBy}`);
  const subtitle =
    location
      .map((part) => (part === surface ? surfaceSubtitle : part.name) ?? contextName(part))
      .join(" · ") || (role === "heading" ? "Heading" : undefined);
  const scope = location
    .map((part) => `${contextName(part)}${part.name ? ` “${part.name}”` : ""}`)
    .join(" → ");
  return { title, subtitle, role, name, scope, openedBy: surface?.openedBy };
}

export function targetSummary(target: Target) {
  const { title, name, role, scope } = targetLabel(target);
  const description = name ? `${role} “${name}”` : title;
  return scope ? `${scope} → ${description}` : description;
}

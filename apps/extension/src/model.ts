export type Rect = { x: number; y: number; width: number; height: number };
export type Target = {
  type: "element" | "area";
  label: string;
  rect: Rect;
  selector?: string;
  tag?: string;
  excerpt?: string;
  context?: string;
  anchors?: string[];
};
export type Draft = {
  url: string;
  viewport: { width: number; height: number };
  target: Target;
  comment: string;
};
export type Note = Draft & {
  id: number;
  revision: number;
  status: "open" | "resolved";
  createdAt: string;
};
export type Change =
  | { type: "add"; draft: Draft }
  | { type: "edit"; id: number; revision: number; draft: Draft }
  | { type: "status"; id: number; revision: number; status: Note["status"] }
  | { type: "delete"; id: number; revision: number }
  | { type: "clear" };

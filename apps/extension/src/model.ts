import type { InferOutput } from "valibot";
import type { draft, request, SiteRecord } from "./records/shared";

export type Note = SiteRecord["notes"][number];
export type Draft = InferOutput<typeof draft>;
export type Target = Draft["target"];
export type Rect = Target["rect"];
// The storage client, not the caller, attaches the observed site revision on clear.
type Mutation = InferOutput<typeof request>["change"];
export type Change = Exclude<Mutation, { type: "clear" }> | { type: "clear" };

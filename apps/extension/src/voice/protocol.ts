export const EDITOR = "pinpoint:voice:editor";
export const POPUP = "pinpoint:voice:window";

export type VoiceEvent = {
  kind: "text" | "status" | "end";
  value: string;
};

export function isVoiceEvent(message: unknown): message is VoiceEvent {
  return (
    typeof message === "object" &&
    message !== null &&
    "kind" in message &&
    (message.kind === "text" || message.kind === "status" || message.kind === "end") &&
    "value" in message &&
    typeof message.value === "string"
  );
}

import { ANIMALS, PERSON_COLORS } from "./company";
// Messages between people in the same space of the museum. They go through the
// database, never straight from one browser to another, so that the curators
// can hide a message, block a person or switch everything off.
export const MESSAGE_LENGTH = 140;
export interface ChatMessage {
  id: string;
  // The same id the person has in the 3D scene.
  person: string;
  animal: number;
  color: number;
  text: string;
  at: string;
}
export interface ChatRoom {
  enabled: boolean;
  messages: ChatMessage[];
}
export type ChatRefusal = "off" | "blocked" | "slow";
export interface ChatService {
  read(space: string): Promise<ChatRoom>;
  say(message: {
    visit: string;
    animal: number;
    color: number;
    space: string;
    text: string;
  }): Promise<ChatRoom | { error: ChatRefusal }>;
  // Hears that something changed in a space, or in all of them (null).
  listen(onChange: (space: string | null) => void): () => void;
}
export interface ReviewedMessage extends ChatMessage {
  space: string;
  hidden: boolean;
  blocked: boolean;
}
export interface ChatReview {
  enabled: boolean;
  messages: ReviewedMessage[];
  blocks: { id: string; animal: number; until: string }[];
}
export type ChatAction =
  "enable" | "disable" | "hide" | "show" | "block" | "unblock";
export interface ChatModeration {
  review(): Promise<ChatReview>;
  moderate(action: ChatAction, target?: string): Promise<ChatReview>;
}
export const REFUSALS: Record<ChatRefusal, string> = {
  off: "A conversa foi desligada pela curadoria.",
  blocked: "A curadoria bloqueou suas mensagens por enquanto.",
  slow: "Muitas mensagens seguidas. Espere um minuto.",
};
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const newVisit = () => hex(crypto.getRandomValues(new Uint8Array(24)));
// What others see of a visit. The database makes the same from the secret, so
// nobody can write as someone else.
export async function visitorId(visit: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(visit),
  );
  return hex(new Uint8Array(digest)).slice(0, 24);
}
// A newer version of the site may know animals this one does not.
export const speaker = ({
  animal,
  color,
}: {
  animal: number;
  color?: number;
}) => ({
  name: ANIMALS[animal] ?? "Visitante",
  color: PERSON_COLORS[color ?? 0] ?? PERSON_COLORS[0],
});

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
  // Writing asks for an account; reading never does.
  accounts?: boolean;
  messages: ChatMessage[];
}
export type ChatRefusal = "off" | "blocked" | "slow" | "account";
export const NAME_LENGTH = 60;
export const PASSWORD_LENGTH = 8;
// The account of whoever writes. Only they and the curators see it.
export interface ChatMember {
  email: string;
  // Null for someone with another account of the museum who never wrote here.
  name: string | null;
  blocked: boolean;
}
export interface ChatAccounts {
  current(): Promise<ChatMember | null>;
  create(account: {
    name: string;
    email: string;
    password: string;
  }): Promise<void>;
  enter(email: string, password: string): Promise<void>;
  rename(name: string): Promise<void>;
  exit(): Promise<void>;
  // Erases the account and what it wrote.
  erase(): Promise<void>;
  listen(onChange: () => void): () => void;
}
export interface ChatService {
  accounts: ChatAccounts;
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
  // Missing in messages from before the accounts.
  author?: { name: string; email: string } | null;
}
export interface ReviewedMember {
  id: string;
  name: string;
  email: string;
  since: string;
  blocked: boolean;
}
export interface ChatReview {
  enabled: boolean;
  messages: ReviewedMessage[];
  members?: ReviewedMember[];
}
export type ChatAction =
  "enable" | "disable" | "hide" | "show" | "block" | "unblock" | "remove";
export interface ChatModeration {
  review(): Promise<ChatReview>;
  moderate(action: ChatAction, target?: string): Promise<ChatReview>;
}
export const REFUSALS: Record<ChatRefusal, string> = {
  off: "A conversa foi desligada pela curadoria.",
  account: "Entre na sua conta para escrever.",
  blocked: "A curadoria bloqueou suas mensagens.",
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

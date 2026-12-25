import {
  visitorId,
  type ChatAction,
  type ChatModeration,
  type ChatReview,
  type ChatRoom,
  type ChatService,
  type ReviewedMessage,
} from "../../domain/chat";
interface Stored {
  enabled: boolean;
  messages: Omit<ReviewedMessage, "blocked">[];
  blocks: (ChatReview["blocks"][number] & { person: string })[];
}
const KEY = "desvio:chat:v1";
const NAME = "desvio:chat";
const DAY = 86400000;
// The demo has no server: the chat is kept in this browser, between its tabs.
export class LocalChat implements ChatService, ChatModeration {
  #storage: () => Pick<Storage, "getItem" | "setItem">;
  constructor(storage: () => Pick<Storage, "getItem" | "setItem">) {
    this.#storage = storage;
  }
  #load(): Stored {
    const raw = this.#storage().getItem(KEY);
    const { enabled, messages, blocks }: Stored = raw
      ? JSON.parse(raw)
      : { enabled: false, messages: [], blocks: [] };
    const now = Date.now();
    return {
      enabled,
      messages: messages.filter((m) => now - Date.parse(m.at) < DAY),
      blocks: blocks.filter((b) => Date.parse(b.until) > now),
    };
  }
  #save(state: Stored, space: string | null) {
    this.#storage().setItem(KEY, JSON.stringify(state));
    const line = new BroadcastChannel(NAME);
    line.postMessage(space);
    line.close();
  }
  async read(space: string): Promise<ChatRoom> {
    const { enabled, messages } = this.#load();
    return {
      enabled,
      messages: enabled
        ? messages
            .filter((m) => m.space === space && !m.hidden)
            .slice(-40)
            .map(({ space: _, hidden: __, ...message }) => message)
        : [],
    };
  }
  async say({
    visit,
    text,
    ...rest
  }: Parameters<ChatService["say"]>[0]): ReturnType<ChatService["say"]> {
    const person = await visitorId(visit);
    const state = this.#load();
    if (!state.enabled) return { error: "off" };
    if (state.blocks.some((b) => b.person === person))
      return { error: "blocked" };
    state.messages.push({
      ...rest,
      id: crypto.randomUUID(),
      person,
      text: text.trim(),
      at: new Date().toISOString(),
      hidden: false,
    });
    this.#save(state, rest.space);
    return this.read(rest.space);
  }
  listen(onChange: (space: string | null) => void) {
    const line = new BroadcastChannel(NAME);
    line.onmessage = ({ data }) => onChange(data);
    return () => line.close();
  }
  async review(): Promise<ChatReview> {
    const { enabled, messages, blocks } = this.#load();
    return {
      enabled,
      messages: messages
        .map((m) => ({
          ...m,
          blocked: blocks.some((b) => b.person === m.person),
        }))
        .reverse(),
      blocks: blocks.map(({ id, animal, until }) => ({ id, animal, until })),
    };
  }
  async moderate(action: ChatAction, target?: string) {
    const state = this.#load();
    const message = state.messages.find((m) => m.id === target);
    if (action === "enable" || action === "disable")
      state.enabled = action === "enable";
    else if (action === "unblock")
      state.blocks = state.blocks.filter((b) => b.id !== target);
    else if (!message) throw new Error("Esta mensagem já foi apagada.");
    else if (action === "block") {
      const { person, animal } = message;
      if (!state.blocks.some((b) => b.person === person))
        state.blocks.push({
          id: crypto.randomUUID(),
          person,
          animal,
          until: new Date(Date.now() + DAY).toISOString(),
        });
      for (const m of state.messages) if (m.person === person) m.hidden = true;
    } else message.hidden = action === "hide";
    this.#save(state, null);
    return this.review();
  }
}

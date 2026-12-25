import {
  visitorId,
  type ChatAccounts,
  type ChatAction,
  type ChatMember,
  type ChatModeration,
  type ChatReview,
  type ChatRoom,
  type ChatService,
  type ReviewedMember,
  type ReviewedMessage,
} from "../../domain/chat";
interface Stored {
  enabled: boolean;
  messages: (Omit<ReviewedMessage, "blocked" | "author"> & {
    member: string;
  })[];
  members: ReviewedMember[];
}
const KEY = "desvio:chat:v2";
const NAME = "desvio:chat";
const DAY = 86400000;
// The demo has no server: the chat is kept in this browser, between its tabs.
// Its accounts are pretend ones: no password is checked or kept.
export class LocalChat implements ChatService, ChatModeration {
  // Whoever entered in this tab.
  #member = "";
  #watching = new Set<() => void>();
  #storage: () => Pick<Storage, "getItem" | "setItem">;
  constructor(storage: () => Pick<Storage, "getItem" | "setItem">) {
    this.#storage = storage;
  }
  #load(): Stored {
    const raw = this.#storage().getItem(KEY);
    const { enabled, messages, members }: Stored = raw
      ? JSON.parse(raw)
      : { enabled: false, messages: [], members: [] };
    const now = Date.now();
    return {
      enabled,
      messages: messages.filter((m) => now - Date.parse(m.at) < DAY),
      members,
    };
  }
  #save(state: Stored, space: string | null) {
    this.#storage().setItem(KEY, JSON.stringify(state));
    const line = new BroadcastChannel(NAME);
    line.postMessage(space);
    line.close();
  }
  #enter(id: string) {
    this.#member = id;
    this.#watching.forEach((tell) => tell());
  }
  #forget(id: string | undefined, state: Stored) {
    state.members = state.members.filter((m) => m.id !== id);
    state.messages = state.messages.filter((m) => m.member !== id);
  }
  readonly accounts: ChatAccounts = {
    current: async (): Promise<ChatMember | null> => {
      const found = this.#load().members.find((m) => m.id === this.#member);
      if (!found) return null;
      const { email, name, blocked } = found;
      return { email, name, blocked };
    },
    create: async ({ name, email }) => {
      const state = this.#load();
      if (state.members.some((m) => m.email === email))
        throw new Error(
          "Já existe uma conta com este e-mail. Escolha “Já tenho conta”.",
        );
      const id = crypto.randomUUID();
      state.members.unshift({
        id,
        name: name.trim(),
        email,
        since: new Date().toISOString(),
        blocked: false,
      });
      this.#save(state, null);
      this.#enter(id);
    },
    enter: async (email) => {
      const found = this.#load().members.find((m) => m.email === email);
      if (!found) throw new Error("E-mail ou senha incorretos.");
      this.#enter(found.id);
    },
    rename: async (name) => {
      const state = this.#load();
      for (const m of state.members)
        if (m.id === this.#member) m.name = name.trim();
      this.#save(state, null);
      this.#enter(this.#member);
    },
    exit: async () => this.#enter(""),
    erase: async () => {
      const state = this.#load();
      this.#forget(this.#member, state);
      this.#save(state, null);
      this.#enter("");
    },
    listen: (onChange) => {
      this.#watching.add(onChange);
      return () => void this.#watching.delete(onChange);
    },
  };
  async read(space: string): Promise<ChatRoom> {
    const { enabled, messages } = this.#load();
    return {
      enabled,
      accounts: true,
      messages: enabled
        ? messages
            .filter((m) => m.space === space && !m.hidden)
            .slice(-40)
            .map(({ space: _, hidden: __, member: ___, ...message }) => message)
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
    const member = state.members.find((m) => m.id === this.#member);
    if (!member) return { error: "account" };
    if (member.blocked) return { error: "blocked" };
    state.messages.push({
      ...rest,
      id: crypto.randomUUID(),
      person,
      member: member.id,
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
    const { enabled, messages, members } = this.#load();
    return {
      enabled,
      messages: messages
        .map(({ member, ...m }) => {
          const author = members.find(({ id }) => id === member)!;
          return { ...m, blocked: author.blocked, author };
        })
        .reverse(),
      members,
    };
  }
  async moderate(action: ChatAction, target?: string) {
    const state = this.#load();
    const message = state.messages.find((m) => m.id === target);
    if (action === "enable" || action === "disable")
      state.enabled = action === "enable";
    else if (action === "remove") this.#forget(target, state);
    else if (action === "unblock") {
      for (const m of state.members) if (m.id === target) m.blocked = false;
    } else if (!message) throw new Error("Esta mensagem já foi apagada.");
    else if (action === "block") {
      const { member } = message;
      for (const m of state.members) if (m.id === member) m.blocked = true;
      for (const m of state.messages) if (m.member === member) m.hidden = true;
    } else message.hidden = action === "hide";
    this.#save(state, null);
    return this.review();
  }
}

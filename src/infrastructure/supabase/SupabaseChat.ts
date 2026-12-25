import type {
  ChatAction,
  ChatModeration,
  ChatReview,
  ChatRoom,
  ChatService,
} from "../../domain/chat";
import type { RemoteClient } from "./client";
import { RealtimeLines } from "./RealtimeLines";
import { SupabaseChatAccounts } from "./SupabaseChatAccounts";
// The chat lives in the database; Realtime only says when to look again.
export class SupabaseChat implements ChatService, ChatModeration {
  readonly accounts: SupabaseChatAccounts;
  #client: RemoteClient;
  #lines: RealtimeLines;
  constructor(client: RemoteClient) {
    this.#client = client;
    this.accounts = new SupabaseChatAccounts(client);
    this.#lines = new RealtimeLines(client);
  }
  async #call<T>(name: string, args?: Record<string, unknown>) {
    const { data, error } = await this.#client.rpc(name, args);
    if (error)
      throw new Error(
        error.code === "PGRST202"
          ? "A conversa ainda não foi instalada no banco de dados (migração desvio_chat)."
          : error.message,
      );
    return data as T;
  }
  read(space: string) {
    return this.#call<ChatRoom>("desvio_chat_read", { in_space: space });
  }
  say({ space, text, ...rest }: Parameters<ChatService["say"]>[0]) {
    return this.#call<Awaited<ReturnType<ChatService["say"]>>>(
      "desvio_chat_say",
      { ...rest, in_space: space, body: text },
    );
  }
  listen(onChange: (space: string | null) => void) {
    return this.#lines.open(
      "museu-conversa",
      undefined,
      (channel) =>
        channel.on("broadcast", { event: "changed" }, ({ payload }) =>
          onChange(typeof payload?.space === "string" ? payload.space : null),
        ),
      () => onChange(null),
    ).close;
  }
  review() {
    return this.#call<ChatReview>("desvio_chat_review");
  }
  moderate(action: ChatAction, target?: string) {
    return this.#call<ChatReview>("desvio_chat_moderate", {
      action,
      target: target ?? null,
    });
  }
}

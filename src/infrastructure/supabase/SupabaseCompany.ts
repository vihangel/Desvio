import type { RealtimeChannel } from "@supabase/supabase-js";
import type { CompanyConnection, Person } from "../../domain/company";
import type { RemoteClient } from "./client";
const STEP = "step";
// Carries the company over Supabase Realtime. Nothing is written to the
// database: steps are only relayed, and presence lives while the tab is open.
export class SupabaseCompany implements CompanyConnection {
  #client: RemoteClient;
  // A topic can only be opened again once it has been closed.
  #closing = new Map<string, Promise<unknown>>();
  constructor(client: RemoteClient) {
    this.#client = client;
  }
  museum(id: string, onPeople: (people: unknown[]) => void) {
    let person: Person | undefined;
    const line = this.#open(
      "museu",
      { config: { presence: { key: id } } },
      (channel) =>
        channel.on("presence", { event: "sync" }, () =>
          onPeople(Object.values(channel.presenceState()).flat()),
        ),
      // Also after the connection drops and comes back.
      () => person && void line.channel?.track(person),
    );
    return {
      show(next: Person) {
        person = next;
        if (line.joined) void line.channel?.track(next);
      },
      leave: line.close,
    };
  }
  space(id: string, onMessage: (message: unknown) => void) {
    const line = this.#open(`museu:${id}`, undefined, (channel) =>
      channel.on("broadcast", { event: STEP }, ({ payload }) =>
        onMessage(payload),
      ),
    );
    return {
      send(payload: object) {
        // Before joining, supabase-js would fall back to one request each.
        if (line.joined)
          void line.channel?.send({ type: "broadcast", event: STEP, payload });
      },
      leave: line.close,
    };
  }
  #open(
    topic: string,
    options: Parameters<RemoteClient["channel"]>[1],
    listen: (channel: RealtimeChannel) => void,
    onJoined?: () => void,
  ) {
    let closed = false;
    const line = {
      channel: undefined as RealtimeChannel | undefined,
      joined: false,
      close: () => {
        closed = true;
        line.joined = false;
        if (!line.channel) return;
        this.#closing.set(
          topic,
          this.#client.removeChannel(line.channel).catch(() => undefined),
        );
      },
    };
    void (this.#closing.get(topic) ?? Promise.resolve()).then(() => {
      if (closed) return;
      const channel = this.#client.channel(topic, options);
      line.channel = channel;
      listen(channel);
      channel.subscribe((status) => {
        line.joined = !closed && status === "SUBSCRIBED";
        if (line.joined) onJoined?.();
      });
    });
    return line;
  }
}

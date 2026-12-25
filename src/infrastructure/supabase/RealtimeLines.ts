import type { RealtimeChannel } from "@supabase/supabase-js";
import type { RemoteClient } from "./client";
// Opens Realtime channels, one at a time per topic: a topic can only be opened
// again once it has been closed.
export class RealtimeLines {
  #client: RemoteClient;
  #closing = new Map<string, Promise<unknown>>();
  constructor(client: RemoteClient) {
    this.#client = client;
  }
  open(
    topic: string,
    options: Parameters<RemoteClient["channel"]>[1],
    listen: (channel: RealtimeChannel) => void,
    // Also after the connection drops and comes back.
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

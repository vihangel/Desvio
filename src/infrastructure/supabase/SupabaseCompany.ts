import type { CompanyConnection, Person } from "../../domain/company";
import type { RemoteClient } from "./client";
import { RealtimeLines } from "./RealtimeLines";
const STEP = "step";
// Carries the company over Supabase Realtime. Nothing is written to the
// database: steps are only relayed, and presence lives while the tab is open.
export class SupabaseCompany implements CompanyConnection {
  #lines: RealtimeLines;
  constructor(client: RemoteClient) {
    this.#lines = new RealtimeLines(client);
  }
  museum(id: string, onPeople: (people: unknown[]) => void) {
    let person: Person | undefined;
    const line = this.#lines.open(
      "museu",
      { config: { presence: { key: id } } },
      (channel) =>
        channel.on("presence", { event: "sync" }, () =>
          onPeople(Object.values(channel.presenceState()).flat()),
        ),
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
    const line = this.#lines.open(`museu:${id}`, undefined, (channel) =>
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
}

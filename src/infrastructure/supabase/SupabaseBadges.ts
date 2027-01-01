import {
  readBadge,
  type Badge,
  type BadgeService,
  type MyBadge,
} from "../../domain/badges";
import type { RemoteClient } from "./client";
import { RealtimeLines } from "./RealtimeLines";
export class SupabaseBadges implements BadgeService {
  #client: RemoteClient;
  #lines: RealtimeLines;
  // Worn in this visit, so that signing out takes it off.
  #worn = false;
  constructor(client: RemoteClient) {
    this.#client = client;
    this.#lines = new RealtimeLines(client);
  }
  async #call<T>(name: string, args: Record<string, unknown>) {
    const { data, error } = await this.#client.rpc(name, args);
    if (error) throw new Error(error.message);
    return data as T;
  }
  async wear(visit: string, shown?: boolean): Promise<MyBadge | null> {
    const { data } = await this.#client.auth.getSession();
    if (!data.session) {
      if (this.#worn) await this.#call("desvio_badge_take_off", { visit });
      this.#worn = false;
      return null;
    }
    const mine = await this.#call<MyBadge>("desvio_badge_wear", {
      visit,
      choice: shown ?? null,
    });
    this.#worn = mine.shown;
    return { badge: readBadge(mine.badge), shown: mine.shown };
  }
  async read(people: string[]) {
    const list = await this.#call<({ person: string } & Badge)[]>(
      "desvio_badges_read",
      { people },
    );
    return new Map(
      list.flatMap((item) => {
        const badge = readBadge(item);
        return badge ? [[item.person, badge] as const] : [];
      }),
    );
  }
  listen(onChange: () => void) {
    return this.#lines.open(
      "museu-crachas",
      undefined,
      (channel) => channel.on("broadcast", { event: "changed" }, onChange),
      onChange,
    ).close;
  }
}

import type { Badge, BadgeService } from "../../domain/badges";
import { visitorId, type ChatAccounts } from "../../domain/chat";
const KEY = "desvio:badges:v1";
const NAME = "desvio:badges";
// Names that play the team in the demo, where accounts are pretend ones.
const TEAM: Record<string, Badge> = {
  linscker: {
    name: "Linscker",
    title: "Coordenadora Museológica",
    look: "linscker",
  },
  angel: {
    name: "Angel",
    title: "Coordenador de Desenvolvimento Tecnológico",
    look: "angel",
  },
  museu: { name: "Museu do Desvio", title: "Equipe do museu", look: "museu" },
};
// The demo keeps the badges in this browser, between its tabs.
export class LocalBadges implements BadgeService {
  #accounts: ChatAccounts;
  #storage: () => Pick<Storage, "getItem" | "setItem">;
  #choice?: boolean;
  constructor(
    accounts: ChatAccounts,
    storage: () => Pick<Storage, "getItem" | "setItem">,
  ) {
    this.#accounts = accounts;
    this.#storage = storage;
  }
  #load(): Record<string, Badge> {
    return JSON.parse(this.#storage().getItem(KEY) ?? "{}");
  }
  async wear(visit: string, shown?: boolean) {
    const [person, member] = await Promise.all([
      visitorId(visit),
      this.#accounts.current(),
    ]);
    this.#choice = member ? (shown ?? this.#choice) : undefined;
    const name = member?.name;
    const badge = name ? (TEAM[name.toLowerCase()] ?? { name }) : null;
    const wanted = !!badge && (this.#choice ?? !!badge.look);
    const worn = this.#load();
    const before = JSON.stringify(worn[person]);
    if (badge && wanted) worn[person] = badge;
    else delete worn[person];
    if (JSON.stringify(worn[person]) !== before) {
      this.#storage().setItem(KEY, JSON.stringify(worn));
      const line = new BroadcastChannel(NAME);
      line.postMessage(null);
      line.close();
    }
    return member && { badge, shown: wanted };
  }
  async read(people: string[]) {
    const worn = this.#load();
    return new Map(
      people.flatMap((id) => (worn[id] ? [[id, worn[id]] as const] : [])),
    );
  }
  listen(onChange: () => void) {
    const line = new BroadcastChannel(NAME);
    line.onmessage = onChange;
    return () => line.close();
  }
}

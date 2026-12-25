import {
  cleanName,
  foldName,
  type Mural,
  type MuralAction,
  type MuralModeration,
  type MuralReview,
  type MuralService,
  type Signature,
  type SignatureStatus,
  type SignResult,
} from "../../domain/mural";
type Stored = Signature & { status: SignatureStatus; secret: string };
const KEY = "desvio:mural:v1";
// The demo has no server: the signatures are kept in this browser.
export class LocalMural implements MuralService, MuralModeration {
  #storage: () => Pick<Storage, "getItem" | "setItem">;
  constructor(storage: () => Pick<Storage, "getItem" | "setItem">) {
    this.#storage = storage;
  }
  #load(): Stored[] {
    return JSON.parse(this.#storage().getItem(KEY) ?? "[]");
  }
  #save(signatures: Stored[]) {
    this.#storage().setItem(KEY, JSON.stringify(signatures));
  }
  async read(secret: string): Promise<Mural> {
    const all = this.#load();
    const shown = all.filter((s) => s.status === "shown");
    const mine = all.find((s) => s.secret === secret);
    return {
      signatures: shown.map(({ id, name, at }) => ({ id, name, at })).reverse(),
      total: shown.length,
      mine: mine
        ? { id: mine.id, name: mine.name, at: mine.at, status: mine.status }
        : null,
    };
  }
  async sign({
    secret,
    name,
    another,
  }: Parameters<MuralService["sign"]>[0]): Promise<SignResult> {
    const all = this.#load();
    if (all.some((s) => s.secret === secret)) return this.read(secret);
    const same = all.find(
      (s) => s.status !== "hidden" && foldName(s.name) === foldName(name),
    );
    if (same && !another) return { known: { name: same.name, at: same.at } };
    all.push({
      id: crypto.randomUUID(),
      name: cleanName(name),
      at: new Date().toISOString(),
      status: "pending",
      secret,
    });
    this.#save(all);
    return this.read(secret);
  }
  async erase(secret: string) {
    this.#save(this.#load().filter((s) => s.secret !== secret));
    return this.read(secret);
  }
  async review(): Promise<MuralReview> {
    return {
      signatures: this.#load()
        .map(({ secret: _, ...signature }) => signature)
        .reverse(),
    };
  }
  async moderate(action: MuralAction, target?: string) {
    const all = this.#load();
    this.#save(
      action === "erase"
        ? all.filter((s) => s.id !== target)
        : all.map((s) =>
            action === "approve_all"
              ? { ...s, status: s.status === "pending" ? "shown" : s.status }
              : s.id === target
                ? { ...s, status: action === "approve" ? "shown" : "hidden" }
                : s,
          ),
    );
    return this.review();
  }
}

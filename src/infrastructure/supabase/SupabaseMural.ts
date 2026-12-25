import type {
  Mural,
  MuralAction,
  MuralModeration,
  MuralReview,
  MuralService,
  SignResult,
} from "../../domain/mural";
import type { RemoteClient } from "./client";
export class SupabaseMural implements MuralService, MuralModeration {
  #client: RemoteClient;
  constructor(client: RemoteClient) {
    this.#client = client;
  }
  async #call<T>(name: string, args?: Record<string, unknown>) {
    const { data, error } = await this.#client.rpc(name, args);
    if (error)
      throw new Error(
        error.code === "PGRST202"
          ? "O mural ainda não foi instalado no banco de dados (migração desvio_mural)."
          : error.message,
      );
    return data as T;
  }
  read(secret: string) {
    return this.#call<Mural>("desvio_mural_read", { secret });
  }
  sign({ secret, name, another }: Parameters<MuralService["sign"]>[0]) {
    return this.#call<SignResult>("desvio_mural_sign", {
      secret,
      signature: name,
      another,
    });
  }
  erase(secret: string) {
    return this.#call<Mural>("desvio_mural_erase", { secret });
  }
  review() {
    return this.#call<MuralReview>("desvio_mural_review");
  }
  moderate(action: MuralAction, target?: string) {
    return this.#call<MuralReview>("desvio_mural_moderate", {
      action,
      target: target ?? null,
    });
  }
}

import type { ChatAccounts, ChatMember } from "../../domain/chat";
import type { RemoteClient } from "./client";
import { SupabaseAuthService } from "./SupabaseAuthService";
const CLOSED =
  "O museu ainda não está aceitando contas novas. Avise a curadoria.";
const PROBLEMS: Record<string, string> = {
  user_already_exists:
    "Já existe uma conta com este e-mail. Escolha “Já tenho conta”.",
  email_exists:
    "Já existe uma conta com este e-mail. Escolha “Já tenho conta”.",
  weak_password: "Escolha uma senha mais difícil.",
  email_address_invalid: "Confira o e-mail: este não foi aceito.",
  over_request_rate_limit: "Muitas tentativas. Espere alguns minutos.",
  signup_disabled: CLOSED,
  email_provider_disabled: CLOSED,
  // Only happens while Supabase still asks to confirm the address.
  email_address_not_authorized: CLOSED,
  over_email_send_rate_limit: CLOSED,
};
// Accounts for writing in the chat, in the same Supabase Auth as the admin's.
// They give no access to it: that depends on the tables of the curators.
export class SupabaseChatAccounts implements ChatAccounts {
  #client: RemoteClient;
  #auth: SupabaseAuthService;
  constructor(client: RemoteClient) {
    this.#client = client;
    this.#auth = new SupabaseAuthService(client);
  }
  async #call<T>(name: string, args?: Record<string, unknown>) {
    const { data, error } = await this.#client.rpc(name, args);
    if (error) throw new Error(error.message);
    return data as T;
  }
  async current() {
    const { data } = await this.#client.auth.getSession();
    if (!data.session) return null;
    const member = await this.#call<ChatMember | null>("desvio_chat_me");
    // Erased by the curators, or in another browser.
    if (!member) await this.#client.auth.signOut({ scope: "local" });
    return member;
  }
  async create({
    name,
    email,
    password,
  }: Parameters<ChatAccounts["create"]>[0]) {
    const { data, error } = await this.#client.auth.signUp({ email, password });
    if (error)
      throw new Error(
        PROBLEMS[error.code ?? ""] ?? "A conta não foi criada. Tente de novo.",
      );
    if (!data.session) throw new Error(CLOSED);
    await this.rename(name);
  }
  enter(email: string, password: string) {
    return this.#auth.signIn(email, password);
  }
  async rename(name: string) {
    await this.#call("desvio_chat_join", { member_name: name });
    this.#changed();
  }
  exit() {
    return this.#auth.signOut();
  }
  async erase() {
    await this.#call("desvio_chat_leave");
    // The account of a curator or artist goes on existing.
    const { error } = await this.#client.auth.getUser();
    if (error) await this.#client.auth.signOut({ scope: "local" });
    this.#changed();
  }
  #listeners = new Set<() => void>();
  #changed() {
    this.#listeners.forEach((tell) => tell());
  }
  listen(onChange: () => void) {
    this.#listeners.add(onChange);
    const stop = this.#auth.subscribe((event) => {
      if (event !== "refreshed") onChange();
    });
    return () => {
      this.#listeners.delete(onChange);
      stop();
    };
  }
}

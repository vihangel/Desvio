import type { AuthEvent, AuthIdentity, AuthService } from "../../domain/auth";
import type { RemoteClient } from "./client";
export class SupabaseAuthService implements AuthService {
  constructor(private client: RemoteClient) {}
  async current() {
    const { data, error } = await this.client.auth.getSession();
    if (error) throw error;
    if (!data.session)
      return {
        userId: "",
        email: "",
        editor: false,
        role: null,
        artistId: null,
      };
    const base = {
      userId: data.session.user.id,
      email: data.session.user.email ?? "",
    };
    const who = await this.client.rpc("desvio_whoami");
    if (who.error) throw who.error;
    const { role, artistId } = (who.data ?? {}) as {
      role?: AuthIdentity["role"];
      artistId?: string | null;
    };
    return {
      ...base,
      editor: role === "admin" || role === "curator",
      role: role ?? null,
      artistId: artistId ?? null,
    };
  }
  subscribe(onChange: (event: AuthEvent) => void) {
    const { data } = this.client.auth.onAuthStateChange((event) => {
      const mapped: AuthEvent =
        event === "PASSWORD_RECOVERY"
          ? "password_recovery"
          : event === "SIGNED_OUT"
            ? "signed_out"
            : event === "SIGNED_IN" || event === "USER_UPDATED"
              ? "signed_in"
              : "refreshed";
      queueMicrotask(() => onChange(mapped));
    });
    return () => data.subscription.unsubscribe();
  }
  async signIn(email: string, password: string) {
    const { error } = await this.client.auth.signInWithPassword({
      email,
      password,
    });
    if (error)
      throw new Error(
        error.message === "Invalid login credentials"
          ? "E-mail ou senha incorretos."
          : error.message,
      );
  }
  async requestPasswordReset(email: string, redirectTo: string) {
    const { error } = await this.client.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error) throw error;
  }
  async updatePassword(password: string) {
    const { error } = await this.client.auth.updateUser({ password });
    if (error) throw error;
  }
  async signOut() {
    // Only here: by default it would close the session on every other device.
    const { error } = await this.client.auth.signOut({ scope: "local" });
    if (error) throw error;
  }
}

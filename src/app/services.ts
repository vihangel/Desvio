import { errorMessage } from "../domain/errors";
import { stateSchema } from "../infrastructure/serialization/collectionSchema";
import { withRecordStatuses } from "../domain/publication";
import { SupabaseAuthService } from "../infrastructure/supabase/SupabaseAuthService";
import { LocalCollectionRepository } from "../infrastructure/local/LocalCollectionRepository";
import { localMediaService } from "../infrastructure/local/LocalMediaService";
import { createRemoteClient } from "../infrastructure/supabase/client";
import { SupabaseCollectionRepository } from "../infrastructure/supabase/SupabaseCollectionRepository";
import { SupabaseMediaService } from "../infrastructure/supabase/SupabaseMediaService";
import { LocalChat } from "../infrastructure/local/LocalChat";
import { SupabaseChat } from "../infrastructure/supabase/SupabaseChat";
import { LocalBadges } from "../infrastructure/local/LocalBadges";
import { SupabaseBadges } from "../infrastructure/supabase/SupabaseBadges";
import { LocalSurvey } from "../infrastructure/local/LocalSurvey";
import { SupabaseSurvey } from "../infrastructure/supabase/SupabaseSurvey";
import { LocalMural } from "../infrastructure/local/LocalMural";
import { SupabaseMural } from "../infrastructure/supabase/SupabaseMural";
import { LocalCompany } from "../infrastructure/local/LocalCompany";
import { CloudflareCompany } from "../infrastructure/cloudflare/CloudflareCompany";
import { SupabaseArtistAccounts } from "../infrastructure/supabase/SupabaseArtistAccounts";
const configuredMode = import.meta.env.VITE_DATA_MODE ?? "supabase";
export const dataMode = configuredMode === "demo" ? "demo" : "supabase";
let remoteError = "";
const remoteClient = (() => {
  if (dataMode !== "supabase") return undefined;
  if (configuredMode !== "supabase") {
    remoteError = "VITE_DATA_MODE deve ser demo ou supabase.";
    return undefined;
  }
  try {
    return createRemoteClient(
      import.meta.env.VITE_SUPABASE_URL ?? "",
      import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "",
    );
  } catch (error) {
    remoteError = errorMessage(error, "Configuração inválida.");
    return undefined;
  }
})();
const requireClient = () => {
  if (!remoteClient) throw new Error(remoteError);
  return remoteClient;
};
export const collectionRepository =
  dataMode === "supabase"
    ? new SupabaseCollectionRepository(requireClient)
    : new LocalCollectionRepository({
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, value) => window.localStorage.setItem(key, value),
      });
// Same reads as the curator repository; writes go through the artist command.
export const artistRepository =
  dataMode === "supabase"
    ? new SupabaseCollectionRepository(requireClient, "artist")
    : collectionRepository;
export const artistAccounts =
  dataMode === "supabase"
    ? new SupabaseArtistAccounts(requireClient)
    : undefined;
export const mediaService =
  dataMode === "supabase"
    ? new SupabaseMediaService(requireClient)
    : localMediaService;
export async function loadLinsckerPreview(
  snapshot: import("../domain/entities").CollectionSnapshot,
) {
  const { createLinsckerPreview } =
    await import("../infrastructure/local/linsckerPreview");
  return createLinsckerPreview(snapshot);
}

export const authService = remoteClient
  ? new SupabaseAuthService(remoteClient)
  : undefined;

// Seeing other people in the museum. Without it, visits are just solitary.
export const company =
  dataMode === "demo"
    ? new LocalCompany()
    : new CloudflareCompany("wss://desvio-pessoas.linscker.workers.dev");

// What those people say to each other, and its moderation in the admin.
export const chat =
  dataMode === "demo"
    ? new LocalChat(() => window.localStorage)
    : remoteClient && new SupabaseChat(remoteClient);

// What the people in the museum wear: see domain/badges.ts.
export const badges =
  chat instanceof LocalChat
    ? new LocalBadges(chat.accounts, () => window.localStorage)
    : remoteClient && new SupabaseBadges(remoteClient);

// The names visitors leave in the reception, and their approval in the admin.
export const mural =
  dataMode === "demo"
    ? new LocalMural(() => window.localStorage)
    : remoteClient && new SupabaseMural(remoteClient);

// Who visits, by what they choose to tell, and the totals in the admin.
export const survey =
  dataMode === "demo"
    ? new LocalSurvey(() => window.localStorage)
    : remoteClient && new SupabaseSurvey(remoteClient);

const localDraftKey = "desvio:collection:v3";
export function hasLocalDraft() {
  try {
    return !!window.localStorage.getItem(localDraftKey);
  } catch {
    return false;
  }
}
export async function loadLocalDraftForMigration() {
  const raw = window.localStorage.getItem(localDraftKey);
  if (!raw)
    throw new Error(
      "Não há rascunho local neste navegador. Use o mesmo navegador e endereço onde fez as edições.",
    );
  return withRecordStatuses(stateSchema.parse(JSON.parse(raw))).draft;
}

import { validateBooks } from "../../domain/library";
import { SupabaseMediaService } from "./SupabaseMediaService";
import { youtubeWatchUrl } from "../../domain/youtube";
import { isLocalOnlyUrl, isSessionUrl } from "../../domain/mediaUrls";
import type { CollectionRepository } from "../../domain/repository";
import type {
  Artist,
  CollectionSnapshot,
  CollectionState,
  Exhibition,
  ExhibitionRoom,
  MediaAsset,
  RecordDraft,
} from "../../domain/entities";
import { stateSchema } from "../serialization/collectionSchema";
import {
  validateArtist,
  validateLiveRecord,
  validateRecord,
} from "../../domain/validation";
import type { RecordStatus } from "../../domain/publication";
import type { RemoteClient } from "./client";
import type { RoomLayout } from "../../domain/roomLayout";
import type { ArtistProfile, ReviewDecision } from "../../domain/review";
// What is stored for a work's media: Storage paths instead of signed URLs, one
// canonical YouTube link.
function durableMedia(media: MediaAsset) {
  if (media.type === "video") media.src = youtubeWatchUrl(media.src ?? "");
  if (media.path) delete media.src;
  if (media.narration?.path) delete media.narration.src;
}
export class SupabaseCollectionRepository implements CollectionRepository {
  readonly mode = "supabase" as const;
  // Artists use their own command, limited to their rooms and works.
  constructor(
    private readonly client: () => RemoteClient,
    private readonly actor: "curator" | "artist" = "curator",
  ) {}
  private async hydrate(raw: unknown): Promise<CollectionState> {
    const state = stateSchema.parse(raw);
    // Draft and published usually share files; each is signed once.
    const signed = new Map<string, Promise<string>>();
    const sign = (bucket: string, path: string) => {
      const key = `${bucket}/${path}`;
      if (!signed.has(key))
        signed.set(
          key,
          this.client()
            .storage.from(bucket)
            .createSignedUrl(path, 3600)
            .then(({ data, error }) => {
              if (error)
                throw new Error(`Falha ao obter mídia: ${error.message}`);
              return data.signedUrl;
            }),
        );
      return signed.get(key)!;
    };
    for (const snapshot of [state.draft, state.published]) {
      await Promise.all([
        ...snapshot.media.map(async (media) => {
          if (media.narration?.path && media.narration.bucket)
            media.narration.src = await sign(
              media.narration.bucket,
              media.narration.path,
            );
          if (media.path && media.bucket)
            media.src = await sign(media.bucket, media.path);
        }),
        ...snapshot.artists.map(async (artist) => {
          if (artist.photo?.path && artist.photo.bucket)
            artist.photo.src = await sign(
              artist.photo.bucket,
              artist.photo.path,
            );
        }),
      ]);
    }
    return state;
  }
  async load() {
    const { data, error } = await this.client().rpc("desvio_load_collection");
    if (error)
      throw new Error(
        /fetch|network|load failed/i.test(error.message)
          ? "Não foi possível carregar o acervo. Verifique a conexão e tente de novo."
          : `Falha ao carregar o acervo: ${error.message}`,
      );
    return this.hydrate(data);
  }
  private async command(operation: string, payload: unknown, revision: number) {
    const rpc =
      this.actor === "artist" ? "desvio_artist_edit" : "desvio_edit_collection";
    const { data, error } = await this.client().rpc(rpc, {
      operation,
      payload,
      expected_revision: revision,
    });
    if (error) throw new Error(error.message);
    return this.hydrate(data);
  }
  async saveRecord(draft: RecordDraft, revision: number) {
    const state = await this.load();
    validateRecord(draft, state.draft);
    validateLiveRecord(draft, state.draft);
    const durable = structuredClone(draft);
    durableMedia(durable.media);
    if (isLocalOnlyUrl(durable.media.narration?.src))
      throw new Error("Envie o áudio ao Storage antes de salvar.");
    if (isLocalOnlyUrl(durable.media.src))
      throw new Error("Envie o arquivo ao Storage antes de salvar.");
    return this.command("save_record", durable, revision);
  }
  saveRoomLayout(layout: RoomLayout, revision: number) {
    return this.command("save_room_layout", layout, revision);
  }
  reviewRecord(
    id: string,
    decision: ReviewDecision,
    note: string,
    revision: number,
  ) {
    return this.command("review_record", { id, decision, note }, revision);
  }
  // Only the artist command accepts this; the server takes the artist from the login.
  saveArtistProfile(
    _artistId: string,
    profile: ArtistProfile,
    revision: number,
  ) {
    const durable = structuredClone(profile);
    if (durable.photo?.path) delete durable.photo.src;
    if (isLocalOnlyUrl(durable.photo?.src))
      throw new Error("Envie a foto ao Storage antes de salvar.");
    return this.command("save_profile", durable, revision);
  }
  swapPlacements(firstId: string, secondId: string, revision: number) {
    return this.command("swap_placements", { firstId, secondId }, revision);
  }
  setRecordStatus(id: string, status: RecordStatus, revision: number) {
    return this.command("set_record_status", { id, status }, revision);
  }
  deleteRecord(id: string, revision: number) {
    return this.command("delete_record", { id }, revision);
  }
  async saveExhibition(exhibition: Exhibition, revision: number) {
    validateBooks(exhibition.books);
    return this.command("save_exhibition", exhibition, revision);
  }
  saveArtist(artist: Artist, revision: number) {
    validateArtist(artist);
    const durable = structuredClone(artist);
    if (durable.photo?.path) delete durable.photo.src;
    if (isLocalOnlyUrl(durable.photo?.src))
      throw new Error("Envie a foto ao Storage antes de salvar.");
    if (durable.photo && !durable.photo.src && !durable.photo.path)
      delete durable.photo;
    return this.command("save_artist", durable, revision);
  }
  deleteArtist(id: string, revision: number) {
    return this.command("delete_artist", { id }, revision);
  }
  saveRoom(room: ExhibitionRoom, revision: number) {
    return this.command("save_room", room, revision);
  }
  deleteRoom(id: string, revision: number) {
    return this.command("delete_room", { id }, revision);
  }
  reorderRooms(ids: string[], revision: number) {
    return this.command("reorder_rooms", { ids }, revision);
  }
  publish(revision: number) {
    return this.command("publish", {}, revision);
  }
  archive(revision: number) {
    return this.command("archive", {}, revision);
  }
  resetDemo(_revision: number): Promise<CollectionState> {
    return Promise.reject(
      new Error("O acervo remoto não pode ser restaurado como demonstração."),
    );
  }
  async importLocalSnapshot(snapshot: CollectionSnapshot, revision: number) {
    const durable = structuredClone(snapshot);
    for (const media of durable.media) {
      durableMedia(media);
      if (media.src?.startsWith("data:image/") && media.type === "image") {
        const blob = await (await fetch(media.src)).blob();
        const uploaded = await new SupabaseMediaService(this.client).prepare(
          {
            name: "imported-image",
            type: blob.type,
            size: blob.size,
            arrayBuffer: () => blob.arrayBuffer(),
          },
          "image",
        );
        Object.assign(media, uploaded);
        delete media.src;
      }
      if (isSessionUrl(media.src)) delete media.src;
      if (isSessionUrl(media.narration?.src)) delete media.narration!.src;
      if (media.narration && !media.narration.src && !media.narration.path)
        delete media.narration;
    }
    const { data, error } = await this.client().rpc(
      "desvio_replace_draft_from_local",
      {
        snapshot: durable,
        expected_revision: revision,
      },
    );
    if (error) throw new Error(error.message);
    return this.hydrate(data);
  }
  initialize(snapshot: CollectionSnapshot, revision: number) {
    return this.command("initialize", snapshot, revision);
  }
}

import type {
  CollectionState,
  Exhibition,
  RecordDraft,
  Artist,
  ExhibitionRoom,
} from "./entities";
import type { RoomLayout } from "./roomLayout";
import type { ArtistProfile, ReviewDecision } from "./review";
export interface CollectionRepository {
  // The room editor: lights, colours and positions of one room, at once.
  saveRoomLayout(
    layout: RoomLayout,
    expectedRevision: number,
  ): Promise<CollectionState>;
  // Curators: publish a work an artist sent, or send it back with a reason.
  reviewRecord(
    id: string,
    decision: ReviewDecision,
    note: string,
    expectedRevision: number,
  ): Promise<CollectionState>;
  // Artists: their own bio, location, source and photo.
  saveArtistProfile(
    artistId: string,
    profile: ArtistProfile,
    expectedRevision: number,
  ): Promise<CollectionState>;
  importLocalSnapshot?(
    snapshot: import("./entities").CollectionSnapshot,
    revision: number,
  ): Promise<CollectionState>;
  readonly mode?: "demo" | "supabase";
  swapPlacements(
    firstId: string,
    secondId: string,
    revision: number,
  ): Promise<CollectionState>;
  saveArtist(artist: Artist, revision: number): Promise<CollectionState>;
  deleteArtist(id: string, revision: number): Promise<CollectionState>;
  saveRoom(room: ExhibitionRoom, revision: number): Promise<CollectionState>;
  deleteRoom(id: string, revision: number): Promise<CollectionState>;
  reorderRooms(ids: string[], revision: number): Promise<CollectionState>;
  load(): Promise<CollectionState>;
  saveRecord(
    draft: RecordDraft,
    expectedRevision: number,
  ): Promise<CollectionState>;
  deleteRecord(id: string, expectedRevision: number): Promise<CollectionState>;
  setRecordStatus(
    id: string,
    status: import("./publication").RecordStatus,
    expectedRevision: number,
  ): Promise<CollectionState>;
  saveExhibition(
    exhibition: Exhibition,
    expectedRevision: number,
  ): Promise<CollectionState>;
  // Puts the whole exhibition on air / takes it down. Works go live by status.
  publish(expectedRevision: number): Promise<CollectionState>;
  archive(expectedRevision: number): Promise<CollectionState>;
  resetDemo(expectedRevision: number): Promise<CollectionState>;
}

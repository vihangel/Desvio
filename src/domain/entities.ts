import type {
  LightKind,
  Presentation,
  EDITORIAL_STATUSES,
  RIGHTS,
  MEDIA_TYPES,
  Floor,
  ModelFormat,
} from "./constants";
export type Id = string;
export type EditorialStatus = (typeof EDITORIAL_STATUSES)[number];
export type Rights = (typeof RIGHTS)[number];
export type MediaType = (typeof MEDIA_TYPES)[number];
export type Vector3 = [number, number, number];
// A file held in Storage (bucket + path, with `src` signed at read time) or an
// external/local address (`src` only).
export interface StoredFile {
  src?: string;
  bucket?: string;
  path?: string;
}
export interface ArtistLink {
  kind: "social" | "portfolio" | "cv" | "other";
  label?: string;
  url: string;
}
export interface Artist {
  id: Id;
  name: string;
  location: string;
  bio: string;
  source: string;
  photo?: StoredFile;
  // Only on the map of artists: not someone the museum is showing.
  mapOnly?: boolean;
  // What the person makes, in a few words.
  practice?: string;
  birthYear?: number;
  links?: ArtistLink[];
}
export interface RecordCredit {
  artistId: Id;
  role: string;
}
export interface TechnicalDetails {
  technique: string;
  dimensions: string;
  materials: string;
}
export interface CollectionRecord {
  technicalDetails?: TechnicalDetails;
  id: Id;
  title: string;
  year: number | null;
  description: string;
  source?: string;
  kind: string;
  credits: RecordCredit[];
  creditNote: string;
  status: EditorialStatus;
  // Set when an artist saved the work; cleared when the curators publish it.
  reviewRequested?: boolean;
  // Why the curators sent the work back; shown to the artist until resubmitted.
  reviewNote?: string;
}
export interface ArtistAudio extends StoredFile {
  credits: string;
  transcript: string;
  authorized: boolean;
  // WebVTT text shown in sync with the audio (stored inline, small).
  captions?: string;
}
export interface MediaAsset extends StoredFile {
  modelFormat?: ModelFormat;
  narration?: ArtistAudio;
  id: Id;
  recordId: Id;
  type: MediaType;
  alt: string;
  attribution: string;
  rights: Rights;
  authorization?: string;
}
// One light of a room, in metres from the room's centre.
export interface RoomLight {
  id: Id;
  kind: LightKind;
  position: Vector3;
  // Spots aim at this point; points ignore it.
  target?: Vector3;
  color: string;
  intensity: number;
  distance: number;
  // Spot cone, radians.
  angle?: number;
  // Soft edge of the spot, 0–1.
  penumbra?: number;
  castShadow?: boolean;
}
// Colours and the general light level of a room (1 = the original gallery).
export interface RoomAmbience {
  wallColor: string;
  floorColor: string;
  // Absent: the floor the room was designed with.
  floor?: Floor;
  ambient: number;
}
export interface ExhibitionRoom {
  id: Id;
  name: string;
  subtitle: string;
  template: "corridor";
  order: number;
  wallSlots?: number;
  pedestalSlots?: number;
  artistIds?: Id[];
  // Absent: the original three ceiling lights and colours.
  lights?: RoomLight[];
  ambience?: RoomAmbience;
}
export interface Placement {
  id: Id;
  roomId: Id;
  recordId: Id;
  mediaId: Id;
  slotId: string;
  presentation?: Presentation;
  position: Vector3;
  rotation: Vector3;
  scale: Vector3;
}
// A book in the library, which leads to its text elsewhere.
export interface Book {
  id: string;
  title: string;
  author: string;
  url: string;
  // The shelf it stands on (see library.ts).
  theme?: BookTheme;
}
export type BookTheme = "artists" | "zines" | "archive" | "theory";
export interface Exhibition {
  id: Id;
  title: string;
  subtitle: string;
  status: EditorialStatus;
  beginsAt: string;
  endsAt: string;
  notice: string;
  // Absent until the curators change the shelf (see shared/library).
  books?: Book[];
}
export interface CollectionSnapshot {
  artists: Artist[];
  records: CollectionRecord[];
  media: MediaAsset[];
  rooms: ExhibitionRoom[];
  placements: Placement[];
  exhibition: Exhibition;
}
export interface CollectionState {
  version: 3;
  revision: number;
  draft: CollectionSnapshot;
  published: CollectionSnapshot;
}
// Projection used by catalog and 3D. Persistence never stores this flattened object.
export interface Artwork {
  technicalDetails?: TechnicalDetails;
  attribution: string;
  id: Id;
  title: string;
  author: string;
  artistIds: Id[];
  year: number | null;
  room: number;
  roomId: Id;
  type: MediaType;
  image?: string;
  modelUrl?: string;
  // A picture of the model, for lists and for while it loads.
  poster?: string;
  modelFormat?: ModelFormat;
  videoUrl?: string;
  narration?: ArtistAudio;
  description: string;
  source?: string;
  kind: string;
  rights: Rights;
  alt: string;
  placement: Placement;
}
export interface RecordDraft {
  record: CollectionRecord;
  media: MediaAsset;
  placement: Placement;
}

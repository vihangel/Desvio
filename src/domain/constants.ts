export const MEDIA_TYPES = ["image", "model", "video"] as const;
export const PRESENTATIONS = ["frame", "pedestal", "floor"] as const;
// What covers the floor of a room. Its colour is chosen apart.
export const FLOORS = ["smooth", "bricks", "plush"] as const;
export type Floor = (typeof FLOORS)[number];
export type Presentation = (typeof PRESENTATIONS)[number];
export const EDITORIAL_STATUSES = [
  "draft",
  "in_review",
  "published",
  "archived",
] as const;
export const RIGHTS = ["reference", "demo", "licensed", "preview"] as const;
export const ROOM_LIMIT = 24;
// How many works a room holds: per wall, and 3D objects.
export const ROOM_CAPACITY = { wall: 6, objects: 10 };
export const ROOM_DEPTH = 12;

export const MODEL_FORMATS = ["glb", "stl", "obj"] as const;
export type ModelFormat = (typeof MODEL_FORMATS)[number];
// Where a work may sit inside a room, in metres from the room's centre.
export const ROOM_BOUNDS = {
  side: 4.8,
  minHeight: 0,
  maxHeight: 3.8,
  depth: 5.7,
};
export const SCALE_LIMITS = { min: 0.1, max: 4 };
// Room lights are placed in metres from the room's centre (x across, y from the
// floor, z along the corridor). Limits keep phones fast and rooms visible.
export const LIGHT_KINDS = ["spot", "point"] as const;
export type LightKind = (typeof LIGHT_KINDS)[number];
export const ROOM_SPACE = { side: 4.9, height: 4, depth: 5.9 };
export const LIGHT_LIMITS = {
  perRoom: 8,
  shadows: 2,
  intensity: { min: 0, max: 60 },
  distance: { min: 1, max: 20 },
  // Spot cone, in degrees in the form and radians in the model.
  angle: { min: 5, max: 80 },
  ambient: { min: 0, max: 2 },
};

const MB = 1_000_000;
export const megabytesLabel = (bytes: number) => `${bytes / MB} MB`;
// Largest file accepted at each step. "Input" limits apply before optimization.
export const UPLOAD_LIMITS = {
  remote: { image: 5 * MB, model: 24 * MB, audio: 20 * MB },
  local: { image: 1 * MB, file: 12 * MB },
  modelInput: 150 * MB,
  imageInput: 30 * MB,
  captions: 200_000,
} as const;

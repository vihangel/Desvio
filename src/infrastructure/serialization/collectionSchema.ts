import {
  ROOM_CAPACITY,
  LIGHT_KINDS,
  MEDIA_TYPES,
  MODEL_FORMATS,
  RIGHTS,
  EDITORIAL_STATUSES,
  PRESENTATIONS,
  ROOM_LIMIT,
  FLOORS,
} from "../../domain/constants";
import { z } from "zod";
const id = z.string().uuid();
const status = z.enum(EDITORIAL_STATUSES);
const vector = z.tuple([
  z.number().finite(),
  z.number().finite(),
  z.number().finite(),
]);
const storedFile = {
  src: z.string().optional(),
  bucket: z.string().optional(),
  path: z.string().optional(),
};
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const light = z.object({
  id: z.string().min(1),
  kind: z.enum(LIGHT_KINDS),
  position: vector,
  target: vector.optional(),
  color,
  intensity: z.number().finite(),
  distance: z.number().finite(),
  angle: z.number().finite().optional(),
  penumbra: z.number().finite().optional(),
  castShadow: z.boolean().optional(),
});
export const snapshotSchema = z.object({
  artists: z.array(
    z.object({
      id,
      name: z.string(),
      location: z.string(),
      bio: z.string(),
      source: z.string(),
      photo: z.object(storedFile).optional(),
      mapOnly: z.boolean().optional(),
      practice: z.string().optional(),
      birthYear: z.number().optional(),
      links: z
        .array(
          z.object({
            kind: z.enum(["social", "portfolio", "cv", "other"]).catch("other"),
            label: z.string().optional(),
            url: z.string(),
          }),
        )
        .optional(),
    }),
  ),
  records: z.array(
    z.object({
      id,
      title: z.string(),
      year: z.number().int().nullable(),
      description: z.string(),
      source: z.string().optional(),
      kind: z.string(),
      credits: z.array(z.object({ artistId: id, role: z.string() })),
      technicalDetails: z
        .object({
          technique: z.string(),
          dimensions: z.string(),
          materials: z.string(),
        })
        .optional(),
      creditNote: z.string(),
      status,
      reviewRequested: z.boolean().optional(),
      reviewNote: z.string().optional(),
    }),
  ),
  media: z.array(
    z.object({
      id,
      recordId: id,
      type: z.enum(MEDIA_TYPES),
      modelFormat: z.enum(MODEL_FORMATS).optional(),
      narration: z
        .object({
          ...storedFile,
          credits: z.string(),
          transcript: z.string(),
          authorized: z.boolean(),
          captions: z.string().optional(),
        })
        .optional(),
      ...storedFile,
      alt: z.string(),
      attribution: z.string(),
      rights: z.enum(RIGHTS),
      authorization: z.string().optional(),
    }),
  ),
  rooms: z
    .array(
      z.object({
        id,
        name: z.string(),
        subtitle: z.string(),
        template: z.literal("corridor"),
        order: z
          .number()
          .int()
          .min(0)
          .max(ROOM_LIMIT - 1),
        wallSlots: z.number().int().min(1).max(ROOM_CAPACITY.wall).optional(),
        pedestalSlots: z
          .number()
          .int()
          .min(0)
          .max(ROOM_CAPACITY.objects)
          .optional(),
        artistIds: z.array(id).optional(),
        lights: z.array(light).optional(),
        ambience: z
          .object({
            wallColor: color,
            floorColor: color,
            floor: z.enum(FLOORS).optional(),
            ambient: z.number(),
          })
          .optional(),
      }),
    )
    .min(1)
    .max(ROOM_LIMIT),
  placements: z.array(
    z.object({
      id,
      roomId: id,
      recordId: id,
      mediaId: id,
      slotId: z.string(),
      presentation: z.enum(PRESENTATIONS).optional(),
      position: vector,
      rotation: vector,
      scale: vector,
    }),
  ),
  exhibition: z.object({
    id,
    title: z.string(),
    subtitle: z.string(),
    status,
    beginsAt: z.string(),
    endsAt: z.string(),
    notice: z.string(),
    books: z
      .array(
        z.object({
          id: z.string().min(1),
          title: z.string(),
          author: z.string(),
          // Never anything a browser could run.
          url: z.string().regex(/^https?:\/\//i),
          theme: z
            .enum(["artists", "zines", "archive", "theory"])
            .optional()
            .catch(undefined),
        }),
      )
      .optional(),
  }),
});
export const stateSchema = z.object({
  version: z.literal(3),
  revision: z.number().int().nonnegative(),
  draft: snapshotSchema,
  published: snapshotSchema,
});

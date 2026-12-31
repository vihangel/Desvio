import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestDatabase } from "./helpers/postgres";
import { createSeed } from "../src/infrastructure/local/seed";
import { applyPreset, newLight } from "../src/domain/lighting";
let db: PGlite;
const curator = "11111111-1111-4111-8111-111111111111";
const artistUser = "22222222-2222-4222-8222-222222222222";
const seed = createSeed().draft;
const artistId = seed.artists[0].id;
type Snapshot = typeof seed;
type State = { revision: number; draft: Snapshot; published: Snapshot };
beforeAll(async () => {
  db = await createTestDatabase();
  await db.query(
    "insert into auth.users(id,email) values($1,'cur@example.com'),($2,'artist@example.com')",
    [curator, artistUser],
  );
  await db.query("insert into public.desvio_memberships values($1,'curator')", [
    curator,
  ]);
  await db.query(
    "insert into public.desvio_artist_accounts(user_id,artist_id,email) values($1,$2,'artist@example.com')",
    [artistUser, artistId],
  );
  await as(curator);
  await edit("initialize", seed);
  const room = (await load()).draft.rooms[0];
  await edit("save_room", { ...room, artistIds: [artistId] });
}, 120000);
afterAll(async () => {
  await db?.close();
});
async function as(user: string) {
  await db.exec("reset role; set role authenticated;");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
}
async function load() {
  const { rows } = await db.query<{ state: State }>(
    "select public.desvio_load_collection() state",
  );
  return rows[0].state;
}
async function call(fn: string, operation: string, payload: unknown) {
  const { revision } = await load();
  const { rows } = await db.query<{ state: State }>(
    `select public.${fn}($1,$2::jsonb,$3) state`,
    [operation, JSON.stringify(payload), revision],
  );
  return rows[0].state;
}
const edit = (operation: string, payload: unknown) =>
  call("desvio_edit_collection", operation, payload);
const artist = (operation: string, payload: unknown) =>
  call("desvio_artist_edit", operation, payload);
async function layoutFor(roomIndex: number) {
  const { draft } = await load();
  const room = [...draft.rooms].sort((a, b) => a.order - b.order)[roomIndex];
  const placements = draft.placements.filter((p) => p.roomId === room.id);
  return { room, placements, draft };
}
it("saves a room's lights, colours and positions, keeping work statuses", async () => {
  await as(curator);
  const { room, placements, draft } = await layoutFor(0);
  const statuses = draft.records.map((r) => r.status);
  const preset = applyPreset("spotlit", room, placements);
  const [first] = placements;
  const state = await edit("save_room_layout", {
    roomId: room.id,
    ...preset,
    placements: [
      { ...first, position: [first.position[0], 2.3, first.position[2]] },
    ],
  });
  const saved = state.draft.rooms.find((r) => r.id === room.id)!;
  expect(saved.lights).toHaveLength(preset.lights.length);
  expect(saved.ambience?.ambient).toBe(0.45);
  expect(
    state.draft.placements.find((p) => p.id === first.id)?.position[1],
  ).toBe(2.3);
  expect(state.draft.records.map((r) => r.status)).toEqual(statuses);
  expect(
    state.published.rooms.find((r) => r.id === room.id)?.lights,
  ).toHaveLength(preset.lights.length);
});
it("rejects lights the app would also reject", async () => {
  await as(curator);
  const { room } = await layoutFor(0);
  const save = (lights: unknown[]) =>
    edit("save_room_layout", {
      roomId: room.id,
      lights,
      ambience: { wallColor: "#ffffff", floorColor: "#000000", ambient: 1 },
      placements: [],
    });
  await expect(
    save(Array.from({ length: 9 }, () => newLight("point"))),
  ).rejects.toThrow("8 luzes");
  await expect(
    save([{ ...newLight("point"), position: [0, 9, 0] }]),
  ).rejects.toThrow("dentro da sala");
  await expect(save([{ ...newLight("spot"), angle: 3 }])).rejects.toThrow(
    "Abertura",
  );
  await expect(
    save(
      Array.from({ length: 3 }, () => ({
        ...newLight("spot"),
        castShadow: true,
      })),
    ),
  ).rejects.toThrow("sombra");
});
it("lets an artist arrange their own room but not others", async () => {
  await as(artistUser);
  const mine = await layoutFor(0);
  const state = await artist("save_room_layout", {
    roomId: mine.room.id,
    lights: [newLight("spot")],
    ambience: {
      wallColor: "#333333",
      floorColor: "#222222",
      floor: "plush",
      ambient: 0.3,
    },
    placements: [],
  });
  const arranged = state.draft.rooms.find((r) => r.id === mine.room.id);
  expect(arranged?.lights).toHaveLength(1);
  // The database keeps the kind of floor as it is, without a migration.
  expect(arranged?.ambience?.floor).toBe("plush");
  await as(curator);
  const other = await layoutFor(1);
  await as(artistUser);
  await expect(
    artist("save_room_layout", {
      roomId: other.room.id,
      lights: [],
      ambience: { wallColor: "#333333", floorColor: "#222222", ambient: 0.3 },
      placements: [],
    }),
  ).rejects.toThrow("não está vinculada");
});
it("lets the curators return a work with a comment and approve it", async () => {
  await as(curator);
  const { draft } = await load();
  const work = draft.records.find((r) => r.status === "published")!;
  await expect(
    edit("review_record", { id: work.id, decision: "return", note: " " }),
  ).rejects.toThrow("Explique");
  let state = await edit("review_record", {
    id: work.id,
    decision: "return",
    note: "Faltam os créditos.",
  });
  let saved = state.draft.records.find((r) => r.id === work.id)!;
  expect(saved).toMatchObject({
    status: "draft",
    reviewNote: "Faltam os créditos.",
  });
  expect(state.published.records.some((r) => r.id === work.id)).toBe(false);
  state = await edit("review_record", { id: work.id, decision: "approve" });
  saved = state.draft.records.find((r) => r.id === work.id)!;
  expect(saved.status).toBe("published");
  expect(saved.reviewNote).toBeUndefined();
});
it("lets an artist change their own profile, but not the name", async () => {
  await as(artistUser);
  const before = (await load()).draft.artists.find((a) => a.id === artistId)!;
  const state = await artist("save_profile", {
    name: "Outro nome",
    bio: "Bio nova",
    location: "Cuiabá, MT",
    source: "",
  });
  const saved = state.draft.artists.find((a) => a.id === artistId)!;
  expect(saved).toMatchObject({
    name: before.name,
    bio: "Bio nova",
    location: "Cuiabá, MT",
  });
  await expect(
    artist("save_profile", {
      bio: "x",
      location: "",
      source: "",
      photo: { src: "javascript:x" },
    }),
  ).rejects.toThrow("Envie a foto ao Storage");
});
it("keeps what the map of artists says when the artist edits the profile", async () => {
  await as(curator);
  const onMap = {
    mapOnly: true,
    practice: "Pintura",
    birthYear: 1990,
    photo: { src: "https://example.com/foto.jpg" },
    links: [{ kind: "social", url: "https://example.com" }],
  };
  const saved = (state: State) =>
    state.draft.artists.find((a) => a.id === artistId);
  const current = saved(await load());
  expect(
    saved(await edit("save_artist", { ...current, ...onMap })),
  ).toMatchObject(onMap);
  await as(artistUser);
  expect(
    saved(
      await artist("save_profile", {
        photo: onMap.photo,
        location: "Cuiabá, MT",
        bio: "Bio",
        source: "",
      }),
    ),
  ).toMatchObject({ ...onMap, location: "Cuiabá, MT" });
});

import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "./helpers/postgres";
import { arrangeAsExhibited } from "../src/domain/arrangement";
import { ROOM_BOUNDS, ROOM_CAPACITY } from "../src/domain/constants";
import type { CollectionSnapshot, MediaType } from "../src/domain/entities";
import { floorPlan } from "../src/domain/floorPlan";
import { roomAmbience, roomLights } from "../src/domain/lighting";
import { placeOf, scenographyFor } from "../src/domain/scenography";
import { roomSlots, slotSupports } from "../src/domain/slots";
import { validateRoomScene } from "../src/domain/validation";
import { createSeed, seedId } from "../src/infrastructure/local/seed";
import { ENTRE_FIOS_TEXTS } from "../src/shared/entreFiosTexts";
import { standsInTheWay, viewingSpot } from "../src/gallery/walkPath";
const ROOM = seedId(10);
const room = createSeed().draft.rooms.find((r) => r.id === ROOM)!;
const scenography = scenographyFor(room)!;
const full = {
  ...room,
  wallSlots: ROOM_CAPACITY.wall,
  pedestalSlots: ROOM_CAPACITY.objects,
};
const work = (title: string, type: MediaType, slotId: string) => ({
  id: title,
  title,
  type,
  slotId,
});
describe("the room that recreates Entre Fios & Tramas", () => {
  it("keeps every place, light and colour within what the room accepts", () => {
    expect(() =>
      validateRoomScene({
        ...room,
        lights: roomLights(room),
        ambience: roomAmbience(room),
      }),
    ).not.toThrow();
    const slots = roomSlots(full);
    expect(new Set(slots.map((s) => s.id)).size).toBe(slots.length);
    for (const { id, position } of slots) {
      expect(Math.abs(position[0]), id).toBeLessThanOrEqual(ROOM_BOUNDS.side);
      expect(Math.abs(position[2]), id).toBeLessThanOrEqual(ROOM_BOUNDS.depth);
      expect(position[1], id).toBeLessThanOrEqual(ROOM_BOUNDS.maxHeight);
    }
    for (const place of scenography.places)
      for (const id of [place.frame, place.object].filter(Boolean))
        expect(
          slots.find((s) => s.id === id),
          `${place.work} ${id}`,
        ).toBeDefined();
  });
  it("has a place for each of the exhibition's works, and the video by the way in", () => {
    const works = scenography.places.filter((p) => !p.spare);
    expect(works.map((p) => p.work).sort()).toEqual(
      [
        "A Neca da Boneca",
        "Além das Amarras",
        "Anatomicamente Estigmatizada",
        "Aquendada",
        "Balaio de Bubu",
        "Brincando de boNECA",
        "Emaranhados Psíquicos",
        "Entre Fios & Tramas",
        "Olhar de Retorno",
        "Retificada",
        "TODAFEITAELAÉPERFEITA",
      ].sort(),
    );
    // The installation as a whole is not one of its works.
    expect(placeOf(scenography, "Casa das boNECAS")).toBeUndefined();
    const video = placeOf(scenography, "Emaranhados Psíquicos")!;
    expect(video.position[2]).toBeGreaterThan(5);
    expect(video.yaw).toBeCloseTo(Math.PI);
    expect(ENTRE_FIOS_TEXTS).toHaveLength(5);
  });
  it("recognises works by title, with or without accents", () => {
    const at = (title: string) => placeOf(scenography, title)?.work;
    expect(at("Alem das amarras")).toBe("Além das Amarras");
    expect(at("TODAFEITAELAÉPERFEITA?!")).toBe("TODAFEITAELAÉPERFEITA");
    expect(at("Entre Fios & Tramas: TRANSgressões de Gênero")).toBe(
      "Entre Fios & Tramas",
    );
    expect(at("Outra obra")).toBeUndefined();
  });
  it("takes each work to its place even when the room has few slots", () => {
    const works = [
      work("Balaio de Bubu", "model", "pedestal-front"),
      work("A Neca da Boneca", "model", "pedestal-back"),
      work("Outra obra", "image", "wall-left-0"),
      work("Retificada", "image", "wall-right-0"),
    ];
    const result = arrangeAsExhibited(room, works);
    expect(result.size).toBe(works.length);
    expect(new Set([...result.values()].map((m) => m.slotId)).size).toBe(4);
    for (const { id, type } of works)
      expect(
        roomSlots(room).some(
          (s) => s.id === result.get(id)!.slotId && slotSupports(s, type),
        ),
        id,
      ).toBe(true);
    expect(result.get("Balaio de Bubu")!.position[0]).toBeGreaterThan(4.5);
    expect(result.get("Retificada")!.slotId).toBe("wall-left-0");
    expect(result.get("A Neca da Boneca")).toMatchObject({
      slotId: "pedestal-front",
      position: [0, 1.7, 0.2],
      presentation: "floor",
    });
    // Rooms without a set are left alone.
    expect(arrangeAsExhibited({ ...room, id: "x" }, works).size).toBe(0);
  });
  it("has visitors look at hanging objects from where they face", () => {
    const placed = (slotId: string) => {
      const slot = roomSlots(full).find((s) => s.id === slotId)!;
      return {
        id: slotId,
        recordId: slotId,
        mediaId: slotId,
        roomId: ROOM,
        slotId,
        position: slot.position,
        rotation: slot.rotation,
        scale: slot.scale!,
      };
    };
    const onWall = placed("pedestal-3");
    const spot = viewingSpot(onWall);
    expect(spot.x - onWall.position[0]).toBeCloseTo(3);
    expect(spot.z).toBeCloseTo(onWall.position[2]);
    const centre = { x: 0, z: 0 };
    expect(standsInTheWay(onWall, centre)).toBe(false);
    expect(standsInTheWay(placed("pedestal-front"), centre)).toBe(true);
    expect(floorPlan([room]).spaces.some((s) => s.id === ROOM)).toBe(true);
  });
});
describe("in the database", () => {
  let db: PGlite;
  type State = {
    revision: number;
    draft: CollectionSnapshot;
    published: CollectionSnapshot;
  };
  const curator = "11111111-1111-4111-8111-111111111111";
  const load = async () =>
    (
      await db.query<{ state: State }>(
        "select public.desvio_load_collection() state",
      )
    ).rows[0].state;
  const edit = async (operation: string, payload: unknown) =>
    (
      await db.query<{ state: State }>(
        "select public.desvio_edit_collection($1,$2::jsonb,$3) state",
        [operation, JSON.stringify(payload), (await load()).revision],
      )
    ).rows[0].state;
  const asCurator = async () => {
    await db.exec("reset role; set role authenticated;");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      curator,
    ]);
  };
  beforeAll(async () => {
    db = await createTestDatabase(true);
    await db.query(
      "insert into auth.users(id,email) values($1,'cur@example.com')",
      [curator],
    );
    await db.query(
      "insert into public.desvio_memberships values($1,'curator')",
      [curator],
    );
  }, 120000);
  afterAll(async () => {
    await db?.close();
  });
  it("saves the exhibition's layout for the works already there", async () => {
    await asCurator();
    const { draft } = await load();
    const target = draft.rooms.find((r) => r.id === ROOM)!;
    const placements = draft.placements.filter((p) => p.roomId === ROOM);
    const mountings = arrangeAsExhibited(
      target,
      placements.map((p) => ({
        id: p.id,
        slotId: p.slotId,
        title: draft.records.find((r) => r.id === p.recordId)!.title,
        type: draft.media.find((m) => m.id === p.mediaId)!.type,
      })),
    );
    expect(mountings.size).toBe(5);
    const state = await edit("save_room_layout", {
      roomId: ROOM,
      lights: scenography.lights,
      ambience: scenography.ambience,
      placements: placements.map((p) => ({ ...p, ...mountings.get(p.id) })),
    });
    for (const p of state.published.placements.filter((p) => p.roomId === ROOM))
      expect(p).toMatchObject(mountings.get(p.id)!);
  });
  it("accepts up to ten 3D works in a room", async () => {
    await asCurator();
    const { draft } = await load();
    const target = draft.rooms.find((r) => r.id === ROOM)!;
    const state = await edit("save_room", { ...target, pedestalSlots: 10 });
    const base = state.draft.placements.find((p) => p.roomId === ROOM)!;
    const id = seedId(9000);
    const draftWork = (slotId: string) => ({
      record: {
        ...state.draft.records.find((r) => r.id === base.recordId)!,
        id,
        title: "Peça 3D",
        status: "draft",
      },
      media: {
        id: seedId(9001),
        recordId: id,
        type: "model",
        alt: "",
        attribution: "",
        rights: "demo",
      },
      placement: {
        ...base,
        id: seedId(9002),
        recordId: id,
        mediaId: seedId(9001),
        slotId,
        presentation: "floor",
      },
    });
    const saved = await edit("save_record", draftWork("pedestal-9"));
    expect(saved.draft.placements.some((p) => p.slotId === "pedestal-9")).toBe(
      true,
    );
    await expect(edit("save_record", draftWork("pedestal-10"))).rejects.toThrow(
      "posição 3D",
    );
    await expect(
      edit("save_room", { ...target, pedestalSlots: 11 }),
    ).rejects.toThrow("Sala inválida");
    await edit("delete_record", { id });
  });
  it("takes O Sol's works off the air without deleting them", async () => {
    const script = readFileSync(
      "supabase/scripts/desativar_obras_do_sol.sql",
      "utf8",
    );
    await asCurator();
    const before = await load();
    await db.exec("reset role");
    await db.exec(script);
    await asCurator();
    const after = await load();
    const titles = [
      "Manga Coração de Boi",
      "Homem-fruta, Homem-mato",
      "De Cara com Sol",
    ];
    expect(
      after.draft.records
        .filter((r) => r.status === "archived")
        .map((r) => r.title)
        .sort(),
    ).toEqual([...titles].sort());
    expect(after.draft.records).toHaveLength(before.draft.records.length);
    expect(after.published.records).toHaveLength(
      before.published.records.length - 3,
    );
    expect(after.published.records.some((r) => titles.includes(r.title))).toBe(
      false,
    );
    // Running it again changes nothing.
    await db.exec("reset role");
    await db.exec(script);
    await asCurator();
    expect((await load()).revision).toBe(after.revision);
  });
});

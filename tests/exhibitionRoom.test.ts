import type { PGlite } from "@electric-sql/pglite";
import { existsSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "./helpers/postgres";
import { arrangeAsExhibited } from "../src/domain/arrangement";
import { ROOM_BOUNDS, ROOM_CAPACITY } from "../src/domain/constants";
import type { CollectionSnapshot, MediaType } from "../src/domain/entities";
import { arrivalSpot, canStand, floorPlan } from "../src/domain/floorPlan";
import { roomAmbience, roomLights } from "../src/domain/lighting";
import {
  mountAt,
  placeOf,
  PLINTH,
  SCREEN,
  scenographyFor,
} from "../src/domain/scenography";
import { selectArtworks } from "../src/domain/selectors";
import { tourStops } from "../src/domain/tour";
import { roomSlots, slotSupports } from "../src/domain/slots";
import { createLinsckerPreview } from "../src/infrastructure/local/linsckerPreview";
import { validateRoomScene } from "../src/domain/validation";
import { createSeed, seedId } from "../src/infrastructure/local/seed";
import { ENTRE_FIOS_TEXTS } from "../src/shared/entreFiosTexts";
import { fitImage } from "../src/gallery/imageDimensions";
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
// Where the first scripts took the works, as in 2024. The artist has since drawn
// another route, and the last script, which knows both, takes them there.
const route = readFileSync(
  "supabase/scripts/percurso_sala_linscker.sql",
  "utf8",
);
interface Mount {
  slotId: string;
  presentation: "floor" | "frame";
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}
const steps: { obra: string; titulo: string; antes: Mount; depois: Mount }[] =
  JSON.parse(route.split("$obras$")[1]);
const in2024 = (title: string) =>
  steps.find((s) => s.titulo.startsWith(title))!.antes;
// The two pictures that became models: where each script says they were.
const mountIn = (script: string, name: "imagem" | "modelo"): Mount =>
  JSON.parse(script.split(`$${name}$`)[1]).montagem;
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
  it("hangs reliefs with their back on the wall, clear of each other", () => {
    const reliefs = scenography.places.filter((p) => p.depth);
    expect(reliefs.map((p) => p.work)).toEqual([
      "Olhar de Retorno",
      "Retificada",
      "TODAFEITAELAÉPERFEITA",
      "Anatomicamente Estigmatizada",
      "Balaio de Bubu",
    ]);
    for (const place of reliefs) {
      const { position, presentation } = mountAt(place, true);
      // On the far wall, or on one of the sides.
      const across = place.yaw === 0 ? 2 : 0;
      const wall = across ? 5.8 : 4.9;
      const back =
        Math.abs(position[across]) + (place.depth! * place.enlarged) / 2;
      expect(back, place.work).toBeGreaterThan(wall - 0.1);
      expect(back, place.work).toBeLessThan(wall - 0.04);
      expect(presentation).toBe("floor");
      const half = (p: typeof place) => (p.width * p.enlarged) / 2;
      for (const other of scenography.places)
        if (
          other !== place &&
          other.position[across] === place.position[across]
        )
          expect(
            Math.abs(other.position[2 - across] - place.position[2 - across]),
            `${place.work} / ${other.work}`,
          ).toBeGreaterThan(half(place) + half(other));
    }
  });
  it("hangs the photographs lying down, one metre wide, clear of the rest", () => {
    const place = placeOf(scenography, "Brincando de boNECA")!;
    const file = readFileSync("public/art/linscker/brincando-de-boneca.jpg");
    // The size is in the JPEG's start of frame.
    const at = file.indexOf(Buffer.from([0xff, 0xc0]));
    const size = {
      height: file.readUInt16BE(at + 5),
      width: file.readUInt16BE(at + 7),
    };
    expect(size.width).toBe(1800);
    const shown = fitImage(size);
    const [scale] = mountAt(place, false).scale;
    expect(shown.width * scale).toBeCloseTo(1, 2);
    expect(shown.height * scale).toBeCloseTo(0.6, 2);
    const half = (p: typeof place) => (p.width * p.enlarged) / 2;
    for (const other of scenography.places)
      if (other !== place && other.position[0] === place.position[0])
        expect(
          Math.abs(other.position[2] - place.position[2]) -
            half(place) -
            half(other),
          other.work,
        ).toBeGreaterThan(0.5);
  });
  it("floats the doll over people's heads, held by threads on its back", () => {
    const place = placeOf(scenography, "A Neca da Boneca")!;
    const { position, scale } = mountAt(place, true);
    // The model of tools/doll, 1.82 m long, comes 1.5 m long to be scaled.
    expect(scale[0] * 1.5).toBeCloseTo(1.82);
    const height = 1.07;
    // Its hand hangs at the height of people's eyes, its back is under the
    // cloths and the roof.
    expect(position[1]).toBeGreaterThanOrEqual(1.7);
    expect(position[1] + height).toBeLessThan(3);
    expect(place.ties).toHaveLength(7);
    for (const [x, y, z] of place.ties!) {
      expect(Math.abs(x)).toBeLessThan(1.82 / 2);
      expect(Math.abs(z)).toBeLessThan(0.3);
      expect(y).toBeGreaterThan(0.65);
      expect(y).toBeLessThanOrEqual(height);
    }
  });
  it("hides the works from whoever is outside, and leads round to them", () => {
    const plan = floorPlan([room]);
    const space = plan.spaces.find((s) => s.id === ROOM)!;
    const at = (x: number, z: number) => ({ x: space.x + x, z: space.z + z });
    const enter = arrivalSpot(space);
    expect(canStand(plan, enter)).toBe(true);
    // The wall with the title, wider than the doorway, is right in front.
    expect(SCREEN.left).toBeLessThan(-1.7);
    expect(SCREEN.right).toBeGreaterThan(1.7);
    for (const x of [-1.5, 0, 1.5])
      expect(canStand(plan, at(x, SCREEN.z))).toBe(false);
    // The passage is on the left; the far end is walled up.
    expect(canStand(plan, at(-3.7, SCREEN.z))).toBe(true);
    expect(canStand(plan, at(0, -5.9))).toBe(false);
    for (const place of scenography.places) {
      const [x, , z] = place.position;
      if (place.work === "Entre Fios & Tramas") continue;
      // Everything else is past it.
      expect(z < SCREEN.z || x > SCREEN.right, place.work).toBe(true);
    }
  });
  it("stands the corset on the pink furniture, as tall as a person", () => {
    const place = placeOf(scenography, "Além das Amarras")!;
    const { position, scale } = mountAt(place, true);
    expect(position).toEqual([PLINTH.x, PLINTH.height, PLINTH.z]);
    expect(scale[0] * 1.5).toBeCloseTo(1.74);
    expect(place.object).toBe("pedestal-2");
  });
  it("visits the works in the artist's order", () => {
    const preview = createLinsckerPreview(createSeed().published);
    const plan = floorPlan(preview.rooms);
    const titles = tourStops(
      selectArtworks(preview).filter((w) => w.roomId === ROOM),
      plan,
    ).map((w) => w.title);
    const order = scenography.places
      .filter((p) => !p.spare)
      .map((p) => titles.findIndex((t) => placeOf(scenography, t) === p))
      .filter((i) => i >= 0);
    expect(order).toEqual([...order.keys()]);
    expect(titles[1]).toBe("A Neca da Boneca");
    expect(titles.at(-1)).toBe("Emaranhados Psíquicos");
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
      position: [0, 1.7, -0.35],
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
    const onWall = placed("pedestal-5");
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
  it("mounts the room with a script just as the button in the admin does", async () => {
    const script = readFileSync(
      "supabase/scripts/montar_sala_linscker.sql",
      "utf8",
    );
    await asCurator();
    const { rooms } = (await load()).draft;
    const ids = rooms.map((r) => r.id);
    await edit("reorder_rooms", {
      ids: [...ids.filter((id) => id !== ROOM), ROOM],
    });
    const start = (await load()).draft;
    const target = start.rooms.find((r) => r.id === ROOM)!;
    const inRoom = start.placements.filter((p) => p.roomId === ROOM);
    const slots = [
      "wall-left-0",
      "wall-right-0",
      "wall-left-1",
      "wall-left-2",
      "wall-right-1",
    ];
    // As the works hung in the museum before.
    const before = await edit("save_room_layout", {
      roomId: ROOM,
      lights: scenography.lights,
      ambience: scenography.ambience,
      placements: inRoom.map((p, i) => ({
        ...p,
        slotId: slots[i],
        position: [-4.71, 2, 3.2 - i - target.order * 12],
        scale: [1, 1, 1],
      })),
    });
    await db.exec("reset role");
    await db.exec(script);
    await asCurator();
    const after = await load();
    expect(after.revision).toBe(before.revision + 1);
    // Two of them were still pictures.
    const pictures = {
      "A Neca da Boneca": "boneca_em_3d_linscker",
      Retificada: "retificada_em_3d_linscker",
    };
    const mountings = new Map(
      inRoom.map((p) => {
        const { title } = start.records.find((r) => r.id === p.recordId)!;
        const file = pictures[title as keyof typeof pictures];
        const mount = file
          ? mountIn(
              readFileSync(`supabase/scripts/${file}.sql`, "utf8"),
              "imagem",
            )
          : in2024(title);
        const [x, y, z] = mount.position;
        return [
          p.id,
          { ...mount, position: [x, y, z - target.order * 12] as const },
        ];
      }),
    );
    expect(mountings.size).toBe(5);
    for (const edition of [after.draft, after.published])
      for (const [id, mount] of mountings) {
        const found = edition.placements.find((p) => p.id === id)!;
        // The slot is only a name for the place: any free one will do.
        expect(found.presentation).toBe(mount.presentation);
        for (const key of ["position", "rotation", "scale"] as const)
          mount[key].forEach((n, i) =>
            expect(found[key]![i], `${id} ${key}`).toBeCloseTo(n, 6),
          );
      }
    const others = (edition: typeof before.draft) => ({
      ...edition,
      placements: edition.placements.filter((p) => p.roomId !== ROOM),
    });
    expect(others(after.draft)).toEqual(others(before.draft));
    await db.exec("reset role");
    await db.exec(script);
    await asCurator();
    expect((await load()).revision).toBe(after.revision);
  });
  it.each([
    ["adicionar_obras_3d_linscker.sql", [4, 5, 8], "pedestal-6"],
    ["adicionar_balaio_de_bubu.sql", [7], "pedestal-7"],
  ])(
    "adds 3D works by Linscker once, leaving everything else as it was: %s",
    async (file, numbers, lastSlot) => {
      const script = readFileSync(`supabase/scripts/${file}`, "utf8");
      const run = async () => {
        await db.exec("reset role");
        await db.exec(script);
        await asCurator();
        return load();
      };
      await asCurator();
      // Another room comes first, so depth has to count from this one's order.
      const { rooms } = (await load()).draft;
      const { draft: moved } = await edit("reorder_rooms", {
        ids: [...rooms.map((r) => r.id).filter((id) => id !== ROOM), ROOM],
      });
      const target = moved.rooms.find((r) => r.id === ROOM)!;
      expect(target.order).toBeGreaterThan(0);
      await edit("save_room", { ...target, pedestalSlots: 2 });
      const before = await load();
      const after = await run();
      expect(after.revision).toBe(before.revision + 1);

      // The same works, words and places as in the demonstration.
      const preview = createLinsckerPreview(createSeed().published);
      const roomNow = after.draft.rooms.find((r) => r.id === ROOM)!;
      expect(roomNow.pedestalSlots).toBe(Number(lastSlot.split("-")[1]) + 1);
      const added = numbers.map((n) => seedId(1000 + n));
      for (const edition of [after.draft, after.published])
        for (const id of added) {
          const record = edition.records.find((r) => r.id === id)!;
          const media = edition.media.find((m) => m.recordId === id)!;
          const placement = edition.placements.find((p) => p.recordId === id)!;
          const { status, ...shown } = record;
          expect(status).toBe("published");
          expect(preview.records.find((r) => r.id === id)).toMatchObject(shown);
          expect(preview.media.find((m) => m.recordId === id)).toMatchObject({
            type: "model",
            modelFormat: "glb",
            src: media.src,
            alt: media.alt,
            rights: media.rights,
          });
          expect(existsSync(`public${media.src}`), media.src).toBe(true);
          const mount = in2024(record.title);
          const [x, y, z] = mount.position;
          expect(placement).toMatchObject({
            roomId: ROOM,
            slotId: mount.slotId,
            presentation: "floor",
          });
          for (const [found, expected] of [
            [placement.position, [x, y, z - roomNow.order * 12]],
            [placement.rotation, mount.rotation],
            [placement.scale, mount.scale],
          ] as const)
            expected.forEach((n, i) => expect(found[i]).toBeCloseTo(n, 9));
        }

      // Without them, both editions are what they were.
      const without = (snapshot: CollectionSnapshot) => ({
        ...snapshot,
        records: snapshot.records.filter((r) => !added.includes(r.id)),
        media: snapshot.media.filter((m) => !added.includes(m.recordId)),
        placements: snapshot.placements.filter(
          (p) => !added.includes(p.recordId),
        ),
        rooms: snapshot.rooms.map((r) =>
          r.id === ROOM ? { ...r, pedestalSlots: 2 } : r,
        ),
      });
      expect(without(after.draft)).toEqual(before.draft);
      expect(without(after.published)).toEqual(before.published);
      expect(after.draft.records).toHaveLength(
        before.draft.records.length + numbers.length,
      );

      expect(await run()).toEqual(after);

      // All or nothing: a place already taken stops everything.
      for (const id of added) await edit("delete_record", { id });
      const base = before.draft.placements.find((p) => p.roomId === ROOM)!;
      const id = seedId(9100);
      await edit("save_record", {
        record: {
          ...before.draft.records.find((r) => r.id === base.recordId)!,
          id,
          title: "Outra peça",
          status: "draft",
        },
        media: {
          id: seedId(9101),
          recordId: id,
          type: "model",
          alt: "",
          attribution: "",
          rights: "demo",
        },
        placement: {
          ...base,
          id: seedId(9102),
          recordId: id,
          mediaId: seedId(9101),
          slotId: lastSlot,
          presentation: "floor",
        },
      });
      const taken = await load();
      await db.exec("reset role");
      await expect(db.exec(script)).rejects.toThrow("ocupada");
      await asCurator();
      expect(await load()).toEqual(taken);
      await edit("delete_record", { id });
    },
  );
  it("adds the photographs once, leaving everything else as it was", async () => {
    const script = readFileSync(
      "supabase/scripts/adicionar_brincando_de_boneca.sql",
      "utf8",
    );
    const run = async () => {
      await db.exec("reset role");
      await db.exec(script);
      await asCurator();
      return load();
    };
    await asCurator();
    const target = (await load()).draft.rooms.find((r) => r.id === ROOM)!;
    // Depth has to count from the room's order.
    expect(target.order).toBeGreaterThan(0);
    const before = await edit("save_room", { ...target, wallSlots: 3 });
    const after = await run();
    expect(after.revision).toBe(before.revision + 1);

    // The same work, words and place as in the demonstration.
    const preview = createLinsckerPreview(createSeed().published);
    const id = seedId(1009);
    const roomNow = after.draft.rooms.find((r) => r.id === ROOM)!;
    expect(roomNow.wallSlots).toBe(6);
    const mount = in2024("Brincando de boNECA");
    const [x, y, z] = mount.position;
    for (const edition of [after.draft, after.published]) {
      const record = edition.records.find((r) => r.id === id)!;
      const media = edition.media.find((m) => m.recordId === id)!;
      const placement = edition.placements.find((p) => p.recordId === id)!;
      expect(record).toEqual({
        ...preview.records.find((r) => r.id === id),
        status: "published",
      });
      expect(media).toEqual({
        ...preview.media.find((m) => m.recordId === id),
        attribution: media.attribution,
      });
      expect(existsSync(`public${media.src}`), media.src).toBe(true);
      expect(placement).toMatchObject({
        roomId: ROOM,
        slotId: mount.slotId,
        presentation: "frame",
      });
      for (const [found, expected] of [
        [placement.position, [x, y, z - roomNow.order * 12]],
        [placement.rotation, mount.rotation],
        [placement.scale, mount.scale],
      ] as const)
        expected.forEach((n, i) => expect(found[i]).toBeCloseTo(n, 9));
    }

    // Without it, both editions are what they were.
    const without = (snapshot: CollectionSnapshot) => ({
      ...snapshot,
      records: snapshot.records.filter((r) => r.id !== id),
      media: snapshot.media.filter((m) => m.recordId !== id),
      placements: snapshot.placements.filter((p) => p.recordId !== id),
      rooms: snapshot.rooms.map((r) =>
        r.id === ROOM ? { ...r, wallSlots: 3 } : r,
      ),
    });
    expect(without(after.draft)).toEqual(before.draft);
    expect(without(after.published)).toEqual(before.published);

    expect(await run()).toEqual(after);

    const refuses = async (reason: string) => {
      const start = await load();
      await db.exec("reset role");
      await expect(db.exec(script)).rejects.toThrow(reason);
      await asCurator();
      expect(await load()).toEqual(start);
    };
    // Another work has taken its place, or its name.
    await edit("delete_record", { id });
    const other = {
      id: seedId(9200),
      media: seedId(9201),
      placement: seedId(9202),
    };
    const added = {
      record: after.draft.records.find((r) => r.id === id)!,
      media: after.draft.media.find((m) => m.recordId === id)!,
      placement: after.draft.placements.find((p) => p.recordId === id)!,
    };
    const save = (title: string, slotId: string) =>
      edit("save_record", {
        record: { ...added.record, id: other.id, title },
        media: { ...added.media, id: other.media, recordId: other.id },
        placement: {
          ...added.placement,
          id: other.placement,
          recordId: other.id,
          mediaId: other.media,
          slotId,
        },
      });
    await save("Outra fotografia", "wall-left-5");
    await refuses("ocupada");
    await save("Brincando de Boneca", "wall-left-4");
    await refuses("Já existe uma obra");
  });
  it.each([
    [
      "A Neca da Boneca",
      "boneca_em_3d_linscker.sql",
      "Reconstituição 3D aproximada, feita pela equipe do museu a partir de fotos da exposição",
    ],
    [
      "Retificada",
      "retificada_em_3d_linscker.sql",
      "Modelo 3D fornecido pela equipe do museu; autoria do modelo não informada",
    ],
  ])(
    "changes the picture of %s for its 3D model once, and back if asked",
    async (title, file, credit) => {
      const script = readFileSync(`supabase/scripts/${file}`, "utf8");
      const back = script.replace(
        "voltar constant boolean:=false",
        "voltar constant boolean:=true",
      );
      expect(back).not.toBe(script);
      const run = async (sql: string) => {
        await db.exec("reset role");
        await db.exec(sql);
        await asCurator();
        return load();
      };
      const refused = async (sql: string, message: string) => {
        await asCurator();
        const was = await load();
        await db.exec("reset role");
        await expect(db.exec(sql)).rejects.toThrow(message);
        await asCurator();
        expect(await load()).toEqual(was);
      };
      await asCurator();
      const state = await load();
      const work = state.draft.records.find((r) => r.title === title)!;
      const room = state.draft.rooms.find((r) => r.id === ROOM)!;
      expect(room.order).toBeGreaterThan(0);
      const mine = (edition: CollectionSnapshot) => ({
        media: edition.media.find((m) => m.recordId === work.id)!,
        placement: edition.placements.find((p) => p.recordId === work.id)!,
      });
      const save = (change: Partial<CollectionSnapshot["placements"][0]>) => {
        const { media, placement } = mine(state.draft);
        return edit("save_record", {
          record: { ...work, status: "published" },
          media,
          placement: { ...placement, ...change },
        });
      };
      // Anywhere else, it was moved by someone: the script leaves it alone.
      const mountedAs = (model: boolean) => {
        const mount = mountIn(script, model ? "modelo" : "imagem");
        const [x, y, z] = mount.position;
        return {
          ...mount,
          position: [x, y, z - room.order * 12] as [number, number, number],
        };
      };
      await save({ ...mountedAs(false), slotId: "wall-right-2" });
      await refused(script, "não está como esperado");
      await save(mountedAs(false));
      // Nor does it push another work out of its new place.
      const id = seedId(9200);
      await edit("save_record", {
        record: { ...work, id, title: "Outra peça", status: "draft" },
        media: {
          id: seedId(9201),
          recordId: id,
          type: "model",
          alt: "",
          attribution: "",
          rights: "demo",
        },
        placement: {
          ...mine(state.draft).placement,
          id: seedId(9202),
          recordId: id,
          mediaId: seedId(9201),
          slotId: mountedAs(true).slotId,
          presentation: "floor",
        },
      });
      await refused(script, "ocupada");
      await edit("delete_record", { id });
      const before = await load();
      // There is nothing to undo yet.
      expect(await run(back)).toEqual(before);

      const after = await run(script);
      expect(after.revision).toBe(before.revision + 1);
      const preview = createLinsckerPreview(createSeed().published);
      for (const edition of [after.draft, after.published]) {
        const { media, placement } = mine(edition);
        const shown = mine(preview).media;
        expect(media).toMatchObject({
          type: "model",
          modelFormat: "glb",
          src: shown.src,
          alt: shown.alt,
          rights: "preview",
        });
        expect(media.attribution).toContain(credit);
        const { position, scale, ...mount } = mountedAs(true);
        expect(placement).toMatchObject(mount);
        position.forEach((n, i) =>
          expect(placement.position[i]).toBeCloseTo(n, 9),
        );
        scale.forEach((n, i) => expect(placement.scale[i]).toBeCloseTo(n, 9));
      }
      expect(existsSync(`public${mine(after.draft).media.src}`)).toBe(true);
      const others = (edition: CollectionSnapshot) => ({
        ...edition,
        media: edition.media.filter((m) => m.recordId !== work.id),
        placements: edition.placements.filter((p) => p.recordId !== work.id),
      });
      expect(others(after.draft)).toEqual(others(before.draft));
      expect(others(after.published)).toEqual(others(before.published));
      expect(await run(script)).toEqual(after);

      // Back to the picture, just as it was.
      const returned = await run(back);
      expect(returned.draft).toEqual(before.draft);
      expect(returned.published).toEqual(before.published);
      expect(await run(back)).toEqual(returned);
    },
  );
  it("corrects what is said of the doll once, sparing what was edited", async () => {
    const sql = (name: string) =>
      readFileSync(`supabase/scripts/${name}_linscker.sql`, "utf8");
    const run = async (script: string) => {
      await db.exec("reset role");
      await db.exec(script);
      await asCurator();
      return load();
    };
    const fix = sql("creditos_da_boneca");
    // The words the museum has today, before the doll was finished.
    const now = sql("boneca_em_3d")
      .replace(
        "com a genitália de tecido simplificada",
        "sem a genitália de tecido da obra original",
      )
      .replace(
        ", do quadril pende a genitália de tecido, um cilindro costurado,",
        "",
      );
    expect(now).not.toBe(sql("boneca_em_3d"));
    await db.exec("reset role");
    await expect(db.exec(fix)).rejects.toThrow("há 0");
    const before = await run(now);
    const after = await run(fix);
    expect(after.revision).toBe(before.revision + 1);
    const doll = (edition: CollectionSnapshot) =>
      edition.media.find((m) => m.src?.endsWith("a-neca-da-boneca.glb"))!;
    const shown = doll(createLinsckerPreview(createSeed().published));
    for (const edition of ["draft", "published"] as const) {
      const { alt, attribution, ...rest } = doll(after[edition]);
      expect(alt).toBe(shown.alt);
      expect(attribution).toContain("com a genitália de tecido simplificada");
      expect(attribution).toContain("Autorização editorial pendente.");
      expect(doll(before[edition])).toMatchObject(rest);
      const others = (state: typeof after) => ({
        ...state[edition],
        media: state[edition].media.filter(
          (m) => m.id !== shown.id && m.src !== shown.src,
        ),
      });
      expect(others(after)).toEqual(others(before));
    }
    expect(await run(fix)).toEqual(after);
  });
  it("takes the works along the artist's route once, and back if asked", async () => {
    const back = route.replace(
      "voltar constant boolean:=false",
      "voltar constant boolean:=true",
    );
    expect(back).not.toBe(route);
    const run = async (sql: string) => {
      await db.exec("reset role");
      await db.exec(sql);
      await asCurator();
      return load();
    };
    await asCurator();
    // Everything where it was in the museum, in a room that is not the first.
    const start = (await load()).draft;
    const target = start.rooms.find((r) => r.id === ROOM)!;
    expect(target.order).toBeGreaterThan(0);
    await edit("save_room", { ...target, pedestalSlots: 8, wallSlots: 6 });
    const preview = createLinsckerPreview(createSeed().published);
    for (const p of start.placements.filter((p) => p.roomId === ROOM))
      await edit("delete_record", { id: p.recordId });
    for (const { obra, antes } of steps) {
      const placement = preview.placements.find((p) => p.recordId === obra)!;
      const [x, y, z] = antes.position;
      await edit("save_record", {
        record: {
          ...preview.records.find((r) => r.id === obra)!,
          status: "published",
        },
        media:
          obra === seedId(1003)
            ? {
                id: placement.mediaId,
                recordId: obra,
                ...JSON.parse(route.split("$imagem$")[1]),
              }
            : preview.media.find((m) => m.recordId === obra)!,
        placement: {
          ...placement,
          ...antes,
          position: [x, y, z - target.order * 12],
        },
      });
    }
    const before = await load();
    const after = await run(route);
    expect(after.revision).toBe(before.revision + 1);
    for (const edition of [after.draft, after.published]) {
      const placed = edition.placements.filter((p) => p.roomId === ROOM);
      const mountings = arrangeAsExhibited(
        target,
        placed.map((p) => ({
          id: p.id,
          slotId: p.slotId,
          title: edition.records.find((r) => r.id === p.recordId)!.title,
          type: edition.media.find((m) => m.id === p.mediaId)!.type,
        })),
      );
      expect(placed).toHaveLength(steps.length);
      for (const p of placed) {
        const mount = mountings.get(p.id)!;
        expect(p).toMatchObject({
          slotId: mount.slotId,
          presentation: mount.presentation,
        });
        for (const key of ["position", "rotation", "scale"] as const)
          mount[key]!.forEach((n, i) =>
            expect(p[key]![i], `${p.recordId} ${key}`).toBeCloseTo(n, 6),
          );
      }
      const figure = edition.media.find((m) => m.recordId === seedId(1003))!;
      const shown = createLinsckerPreview(createSeed().published).media.find(
        (m) => m.recordId === seedId(1003),
      )!;
      expect(figure).toMatchObject({
        type: "model",
        modelFormat: "glb",
        src: shown.src,
        alt: shown.alt,
      });
      expect(figure.attribution).toContain("não é o arquivo da artista");
      expect(existsSync(`public${figure.src}`)).toBe(true);
    }
    expect(await run(route)).toEqual(after);
    // Moved by someone since: the script leaves everything alone.
    const moved = after.draft.placements.find(
      (p) => p.recordId === steps[0].obra,
    )!;
    const returned = await run(back);
    expect(returned.draft).toEqual(before.draft);
    expect(returned.published).toEqual(before.published);
    await edit("save_record", {
      record: returned.draft.records.find((r) => r.id === steps[0].obra)!,
      media: returned.draft.media.find((m) => m.recordId === steps[0].obra)!,
      placement: {
        ...returned.draft.placements.find((p) => p.id === moved.id)!,
        position: [-4.8, 1.5, 1 - target.order * 12],
      },
    });
    const was = await load();
    await db.exec("reset role");
    await expect(db.exec(route)).rejects.toThrow("não está como esperado");
    await asCurator();
    expect(await load()).toEqual(was);
  });
});

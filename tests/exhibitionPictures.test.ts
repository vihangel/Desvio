// @vitest-environment node
import { existsSync, readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "./helpers/postgres";
import type { CollectionSnapshot } from "../src/domain/entities";
import { mountAt, placeOf, scenographyFor } from "../src/domain/scenography";
import { selectArtworks } from "../src/domain/selectors";
import { createLinsckerPreview } from "../src/infrastructure/local/linsckerPreview";
import { createSeed, seedId } from "../src/infrastructure/local/seed";
import { albumOf } from "../src/shared/artworkPhotos";
import {
  CATALOGUE,
  CATALOGUE_SECTIONS,
  cataloguePage,
  sectionAt,
} from "../src/shared/exhibitionCatalogue";
const ROOM = seedId(10);
const preview = createLinsckerPreview(createSeed().published);
const works = selectArtworks(preview).filter((w) => w.roomId === ROOM);
const onDisk = (src: string) => existsSync(`public${src}`);
describe("the pictures of Entre Fios & Tramas", () => {
  it("leaves no work of the room with a drawing in its place", () => {
    expect(works).toHaveLength(11);
    for (const { image, modelUrl, title } of works) {
      const src = (image ?? modelUrl)!;
      expect(src, title).toContain("/art/linscker/");
      expect(onDisk(src), src).toBe(true);
    }
  });
  it("has photographs of every work, each with its description and credit", () => {
    for (const work of works) {
      const album = albumOf(work.id)!;
      expect(album.credit, work.title).not.toBe("");
      expect(album.photos.length, work.title).toBeGreaterThan(1);
      for (const { src, mini, alt } of album.photos) {
        expect(onDisk(src), src).toBe(true);
        expect(onDisk(mini), mini).toBe(true);
        expect(alt.length, src).toBeGreaterThan(20);
      }
    }
    expect(albumOf(seedId(999))).toBeUndefined();
  });
  it("has every page of the catalogue, and opens it at the work", () => {
    for (let page = 1; page <= CATALOGUE.pages; page++)
      expect(onDisk(cataloguePage(page)), `${page}`).toBe(true);
    expect(onDisk(cataloguePage(CATALOGUE.pages + 1))).toBe(false);
    const pages = CATALOGUE_SECTIONS.map((s) => s.page);
    expect(pages).toEqual([...pages].sort((a, b) => a - b));
    expect(sectionAt(1).title).toBe("Capa");
    expect(sectionAt(27).title).toBe("Aquendada");
    expect(sectionAt(CATALOGUE.pages).title).toBe("Ficha técnica");
    for (const section of CATALOGUE_SECTIONS) {
      expect(section.text.join("").length, section.title).toBeGreaterThan(20);
      if (section.recordId)
        expect(albumOf(section.recordId)!.page).toBe(section.page);
    }
  });
});
describe("the script that puts them in the museum", () => {
  const script = readFileSync(
    "supabase/scripts/imagens_que_faltavam_linscker.sql",
    "utf8",
  );
  const back = script.replace(
    "voltar constant boolean:=false",
    "voltar constant boolean:=true",
  );
  const curator = "00000000-0000-4000-8000-00000000f001";
  interface State {
    draft: CollectionSnapshot;
    published: CollectionSnapshot;
    revision: number;
  }
  let db: PGlite;
  const load = async () =>
    (
      await db.query<{ state: State }>(
        "select public.desvio_load_collection() state",
      )
    ).rows[0].state;
  const asCurator = async () => {
    await db.exec("reset role; set role authenticated;");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      curator,
    ]);
  };
  const run = async (sql: string) => {
    await db.exec("reset role");
    await db.exec(sql);
    await asCurator();
    return load();
  };
  const edit = async (operation: string, payload: unknown) =>
    (
      await db.query<{ state: State }>(
        "select public.desvio_edit_collection($1,$2::jsonb,$3) state",
        [operation, JSON.stringify(payload), (await load()).revision],
      )
    ).rows[0].state;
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
    await asCurator();
  }, 120000);
  afterAll(async () => {
    await db?.close();
  });
  it("changes the two drawings and adds the missing work, and undoes it", async () => {
    const before = await load();
    const after = await run(script);
    expect(after.revision).toBe(before.revision + 1);
    const added = seedId(1006);
    const place = placeOf(scenographyFor({ id: ROOM } as never)!, "Aquendada")!;
    for (const edition of [after.draft, after.published]) {
      for (const id of [seedId(100), seedId(101), added]) {
        const { attribution, src, alt, rights } = edition.media.find(
          (m) => m.recordId === id,
        )!;
        // Aquendada has since become a model, by another script.
        const expected =
          id === added
            ? JSON.parse(script.split("$midia$")[1])
            : preview.media.find((m) => m.recordId === id);
        expect(expected).toMatchObject({
          attribution,
          src,
          alt,
          rights,
        });
      }
      expect(edition.records.find((r) => r.id === added)).toEqual({
        ...preview.records.find((r) => r.id === added),
        status: "published",
      });
      const room = edition.rooms.find((r) => r.id === ROOM)!;
      const found = edition.placements.find((p) => p.recordId === added)!;
      const mount = mountAt(place, false);
      expect(found).toMatchObject({ roomId: ROOM, slotId: place.frame });
      mount.position[2] -= room.order * 12;
      for (const key of ["position", "rotation", "scale"] as const)
        mount[key].forEach((n, i) => expect(found[key]![i]).toBeCloseTo(n, 9));
    }
    // Nothing else moved.
    const others = (s: CollectionSnapshot) => ({
      records: s.records.filter((r) => r.id !== added),
      media: s.media.filter(
        (m) => ![seedId(100), seedId(101), added].includes(m.recordId),
      ),
      placements: s.placements.filter((p) => p.recordId !== added),
    });
    expect(others(after.draft)).toEqual(others(before.draft));
    expect(others(after.published)).toEqual(others(before.published));
    expect(await run(script)).toEqual(after);
    const undone = await run(back);
    const without = ({ rooms: _, ...rest }: CollectionSnapshot) => rest;
    expect(without(undone.draft)).toEqual(without(before.draft));
    expect(without(undone.published)).toEqual(without(before.published));
    expect(await run(back)).toEqual(undone);
  });
  it("stops if the pictures or the place are not as expected", async () => {
    const start = await load();
    const refuses = async (reason: string) => {
      const was = await load();
      await db.exec("reset role");
      await expect(db.exec(script)).rejects.toThrow(reason);
      await asCurator();
      expect(await load()).toEqual(was);
    };
    const draft = (id: string) => ({
      record: start.draft.records.find((r) => r.id === id)!,
      media: start.draft.media.find((m) => m.recordId === id)!,
      placement: start.draft.placements.find((p) => p.recordId === id)!,
    });
    const poster = draft(seedId(100));
    await edit("save_record", {
      ...poster,
      placement: { ...poster.placement, slotId: "wall-right-4" },
    });
    await refuses("já está ocupada");
    await edit("save_record", {
      ...poster,
      media: { ...poster.media, src: "/art/linscker/retificada.png" },
    });
    await refuses("não é a esperada");
  });
});

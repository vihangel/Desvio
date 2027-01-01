// @vitest-environment node
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestDatabase } from "./helpers/postgres";
import type { CollectionSnapshot } from "../src/domain/entities";
import { mountAt, placeOf, scenographyFor } from "../src/domain/scenography";
import { createLinsckerPreview } from "../src/infrastructure/local/linsckerPreview";
import { createSeed, seedId } from "../src/infrastructure/local/seed";
const WORK = seedId(1006);
const script = (name: string) =>
  readFileSync(`supabase/scripts/${name}_linscker.sql`, "utf8");
const change = script("aquendada_em_3d");
const back = change.replace(
  "voltar constant boolean:=false",
  "voltar constant boolean:=true",
);
type State = { draft: CollectionSnapshot; published: CollectionSnapshot };
let db: PGlite;
const load = async () =>
  (
    await db.query<{ state: State }>(
      "select public.desvio_load_collection() state",
    )
  ).rows[0].state;
const run = async (sql: string) => {
  await db.exec("reset role");
  await db.exec(sql);
  await db.exec("set role authenticated;");
  return load();
};
beforeAll(async () => {
  const curator = "00000000-0000-4000-8000-00000000f001";
  db = await createTestDatabase(true);
  await db.query(
    "insert into auth.users(id,email) values($1,'cur@example.com')",
    [curator],
  );
  await db.query("insert into public.desvio_memberships values($1,'curator')", [
    curator,
  ]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    curator,
  ]);
}, 120000);
afterAll(async () => {
  await db?.close();
});
it("puts Aquendada on its table in 3D, and brings the photograph back", async () => {
  await db.exec("reset role");
  await expect(db.exec(change)).rejects.toThrow("não está montada");
  const before = await run(script("imagens_que_faltavam"));
  const after = await run(change);
  const preview = createLinsckerPreview(createSeed().published);
  for (const edition of [after.draft, after.published]) {
    const { type, src, alt, attribution } = edition.media.find(
      (m) => m.recordId === WORK,
    )!;
    expect(preview.media.find((m) => m.recordId === WORK)).toMatchObject({
      type,
      src,
      alt,
      attribution,
    });
    const room = edition.rooms.find((r) => r.id === seedId(10))!;
    const place = placeOf(scenographyFor(room)!, "Aquendada")!;
    const mount = mountAt(place, true);
    mount.position[2] -= room.order * 12;
    const found = edition.placements.find((p) => p.recordId === WORK)!;
    expect(found).toMatchObject({
      slotId: place.object,
      presentation: mount.presentation,
    });
    for (const key of ["position", "rotation", "scale"] as const)
      mount[key].forEach((n, i) => expect(found[key]![i]).toBeCloseTo(n, 9));
  }
  const others = (s: CollectionSnapshot) => ({
    records: s.records,
    media: s.media.filter((m) => m.recordId !== WORK),
    placements: s.placements.filter((p) => p.recordId !== WORK),
  });
  expect(others(after.published)).toEqual(others(before.published));
  expect(await run(change)).toEqual(after);
  const undone = await run(back);
  expect(undone.published.media).toEqual(before.published.media);
  expect(undone.published.placements).toEqual(before.published.placements);
});
it("knows the texts of the figure, before and now", () => {
  const was = JSON.parse(script("percurso_sala").split("$modelo$")[1]).alt;
  const now = createLinsckerPreview(createSeed().published).media.find(
    (m) => m.recordId === seedId(1003),
  )!.alt;
  const [, before, , after] = change.split("$t$");
  expect(before).toBe(was);
  expect(after).toBe(now);
});

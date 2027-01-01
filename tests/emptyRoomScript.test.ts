import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CollectionSnapshot } from "../src/domain/entities";
import { seedId } from "../src/infrastructure/local/seed";
import { createTestDatabase } from "./helpers/postgres";
describe("the script that empties the room", () => {
  const curator = "10000000-0000-4000-8000-000000000001";
  const WORK = seedId(104);
  type State = {
    draft: CollectionSnapshot;
    published: CollectionSnapshot;
    revision: number;
  };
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
  const run = async () => {
    await db.exec("reset role");
    await db.exec(
      readFileSync("supabase/scripts/desativar_transformacao.sql", "utf8"),
    );
    await asCurator();
    return load();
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
  it("takes only that work off the air, and the admin brings it back", async () => {
    await asCurator();
    const before = await load();
    const shown = before.published.records.map((r) => r.id);
    expect(shown).toContain(WORK);
    const after = await run();
    expect(after.revision).toBe(before.revision + 1);
    expect(after.draft).toEqual({
      ...before.draft,
      records: before.draft.records.map((r) =>
        r.id === WORK ? { ...r, status: "archived" } : r,
      ),
    });
    expect(after.published.rooms).toEqual(before.published.rooms);
    expect(after.published.records.map((r) => r.id)).toEqual(
      shown.filter((id) => id !== WORK),
    );
    // Running it again changes nothing.
    expect((await run()).revision).toBe(after.revision);
    await db.query("select public.desvio_edit_collection($1,$2::jsonb,$3)", [
      "set_record_status",
      JSON.stringify({ id: WORK, status: "published" }),
      after.revision,
    ]);
    const back = await load();
    expect(back.draft).toEqual(before.draft);
    expect(back.published.records.map((r) => r.id).sort()).toEqual(
      [...shown].sort(),
    );
  });
});

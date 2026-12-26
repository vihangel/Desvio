import { afterAll, beforeAll, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import type { CollectionSnapshot } from "../src/domain/entities";
import { createTestDatabase } from "./helpers/postgres";
const FIX = readFileSync(
  "supabase/scripts/textos_em_linguagem_simples.sql",
  "utf8",
);
const PHRASES = [
  [
    "Síntese editorial a partir do texto da artista no",
    "Texto do museu, a partir do que a artista escreveu no",
  ],
  [
    "Videoarte de 2024 listada no catálogo Panorama 7, cujo texto aborda as relações entre ego, id e superego.",
    "Videoarte sobre as relações entre ego, id e superego, apresentada no catálogo Panorama 7.",
  ],
];
type State = {
  draft: CollectionSnapshot;
  published: CollectionSnapshot;
  revision: number;
};
const curator = "10000000-0000-4000-8000-000000000001";
let db: PGlite;
const run = async (sql = "") => {
  await db.exec("reset role");
  if (sql) await db.exec(sql);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    curator,
  ]);
  await db.exec("set role authenticated");
  const { rows } = await db.query<{ s: State }>(
    "select public.desvio_load_collection() s",
  );
  return rows[0].s;
};
beforeAll(async () => {
  db = await createTestDatabase(true);
  await db.query("insert into auth.users(id,email) values($1,$2)", [
    curator,
    "cur@example.com",
  ]);
  await db.query("insert into public.desvio_memberships values($1,'curator')", [
    curator,
  ]);
}, 120000);
afterAll(async () => {
  await db?.close();
});
it("puts the technical sentences in plain words, once, and nothing else", async () => {
  const before = await run();
  const after = await run(FIX);
  expect(after.revision).toBe(before.revision + 1);
  for (const edition of ["draft", "published"] as const) {
    const [old, now] = [before[edition], after[edition]];
    expect(old.exhibition.notice).toContain("Prévia curatorial");
    expect(now).toEqual({
      ...old,
      exhibition: { ...old.exhibition, notice: "" },
      records: old.records.map((r) => ({
        ...r,
        description: PHRASES.reduce(
          (text, [technical, plain]) => text.replace(technical, plain),
          r.description,
        ),
      })),
    });
    expect(now.records).not.toEqual(old.records);
  }
  expect(await run(FIX)).toEqual(after);
});

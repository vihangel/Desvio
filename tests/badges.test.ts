import { readFileSync } from "node:fs";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { calledName, readBadge, type MyBadge } from "../src/domain/badges";
import { visitorId } from "../src/domain/chat";
import { createTestDatabase } from "./helpers/postgres";
const ids = {
  linscker: "aaaaaaaa-0000-4000-8000-000000000001",
  angel: "aaaaaaaa-0000-4000-8000-000000000002",
  ana: "aaaaaaaa-0000-4000-8000-000000000003",
  nameless: "aaaaaaaa-0000-4000-8000-000000000004",
};
type Account = keyof typeof ids;
const visit = (letter: string) => letter.repeat(48);
const script = () =>
  readFileSync("supabase/scripts/equipe_do_museu.sql", "utf8")
    .replace("EMAIL_DA_LINSCKER", "Linscker@example.com")
    .replace("EMAIL_DE_ANGEL", "angel@example.com")
    .replace("EMAIL_DO_MUSEU", "museu@example.com");
describe("badges in the database", () => {
  let db: PGlite;
  const as = async (role: string, user = "") => {
    await db.exec(`reset role; set role ${role};`);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user,
    ]);
  };
  const value = async <T>(sql: string, params: unknown[] = []) =>
    (await db.query<{ v: T }>(`select ${sql} v`, params)).rows[0].v;
  const wear = async (who: Account, letter: string, choice?: boolean) => {
    await as("authenticated", ids[who]);
    return value<MyBadge>("public.desvio_badge_wear($1,$2)", [
      visit(letter),
      choice ?? null,
    ]);
  };
  // As any visitor sees them.
  const seen = async (...letters: string[]) => {
    await as("anon");
    return value<object[]>("public.desvio_badges_read($1)", [
      await Promise.all(letters.map((l) => visitorId(visit(l)))),
    ]);
  };
  const told = async () => {
    await db.exec("reset role");
    return (await db.query("select * from realtime.messages")).rows.length;
  };
  beforeAll(async () => {
    db = await createTestDatabase();
    for (const [name, id] of Object.entries(ids))
      await db.query("insert into auth.users(id,email) values($1,$2)", [
        id,
        `${name}@example.com`,
      ]);
    await db.exec(
      "alter table auth.users add column created_at timestamptz default now()",
    );
    await db.query(
      "insert into public.desvio_memberships values($1,'curator')",
      [ids.linscker],
    );
    const results = await db.exec(script());
    expect(results.at(-1)!.rows.map((r) => [r.pessoa, r.situacao])).toEqual([
      ["Angel", "pronta: admin e crachá"],
      ["Linscker", "pronta: admin e crachá"],
      ["Museu do Desvio", "FALTA CRIAR A CONTA"],
    ]);
  }, 120000);
  beforeEach(async () => {
    await db.exec(
      "reset role; truncate public.desvio_badges, public.desvio_badge_choices, realtime.messages; truncate public.desvio_chat_members cascade; update public.desvio_chat_settings set enabled=true;",
    );
    await db.query(
      "insert into public.desvio_chat_members(user_id,name) values($1,'Ana')",
      [ids.ana],
    );
  });
  afterAll(async () => void (await db?.close()));
  it("gives the team access and nobody else", async () => {
    await db.exec("reset role");
    const { rows } = await db.query(
      "select user_id,role from public.desvio_memberships order by 1",
    );
    expect(rows).toEqual([
      { user_id: ids.linscker, role: "admin" },
      { user_id: ids.angel, role: "admin" },
    ]);
  });
  it("shows the team's badge as soon as they enter, and never their address", async () => {
    expect(await wear("linscker", "a")).toMatchObject({ shown: true });
    const badges = await seen("a", "b");
    expect(badges).toEqual([
      {
        person: await visitorId(visit("a")),
        name: "Linscker",
        title: "Coordenadora Museológica",
        look: "linscker",
      },
    ]);
    expect(JSON.stringify(badges)).not.toMatch(/example|aaaaaaaa/);
    expect(await told()).toBe(1);
    // The same again is no news.
    await wear("linscker", "a");
    expect(await told()).toBe(1);
    await wear("linscker", "a", false);
    expect(await seen("a")).toEqual([]);
  });
  it("shows visitors' names only when they choose to", async () => {
    expect(await wear("ana", "c")).toEqual({
      badge: { name: "Ana" },
      shown: false,
    });
    expect(await seen("c")).toEqual([]);
    await wear("ana", "c", true);
    expect(await seen("c")).toEqual([
      { person: await visitorId(visit("c")), name: "Ana" },
    ]);
    // Remembered on the next visit.
    expect(await wear("ana", "d")).toMatchObject({ shown: true });
    expect(await wear("nameless", "e", true)).toEqual({
      badge: null,
      shown: false,
    });
  });
  it("takes visitors' badges away with a block or with the chat", async () => {
    await wear("ana", "c", true);
    await wear("angel", "b");
    await db.exec(
      "reset role; update public.desvio_chat_settings set enabled=false",
    );
    expect(await seen("b", "c")).toMatchObject([{ name: "Angel" }]);
    await db.exec(
      "reset role; update public.desvio_chat_settings set enabled=true; update public.desvio_chat_members set blocked_at=now()",
    );
    expect(await seen("b", "c")).toMatchObject([{ name: "Angel" }]);
  });
  it("comes off after signing out", async () => {
    await wear("angel", "b");
    await as("anon");
    await value("public.desvio_badge_take_off($1)", [visit("b")]);
    expect(await seen("b")).toEqual([]);
  });
  it("cannot be claimed, listed or written by visitors", async () => {
    await as("anon");
    await expect(
      value("public.desvio_badge_wear($1)", [visit("a")]),
    ).rejects.toThrow("permission denied");
    await as("authenticated", ids.ana);
    for (const table of ["team", "badges", "badge_choices"])
      for (const sql of ["select * from", "delete from"])
        await expect(db.query(`${sql} public.desvio_${table}`)).rejects.toThrow(
          "permission denied",
        );
    await expect(
      value("desvio_private.badge_of($1)", [ids.angel]),
    ).rejects.toThrow("permission denied");
    await expect(value("public.desvio_badge_wear('x')")).rejects.toThrow(
      "Visita inválida",
    );
  });
});
it("tells visitors from the team by how they are called", () => {
  expect(calledName("Quati")).toBe("Quati");
  expect(calledName("Quati", { name: "Linscker" })).toBe("Linscker · Quati");
  expect(
    calledName("Quati", { name: "Linscker", title: "x", look: "linscker" }),
  ).toBe("Linscker");
  expect(readBadge({ name: "A", look: "angel" })).toEqual({ name: "A" });
  expect(readBadge(null)).toBeNull();
});
it("keeps the addresses of the team out of the repository", () => {
  expect(
    readFileSync("supabase/scripts/equipe_do_museu.sql", "utf8"),
  ).not.toMatch(/\w@\w/);
});

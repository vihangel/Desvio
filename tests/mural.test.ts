import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  boardSpots,
  foldName,
  onBoard,
  type Mural,
  type MuralModeration,
  type MuralReview,
  type MuralService,
  type SignResult,
} from "../src/domain/mural";
import { LocalMural } from "../src/infrastructure/local/LocalMural";
import { createTestDatabase } from "./helpers/postgres";
const curator = "11111111-1111-4111-8111-111111111111";
const secret = (letter: string) => letter.repeat(48);
const person = (letter: string, name: string, another = false) => ({
  secret: secret(letter),
  name,
  another,
});
let db: PGlite;
const as = async (role: string, user = "", address = "") => {
  await db.exec(`reset role; set role ${role};`);
  await db.query(
    "select set_config('request.jwt.claim.sub',$1,false), set_config('request.headers',$2,false)",
    [user, address && JSON.stringify({ "cf-connecting-ip": address })],
  );
};
const value = async <T>(sql: string, params: unknown[] = []) =>
  (await db.query<{ v: T }>(`select ${sql} v`, params)).rows[0].v;
// The same calls the site makes, each with the role that makes it.
const remote: MuralService & MuralModeration = {
  read: async (own) => {
    await as("anon");
    return value<Mural>("public.desvio_mural_read($1)", [own]);
  },
  sign: async ({ secret: own, name, another }) => {
    await as("anon");
    return value<SignResult>("public.desvio_mural_sign($1,$2,$3)", [
      own,
      name,
      another,
    ]);
  },
  erase: async (own) => {
    await as("anon");
    return value<Mural>("public.desvio_mural_erase($1)", [own]);
  },
  review: async () => {
    await as("authenticated", curator);
    return value<MuralReview>("public.desvio_mural_review()");
  },
  moderate: async (action, target) => {
    await as("authenticated", curator);
    return value<MuralReview>("public.desvio_mural_moderate($1,$2)", [
      action,
      target ?? null,
    ]);
  },
};
const memory = () => {
  const kept = new Map<string, string>();
  return new LocalMural(() => ({
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, text) => void kept.set(key, text),
  }));
};
beforeAll(async () => {
  db = await createTestDatabase();
  await db.query(
    "insert into auth.users(id,email) values($1,'cur@example.com')",
    [curator],
  );
  await db.query("insert into public.desvio_memberships values($1,'curator')", [
    curator,
  ]);
}, 120000);
afterAll(async () => void (await db?.close()));
describe.each([
  ["database", () => remote],
  ["demo", memory],
])("signatures in the %s", (_, create) => {
  let wall: MuralService & MuralModeration;
  beforeEach(async () => {
    await db.exec("reset role; truncate public.desvio_signatures;");
    wall = create();
  });
  it("shows a name to everyone only after it is approved", async () => {
    const signed = (await wall.sign(person("a", "  Bia\n Souza "))) as Mural;
    expect(signed.mine).toMatchObject({ name: "Bia Souza", status: "pending" });
    expect(signed.signatures).toEqual([]);
    expect(onBoard(signed)).toEqual([signed.mine]);
    const { signatures } = await wall.review();
    await wall.moderate("approve", signatures[0].id);
    const seen = await wall.read(secret("b"));
    expect(seen).toMatchObject({
      total: 1,
      mine: null,
      signatures: [{ name: "Bia Souza" }],
    });
    expect(JSON.stringify(seen)).not.toContain(secret("a"));
    await wall.moderate("hide", signatures[0].id);
    expect((await wall.read(secret("b"))).total).toBe(0);
  });
  it("asks before repeating a name, and keeps the first signature", async () => {
    const first = (await wall.sign(person("a", "José da Silva"))) as Mural;
    const again = await wall.sign(person("b", "jose  DA silva"));
    expect(again).toEqual({
      known: { name: "José da Silva", at: first.mine!.at },
    });
    expect((await wall.review()).signatures).toHaveLength(1);
    // Someone else with the same name.
    await wall.sign(person("b", "Jose da Silva", true));
    expect((await wall.review()).signatures).toHaveLength(2);
    // The oldest is still the one asked about.
    expect(await wall.sign(person("c", "José da Silva"))).toEqual(again);
  });
  it("keeps the first signature of whoever signs twice", async () => {
    await wall.sign(person("a", "Bia"));
    const twice = (await wall.sign(person("a", "Beatriz"))) as Mural;
    expect(twice.mine).toMatchObject({ name: "Bia" });
    expect((await wall.review()).signatures).toHaveLength(1);
  });
  it("lets people take their own name off, and nobody else's", async () => {
    await wall.sign(person("a", "Bia"));
    await wall.erase(secret("b"));
    expect((await wall.read(secret("a"))).mine).not.toBeNull();
    expect((await wall.erase(secret("a"))).mine).toBeNull();
    expect((await wall.review()).signatures).toEqual([]);
  });
  it("approves all that wait without bringing back what was hidden", async () => {
    await wall.sign(person("a", "Bia"));
    await wall.sign(person("b", "Caio"));
    await wall.sign(person("c", "Spam"));
    const spam = (await wall.review()).signatures.find(
      (s) => s.name === "Spam",
    )!;
    await wall.moderate("hide", spam.id);
    await wall.moderate("approve_all");
    const { signatures } = await wall.read(secret("d"));
    expect(signatures.map((s) => s.name).sort()).toEqual(["Bia", "Caio"]);
    await wall.moderate("erase", spam.id);
    expect((await wall.review()).signatures).toHaveLength(2);
  });
});
describe("signatures in the database", () => {
  beforeEach(() =>
    db.exec("reset role; truncate public.desvio_signatures;").then(() => {}),
  );
  it("keeps visitors out of the table and of the curators' tools", async () => {
    for (const role of ["anon", "authenticated"]) {
      await as(role);
      await expect(
        db.query("select * from public.desvio_signatures"),
      ).rejects.toThrow("permission denied");
      await expect(value("public.desvio_mural_review()")).rejects.toThrow(
        /permission|curadoria/,
      );
      await expect(
        value("public.desvio_mural_moderate('approve_all')"),
      ).rejects.toThrow(/permission|curadoria/);
    }
  });
  it("refuses empty or long names and invalid secrets", async () => {
    await expect(remote.sign(person("a", " \u200b "))).rejects.toThrow("40");
    await expect(remote.sign(person("a", "a".repeat(41)))).rejects.toThrow(
      "40",
    );
    await expect(
      remote.sign({ secret: "curto", name: "Bia", another: false }),
    ).rejects.toThrow("inválida");
  });
  it("holds back a flood from one network, and forgets it in a day", async () => {
    const from = async (n: number, address: string) => {
      await as("anon", "", address);
      return value<SignResult>("public.desvio_mural_sign($1,$2,false)", [
        n.toString(16).padStart(48, "0"),
        `Pessoa ${n}`,
      ]);
    };
    for (let n = 0; n < 60; n++) await from(n, "1.1.1.1");
    expect(await from(60, "1.1.1.1")).toEqual({ error: "slow" });
    expect(await from(61, "2.2.2.2")).toHaveProperty("mine.name", "Pessoa 61");
    await db.exec(
      "reset role; update public.desvio_signatures set created_at=now()-interval '2 days';",
    );
    expect(await from(62, "1.1.1.1")).toHaveProperty("mine.name", "Pessoa 62");
    await db.exec("reset role");
    expect(
      await value(
        "(select count(*)::int from public.desvio_signatures where origin is not null)",
      ),
    ).toBe(1);
  });
});
it("sees the same name through accents, capitals and spaces", () => {
  expect(foldName(" JOÃO   Conceição ")).toBe(foldName("joao conceicao"));
  expect(foldName("Ana")).not.toBe(foldName("Anna"));
});
it("writes the names inside the board, each on its own place", () => {
  const size = { width: 3, height: 1.75 };
  const names = Array.from({ length: 40 }, (_, i) => ({
    id: crypto.randomUUID(),
    name: `Pessoa ${i}`,
    at: "2026-12-25T12:00:00Z",
  }));
  const spots = boardSpots(names, size);
  expect(spots).toHaveLength(28);
  for (const { x, y } of spots) {
    expect(Math.abs(x)).toBeLessThan(size.width / 2 - 0.3);
    expect(Math.abs(y)).toBeLessThan(size.height / 2 - 0.09);
  }
  for (const [i, a] of spots.entries())
    for (const b of spots.slice(i + 1))
      expect(Math.abs(a.x - b.x) > 0.6 || Math.abs(a.y - b.y) > 0.18).toBe(
        true,
      );
  expect(boardSpots(names, size)).toEqual(spots);
  // A single name has the wall for itself.
  const [only] = boardSpots(names.slice(0, 1), size);
  expect(Math.hypot(only.x, only.y)).toBeLessThan(0.05);
});

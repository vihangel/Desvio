import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ChatReview, ChatRoom } from "../src/domain/chat";
import { visitorId } from "../src/domain/chat";
import { createTestDatabase } from "./helpers/postgres";
const curator = "11111111-1111-4111-8111-111111111111";
const visit = (letter: string) => letter.repeat(48);
describe("messages in the database", () => {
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
  const say = (who = "a", text = "Oi!", space = "sala") =>
    value<ChatRoom & { error?: string }>(
      "public.desvio_chat_say($1,1,2,$2,$3)",
      [visit(who), space, text],
    );
  const read = (space = "sala") =>
    value<ChatRoom>("public.desvio_chat_read($1)", [space]);
  const moderate = (action: string, target: string | null = null) =>
    value<ChatReview>("public.desvio_chat_moderate($1,$2)", [action, target]);
  beforeAll(async () => {
    db = await createTestDatabase();
    await db.query(
      "insert into auth.users(id,email) values($1,'cur@example.com')",
      [curator],
    );
    await db.query(
      "insert into public.desvio_memberships values($1,'curator')",
      [curator],
    );
  }, 120000);
  beforeEach(async () => {
    await db.exec(
      "reset role; truncate public.desvio_chat_messages, public.desvio_chat_blocks, realtime.messages; update public.desvio_chat_settings set enabled=true;",
    );
  });
  afterAll(async () => void (await db?.close()));
  it("starts switched off", async () => {
    const fresh = await createTestDatabase();
    const { rows } = await fresh.query(
      "select public.desvio_chat_read('sala') room",
    );
    expect(rows).toEqual([{ room: { enabled: false, messages: [] } }]);
    await fresh.close();
  }, 60000);
  it("carries a message to those in the same space", async () => {
    await as("anon", "", "1.1.1.1");
    const room = await say("a", "  Que\nlindo\u202e 🏳️‍⚧️ ");
    expect(room.messages).toMatchObject([
      {
        text: "Que lindo 🏳️‍⚧️",
        animal: 1,
        color: 2,
        // Whoever speaks is recognised in the 3D scene, and cannot be faked.
        person: await visitorId(visit("a")),
      },
    ]);
    expect(await read()).toEqual(room);
    expect((await read("outra")).messages).toEqual([]);
    await db.exec("reset role");
    // Realtime keeps what it is given: the text must not be there.
    expect((await db.query("select * from realtime.messages")).rows).toEqual([
      {
        topic: "museu-conversa",
        event: "changed",
        payload: { space: "sala" },
        private: false,
      },
    ]);
  });
  it("keeps visitors out of the tables and of the curators' tools", async () => {
    for (const role of ["anon", "authenticated"]) {
      await as(role);
      for (const table of ["settings", "messages", "blocks"])
        await expect(
          db.query(`select * from public.desvio_chat_${table}`),
        ).rejects.toThrow("permission denied");
      await expect(value("desvio_private.chat_tell('sala')")).rejects.toThrow(
        "permission denied",
      );
      await expect(moderate("disable")).rejects.toThrow(/permission|curadoria/);
      await expect(value("public.desvio_chat_review()")).rejects.toThrow(
        /permission|curadoria/,
      );
    }
  });
  it("refuses what is empty, too long or without a valid visit", async () => {
    await as("anon");
    await expect(say("a", " \n\u200b ")).rejects.toThrow("140");
    await expect(say("a", "x".repeat(141))).rejects.toThrow("140");
    await expect(say("z")).rejects.toThrow("Visita inválida");
    await expect(say("a", "oi", "sala;x")).rejects.toThrow();
  });
  it("slows down whoever writes too much", async () => {
    await as("anon", "", "1.1.1.1");
    for (let i = 0; i < 8; i++) await say();
    expect(await say()).toEqual({ error: "slow" });
    for (const who of ["b", "c", "d", "e"])
      for (let i = 0; i < 8; i++) await say(who);
    expect(await say("f")).toEqual({ error: "slow" });
    await as("anon", "", "2.2.2.2");
    expect((await say("f")).messages.length).toBeGreaterThan(0);
  });
  it("lets the curators hide a message, block a person and switch it off", async () => {
    await as("anon", "", "1.1.1.1");
    await say("a", "primeira");
    await say("a", "segunda");
    await as("anon", "", "2.2.2.2");
    await say("b", "outra");
    await as("authenticated", curator);
    const review = await value<ChatReview>("public.desvio_chat_review()");
    const id = (text: string) =>
      review.messages.find((m) => m.text === text)!.id;
    await moderate("hide", id("primeira"));
    const texts = async () => (await read()).messages.map((m) => m.text);
    expect(await texts()).toEqual(["segunda", "outra"]);
    await moderate("show", id("primeira"));
    expect(await texts()).toHaveLength(3);
    await moderate("block", id("segunda"));
    const blocked = await moderate("block", id("segunda"));
    expect(await texts()).toEqual(["outra"]);
    expect(blocked.blocks).toHaveLength(1);
    expect(blocked.messages.map((m) => [m.text, m.blocked]).sort()).toEqual([
      ["outra", false],
      ["primeira", true],
      ["segunda", true],
    ]);
    // Opening the site again gives a new name, but not a new network.
    await as("anon", "", "1.1.1.1");
    expect(await say("c")).toEqual({ error: "blocked" });
    await as("anon", "", "3.3.3.3");
    expect(await say("a")).toEqual({ error: "blocked" });
    expect((await say("d")).messages).toHaveLength(2);
    await as("authenticated", curator);
    expect((await moderate("unblock", blocked.blocks[0].id)).blocks).toEqual(
      [],
    );
    expect((await moderate("disable")).enabled).toBe(false);
    await as("anon");
    expect(await say()).toEqual({ error: "off" });
    expect(await read()).toEqual({ enabled: false, messages: [] });
  });
  it("does not block everyone when the network is unknown", async () => {
    await as("anon");
    await say("a");
    await as("authenticated", curator);
    const { messages } = await value<ChatReview>("public.desvio_chat_review()");
    await moderate("block", messages[0].id);
    await as("anon");
    expect(await say("a")).toEqual({ error: "blocked" });
    expect((await say("b")).messages).toHaveLength(1);
  });
  it("erases messages after a day", async () => {
    await as("anon");
    await say();
    await db.exec(
      "reset role; update public.desvio_chat_messages set created_at=now()-interval '25 hours'",
    );
    await as("anon");
    await read();
    await db.exec("reset role");
    expect(
      await value("(select count(*)::int from public.desvio_chat_messages)"),
    ).toBe(0);
  });
});

import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ChatMember, ChatReview, ChatRoom } from "../src/domain/chat";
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
  // Someone with an account, signed in.
  const account = (letter: string) =>
    "aaaaaaaa-0000-4000-8000-00000000000" + parseInt(letter, 16).toString(16);
  const member = (letter: string, address = "") =>
    as("authenticated", account(letter), address);
  const value = async <T>(sql: string, params: unknown[] = []) =>
    (await db.query<{ v: T }>(`select ${sql} v`, params)).rows[0].v;
  const say = (who = "a", text = "Oi!", space = "sala") =>
    value<ChatRoom & { error?: string }>(
      "public.desvio_chat_say($1,1,2,$2,$3)",
      [visit(who), space, text],
    );
  const read = (space = "sala") =>
    value<ChatRoom>("public.desvio_chat_read($1)", [space]);
  const join = (name: string) =>
    value<ChatMember>("public.desvio_chat_join($1)", [name]);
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
    for (const letter of "abcdef")
      await db.query("insert into auth.users(id,email) values($1,$2)", [
        account(letter),
        `${letter}@example.com`,
      ]);
  }, 120000);
  beforeEach(async () => {
    await db.exec(
      "reset role; truncate public.desvio_chat_members cascade; truncate public.desvio_chat_messages, public.desvio_chat_blocks, realtime.messages; update public.desvio_chat_settings set enabled=true;",
    );
    for (const letter of "abcdef")
      await db.query(
        "insert into public.desvio_chat_members(user_id,name) values($1,$2)",
        [account(letter), `Pessoa ${letter}`],
      );
  });
  afterAll(async () => void (await db?.close()));
  it("starts switched off", async () => {
    const fresh = await createTestDatabase();
    const { rows } = await fresh.query(
      "select public.desvio_chat_read('sala') room",
    );
    expect(rows).toEqual([
      { room: { enabled: false, accounts: true, messages: [] } },
    ]);
    await fresh.close();
  }, 60000);
  it("carries a message to those in the same space", async () => {
    await member("a", "1.1.1.1");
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
    expect(JSON.stringify(room)).not.toMatch(/Pessoa|example/);
    await as("anon");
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
      for (const table of ["settings", "messages", "blocks", "members"])
        await expect(
          db.query(`select * from public.desvio_chat_${table}`),
        ).rejects.toThrow("permission denied");
      await expect(value("desvio_private.chat_tell('sala')")).rejects.toThrow(
        "permission denied",
      );
      await expect(
        value("desvio_private.chat_forget($1)", [account("a")]),
      ).rejects.toThrow("permission denied");
      await expect(moderate("disable")).rejects.toThrow(/permission|curadoria/);
      await expect(value("public.desvio_chat_review()")).rejects.toThrow(
        /permission|curadoria/,
      );
    }
  });
  it("refuses what is empty, too long or without a valid visit", async () => {
    await member("a");
    await expect(say("a", " \n\u200b ")).rejects.toThrow("140");
    await expect(say("a", "x".repeat(141))).rejects.toThrow("140");
    await expect(say("z")).rejects.toThrow("Visita inválida");
    await expect(say("a", "oi", "sala;x")).rejects.toThrow();
  });
  it("slows down whoever writes too much", async () => {
    await member("a", "1.1.1.1");
    for (let i = 0; i < 8; i++) await say();
    // Opening the site again does not give more messages.
    expect(await say("f")).toEqual({ error: "slow" });
    for (const who of ["b", "c", "d", "e"]) {
      await member(who, "1.1.1.1");
      for (let i = 0; i < 8; i++) await say(who);
    }
    await member("f", "1.1.1.1");
    expect(await say("f")).toEqual({ error: "slow" });
    await member("f", "2.2.2.2");
    expect((await say("f")).messages.length).toBeGreaterThan(0);
  });
  it("lets the curators hide a message, block a person and switch it off", async () => {
    await member("a", "1.1.1.1");
    await say("a", "primeira");
    await say("a", "segunda");
    await member("b", "2.2.2.2");
    await say("b", "outra");
    await as("authenticated", curator);
    const review = await value<ChatReview>("public.desvio_chat_review()");
    expect(review.messages[0].author).toEqual({
      name: "Pessoa b",
      email: "b@example.com",
    });
    expect(review.members).toHaveLength(6);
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
    expect(blocked.members!.filter((m) => m.blocked)).toMatchObject([
      { id: account("a"), name: "Pessoa a" },
    ]);
    expect(blocked.messages.map((m) => [m.text, m.blocked]).sort()).toEqual([
      ["outra", false],
      ["primeira", true],
      ["segunda", true],
    ]);
    // Opening the site again, or elsewhere, does not help.
    await member("a", "3.3.3.3");
    expect(await say("c")).toEqual({ error: "blocked" });
    // Others on the same network go on, but nobody new comes from it.
    await member("d", "1.1.1.1");
    expect((await say("d")).messages).toHaveLength(2);
    await as("authenticated", curator, "1.1.1.1");
    await expect(join("Curadoria")).rejects.toThrow("nesta rede");
    await as("authenticated", curator, "2.2.2.2");
    expect((await join("Curadoria")).name).toBe("Curadoria");
    const free = await moderate("unblock", account("a"));
    expect(free.members!.some((m) => m.blocked)).toBe(false);
    await as("authenticated", curator, "1.1.1.1");
    await join("Curadoria");
    expect((await moderate("disable")).enabled).toBe(false);
    await member("a");
    expect(await say()).toEqual({ error: "off" });
    expect(await read()).toEqual({
      enabled: false,
      accounts: true,
      messages: [],
    });
  });
  it("only lets people with an account and a name write", async () => {
    await as("anon");
    expect(await say()).toEqual({ error: "account" });
    await expect(join("Ana")).rejects.toThrow("permission denied");
    await expect(value("public.desvio_chat_me()")).rejects.toThrow(
      "permission denied",
    );
    await as("authenticated", curator);
    expect(await value("public.desvio_chat_me()")).toEqual({
      email: "cur@example.com",
      name: null,
      blocked: false,
    });
    expect(await say()).toEqual({ error: "account" });
    await expect(join(" \u200b ")).rejects.toThrow("Escreva seu nome");
    await expect(join("x".repeat(61))).rejects.toThrow("Escreva seu nome");
    expect((await join("  Ana\nLima ")).name).toBe("Ana Lima");
    expect((await say()).messages).toHaveLength(1);
  });
  it("gives an account of the chat nothing of the admin", async () => {
    await member("a");
    expect(await value("public.desvio_whoami()")).toEqual({
      role: null,
      artistId: null,
    });
    expect(await value("public.desvio_is_editor()")).toBe(false);
    const mine = await value("public.desvio_load_collection()");
    await as("anon");
    expect(await value("public.desvio_load_collection()")).toEqual(mine);
  });
  it("does not make an administrator of whoever signs up", async () => {
    await db.exec(
      "insert into public.desvio_memberships select id,'admin' from auth.users where email='f@example.com'; insert into desvio_private.admin_bootstrap(email) values('first@example.com') on conflict(singleton) do update set email=excluded.email, claimed_by=null; insert into auth.users(id,email,email_confirmed_at) values('99999999-9999-4999-8999-999999999999','first@example.com',now());",
    );
    expect(
      await value(
        "(select count(*)::int from public.desvio_memberships where user_id='99999999-9999-4999-8999-999999999999')",
      ),
    ).toBe(0);
    await db.exec("delete from public.desvio_memberships where role='admin'");
  });
  it("erases an account with what it wrote, but not a curator's access", async () => {
    const exists = async (id: string) => {
      await db.exec("reset role");
      return value<boolean>("exists(select 1 from auth.users where id=$1)", [
        id,
      ]);
    };
    await member("e");
    await say("e");
    await value("public.desvio_chat_leave()");
    // Its session still works for a while, for nothing.
    expect(await value("public.desvio_chat_me()")).toBeNull();
    expect(await say("e")).toEqual({ error: "account" });
    expect((await read()).messages).toEqual([]);
    expect(await exists(account("e"))).toBe(false);
    await as("authenticated", curator);
    await join("Curadoria");
    await value("public.desvio_chat_leave()");
    expect(await exists(curator)).toBe(true);
    await as("authenticated", curator);
    const { members } = await moderate("remove", account("d"));
    expect(members!.some((m) => m.name === "Pessoa d")).toBe(false);
    expect(await exists(account("d"))).toBe(false);
    await member("a");
    await expect(moderate("remove", account("b"))).rejects.toThrow("curadoria");
    // For the other tests.
    await db.exec("reset role");
    for (const letter of "de")
      await db.query("insert into auth.users(id,email) values($1,$2)", [
        account(letter),
        `${letter}@example.com`,
      ]);
  });
  it("erases messages after a day", async () => {
    await member("a");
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

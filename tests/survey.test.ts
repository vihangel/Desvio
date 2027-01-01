import type { PGlite } from "@electric-sql/pglite";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  given,
  QUESTIONS,
  spreadsheet,
  type SurveyResults,
} from "../src/domain/survey";
import { visitMemory } from "../src/shared/visitMemory";
import { createTestDatabase } from "./helpers/postgres";
const curator = "aaaaaaaa-0000-4000-8000-000000000001";
describe("the survey in the database", () => {
  let db: PGlite;
  const as = async (role: string, user = "") => {
    await db.exec(`reset role; set role ${role};`);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      user,
    ]);
  };
  const answer = (answers: object, agreed = true) =>
    db.query("select public.desvio_survey_answer($1,$2)", [
      JSON.stringify(answers),
      agreed,
    ]);
  const results = async () => {
    await as("authenticated", curator);
    const { rows } = await db.query<{ v: SurveyResults }>(
      "select public.desvio_survey_results() v",
    );
    return rows[0].v;
  };
  beforeAll(async () => {
    db = await createTestDatabase();
    await db.query("insert into auth.users(id,email) values($1,$2)", [
      curator,
      "curadoria@example.com",
    ]);
    await db.query(
      "insert into public.desvio_memberships values($1,'curator')",
      [curator],
    );
  }, 120000);
  beforeEach(() =>
    db.exec(
      "reset role; truncate public.desvio_survey_answers, public.desvio_survey_origins; select set_config('request.headers','',false)",
    ),
  );
  it("takes every option of the site", async () => {
    await as("anon");
    for (const { id, options } of QUESTIONS)
      for (const [option] of options) await answer({ [id]: option });
    const { total, counts } = await results();
    expect(total).toBe(QUESTIONS.flatMap((q) => q.options).length);
    for (const { id, options } of QUESTIONS)
      expect(counts![id]).toEqual(
        Object.fromEntries(options.map(([option]) => [option, 1])),
      );
  });
  it("only shows totals, and from five answers on", async () => {
    await as("anon");
    for (let i = 0; i < 4; i++) await answer({ age: "18-24" });
    expect(await results()).toEqual({ total: 4, counts: null });
    await as("anon");
    await answer({ age: "18-24", region: "sul" });
    expect(await results()).toEqual({
      total: 5,
      counts: { age: { "18-24": 5 }, region: { sul: 1 } },
    });
  });
  it("needs the agreement, an answer and a known option", async () => {
    await as("anon");
    await expect(answer({ age: "18-24" }, false)).rejects.toThrow();
    await expect(answer({})).rejects.toThrow();
    await expect(answer({ age: "cem" })).rejects.toThrow();
    await expect(
      answer({ age: "menos-18", gender: "travesti" }),
    ).rejects.toThrow();
  });
  it("keeps the answers away from everyone else", async () => {
    await as("anon");
    await expect(
      db.query("select * from public.desvio_survey_answers"),
    ).rejects.toThrow();
    await expect(
      db.query("select public.desvio_survey_results()"),
    ).rejects.toThrow();
    await as("authenticated", "aaaaaaaa-0000-4000-8000-000000000009");
    await expect(
      db.query("select public.desvio_survey_results()"),
    ).rejects.toThrow();
  });
  it("stops a flood without leaving the network with the answers", async () => {
    await db.query("select set_config('request.headers',$1,false)", [
      JSON.stringify({ "cf-connecting-ip": "203.0.113.9" }),
    ]);
    await as("anon");
    for (let i = 0; i < 60; i++) await answer({ age: "18-24" });
    await expect(answer({ age: "18-24" })).rejects.toThrow(/rede/);
    await db.exec("reset role");
    const { rows } = await db.query<object>(
      "select * from public.desvio_survey_answers limit 1",
    );
    expect(Object.keys(rows[0])).toEqual([
      "id",
      "month",
      ...QUESTIONS.map((q) => q.id),
    ]);
  });
});
describe("the survey in the site", () => {
  it("does not ask teenagers the rest, nor sends what they had chosen", () => {
    expect(
      given({ age: "menos-18", region: "sul", gender: "travesti" }),
    ).toEqual({ age: "menos-18", region: "sul" });
  });
  it("invites again only after a month", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => kept.get(key) ?? null,
        setItem: (key: string, value: string) => kept.set(key, value),
      },
    });
    const now = Date.parse("2027-01-02");
    expect(visitMemory.resting(now)).toBe(false);
    visitMemory.rest(now);
    expect(visitMemory.resting(now + 29 * 86400000)).toBe(true);
    expect(visitMemory.resting(now + 31 * 86400000)).toBe(false);
    vi.unstubAllGlobals();
  });
  it("makes a spreadsheet of the totals", () => {
    expect(spreadsheet({ age: { "18-24": 3, "25-34": 1 } })).toContain(
      "Idade;18 a 24 anos;3;75%",
    );
  });
});

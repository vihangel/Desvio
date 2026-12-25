import { describe, expect, it, vi } from "vitest";
import { newVisit, visitorId } from "../src/domain/chat";
import { LocalChat } from "../src/infrastructure/local/LocalChat";
import type { RemoteClient } from "../src/infrastructure/supabase/client";
import { SupabaseChat } from "../src/infrastructure/supabase/SupabaseChat";
const demo = () => {
  const kept = new Map<string, string>();
  return new LocalChat(() => ({
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
  }));
};
const message = (visit: string, text = "Oi!") => ({
  visit,
  animal: 1,
  color: 2,
  space: "sala",
  text,
});
describe("messages", () => {
  it("never shows others the secret of a visit", async () => {
    const visit = newVisit();
    expect(visit).toMatch(/^[0-9a-f]{48}$/);
    const id = await visitorId(visit);
    expect(id).toMatch(/^[0-9a-f]{24}$/);
    expect(visit).not.toContain(id);
  });
  it("follows the same rules in the demo", async () => {
    const chat = demo();
    const [a, b] = [newVisit(), newVisit()];
    expect(await chat.say(message(a))).toEqual({ error: "off" });
    await chat.moderate("enable");
    await chat.say(message(a));
    await chat.say(message(b, "Olá!"));
    const { messages } = await chat.review();
    expect((await chat.read("sala")).messages).toHaveLength(2);
    expect((await chat.read("outra")).messages).toEqual([]);
    const { blocks } = await chat.moderate(
      "block",
      messages.find((m) => m.text === "Oi!")!.id,
    );
    expect((await chat.read("sala")).messages.map((m) => m.text)).toEqual([
      "Olá!",
    ]);
    expect(await chat.say(message(a))).toEqual({ error: "blocked" });
    await chat.moderate("unblock", blocks[0].id);
    expect(await chat.say(message(a))).toMatchObject({ enabled: true });
  });
  it("calls the functions of the database by their names", async () => {
    const rpc = vi.fn(async () => ({
      data: { enabled: true, messages: [] },
      error: null,
    }));
    const chat = new SupabaseChat({ rpc } as unknown as RemoteClient);
    await chat.say(message("x"));
    await chat.moderate("disable");
    expect(rpc.mock.calls).toEqual([
      [
        "desvio_chat_say",
        { visit: "x", animal: 1, color: 2, in_space: "sala", body: "Oi!" },
      ],
      ["desvio_chat_moderate", { action: "disable", target: null }],
    ]);
  });
  it("says when the database does not have the chat yet", async () => {
    const chat = new SupabaseChat({
      rpc: async () => ({
        data: null,
        error: { code: "PGRST202", message: "Could not find the function" },
      }),
    } as unknown as RemoteClient);
    await expect(chat.review()).rejects.toThrow("ainda não foi instalada");
  });
});

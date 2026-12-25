import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker, { Museum } from "../cloudflare/museum.js";
import type { Person } from "../src/domain/company";
import { CompanySession } from "../src/domain/companySession";
import { CloudflareCompany } from "../src/infrastructure/cloudflare/CloudflareCompany";
// What the service sees of a connection, as Cloudflare hands it over.
class ServerSocket {
  readyState = 1;
  sent: { people?: Person[]; step?: unknown }[] = [];
  code?: number;
  pinged?: Date;
  #kept = "null";
  constructor(public onText: (text: string) => void = () => {}) {}
  serializeAttachment(value: unknown) {
    this.#kept = JSON.stringify(value);
  }
  deserializeAttachment() {
    return JSON.parse(this.#kept);
  }
  send(text: string) {
    this.sent.push(JSON.parse(text));
    this.onText(text);
  }
  close(code: number) {
    this.readyState = 3;
    this.code = code;
  }
}
const service = () => {
  const sockets: ServerSocket[] = [];
  const context = {
    setWebSocketAutoResponse() {},
    getWebSocketAutoResponseTimestamp: (s: ServerSocket) => s.pinged ?? null,
    getWebSockets: () => sockets,
    acceptWebSocket: (s: ServerSocket) => void sockets.push(s),
  };
  const museum = new Museum(context);
  const enter = (id: string, onText?: (text: string) => void) => {
    const server = new ServerSocket(onText);
    vi.stubGlobal("WebSocketPair", function () {
      return { 0: {}, 1: server };
    });
    const answer = museum.fetch({ url: `https://m/?id=${id}` });
    return {
      server,
      answer,
      say: (message: unknown) =>
        museum.webSocketMessage(server, JSON.stringify(message)),
      hangUp() {
        museum.webSocketClose(server);
        const at = sockets.indexOf(server);
        if (at >= 0) sockets.splice(at, 1);
      },
    };
  };
  return { museum, sockets, enter };
};
const step = { animal: 1, color: 2, x: 1, z: 2, yaw: 3 };
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocketRequestResponsePair", class {});
  // Node refuses to build the answer that opens a connection.
  vi.stubGlobal(
    "Response",
    class {
      status: number;
      constructor(_: unknown, { status }: { status: number }) {
        this.status = status;
      }
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe("the meeting point", () => {
  it("only opens to the museum's own site", () => {
    const fetch = vi.fn(() => ({ status: 101 }));
    const env = { MUSEUM: { idFromName: () => "one", get: () => ({ fetch }) } };
    const ask = (headers: Record<string, string>, id = "a") =>
      worker.fetch(
        { url: `https://m/?id=${id}`, headers: new Headers(headers) },
        env,
      ).status;
    const Upgrade = "websocket";
    const Origin = "https://desvio-six.vercel.app";
    expect(ask({ Origin })).toBe(426);
    expect(ask({ Upgrade })).toBe(403);
    expect(ask({ Upgrade, Origin: `${Origin}.example.com` })).toBe(403);
    expect(ask({ Upgrade, Origin }, "")).toBe(400);
    expect(ask({ Upgrade, Origin }, "<b>")).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
    expect(ask({ Upgrade, Origin })).toBe(101);
  });
  it("passes a step on only within a space, in the name of who sent it", () => {
    const { enter } = service();
    const [a, b, c] = ["a", "b", "c"].map((id) => enter(id));
    a.say({ space: "room" });
    b.say({ space: "room" });
    c.say({ space: "library" });
    a.say({ step: { ...step, id: "c", name: "texto", to: "um texto" } });
    expect(b.server.sent.at(-1)).toEqual({
      space: "room",
      step: { ...step, id: "a" },
    });
    expect([a, c].map((v) => v.server.sent)).toEqual([
      [{ people: [] }],
      [{ people: [] }],
    ]);
    a.say({ step: { ...step, gesture: 0, to: "b" } });
    expect(b.server.sent.at(-1)!.step).toMatchObject({ gesture: 0, to: "b" });
    a.say({ step: { ...step, x: "texto" } });
    expect(b.server.sent).toHaveLength(3);
    a.say({ space: null });
    a.say({ step });
    expect(b.server.sent).toHaveLength(3);
  });
  it("shuts out whoever sends too much or something strange", () => {
    const { museum, enter } = service();
    const pest = enter("pest");
    const other = enter("other");
    pest.say({ person: step });
    expect(other.server.sent.at(-1)!.people).toHaveLength(1);
    for (let i = 0; i < 30; i++) pest.say({ step });
    expect(pest.server.code).toBe(1008);
    expect(other.server.sent.at(-1)!.people).toEqual([]);
    const large = enter("large");
    museum.webSocketMessage(large.server, "x".repeat(401));
    expect(large.server.code).toBe(1009);
    const odd = enter("odd");
    museum.webSocketMessage(odd.server, "{");
    expect(odd.server.code).toBe(1007);
    // At the pace of the museum, nobody is shut out.
    for (let i = 0; i < 200; i++) {
      vi.advanceTimersByTime(500);
      other.say({ step });
    }
    expect(other.server.code).toBeUndefined();
  });
  it("forgets whoever lost their connection, and has a limit", () => {
    const { enter } = service();
    const ghost = enter("ghost");
    ghost.say({ person: step });
    const alive = enter("alive");
    alive.say({ person: step });
    vi.advanceTimersByTime(70000);
    alive.server.pinged = new Date();
    vi.advanceTimersByTime(20000);
    expect(enter("new").server.sent[0].people).toMatchObject([{ id: "alive" }]);
    expect(ghost.server.code).toBe(1000);
    for (let i = 0; i < 58; i++) expect(enter(`p${i}`).answer.status).toBe(101);
    expect(enter("last").answer.status).toBe(503);
  });
});
describe("the site and the meeting point together", () => {
  // The browser's end, joined to the service in memory.
  const network = () => {
    const place = service();
    const state = { up: true, opened: 0 };
    const lines = new Set<{ drop: (quietly?: boolean) => void }>();
    class Line {
      static OPEN = 1;
      readyState = 0;
      onopen?: () => void;
      onmessage?: (event: { data: string }) => void;
      onclose?: (() => void) | null;
      #end?: ReturnType<typeof place.enter>;
      constructor(address: string) {
        state.opened++;
        lines.add(this);
        queueMicrotask(() => {
          if (!state.up) return this.drop();
          const early: string[] = [];
          this.#end = place.enter(address.split("id=")[1], (data) =>
            this.readyState === 1
              ? this.onmessage?.({ data })
              : early.push(data),
          );
          this.readyState = 1;
          this.onopen?.();
          early.forEach((data) => this.onmessage?.({ data }));
        });
      }
      send(text: string) {
        if (text !== "ping")
          return place.museum.webSocketMessage(this.#end!.server, text);
        if (state.up) this.onmessage?.({ data: "pong" });
      }
      drop(quietly = false) {
        if (quietly) return;
        lines.delete(this);
        this.readyState = 3;
        this.#end?.hangUp();
        this.onclose?.();
      }
      close() {
        this.drop();
      }
    }
    vi.stubGlobal("WebSocket", Line);
    return { state, lines };
  };
  const visit = (id: string, space = "room") => {
    const spot = { x: 0, z: 0, yaw: 0 };
    const waves: string[] = [];
    const session = new CompanySession({
      connection: new CloudflareCompany("wss://m"),
      id,
      space,
      whereabouts: () => spot,
      onChange: () => {},
      onWave: (person) => waves.push(person.id),
    });
    return { session, spot, waves };
  };
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const names = (list: { id: string }[]) => list.map((p) => p.id);
  it("shows people to each other, across spaces, until they leave", async () => {
    network();
    const [a, b, c] = [visit("a"), visit("b"), visit("c", "library")];
    await pass(2000);
    expect(names(a.session.state.here)).toEqual(["b"]);
    expect(names(a.session.state.people)).toEqual(["b", "c"]);
    a.spot.x = 2;
    await pass(1000);
    expect(b.session.others.get("a")).toMatchObject({ x: 2 });
    a.session.wave();
    await pass(1000);
    expect([b.waves, c.waves]).toEqual([["a"], []]);
    a.session.moveTo("library");
    await pass(1500);
    expect(names(c.session.state.here)).toEqual(["a"]);
    expect(names(b.session.state.here)).toEqual([]);
    a.session.leave();
    expect(names(c.session.state.people)).toEqual(["b"]);
    expect(names(c.session.state.here)).toEqual([]);
    [b, c].forEach((v) => v.session.leave());
  });
  it("comes back by itself after the connection drops", async () => {
    const { state, lines } = network();
    const [a, b] = [visit("a"), visit("b")];
    await pass(2000);
    state.up = false;
    [...lines].forEach((line) => line.drop());
    // An hour away: it asks now and then, without insisting.
    const { opened } = state;
    await pass(3600000);
    expect(state.opened - opened).toBeLessThan(2 * 130);
    state.up = true;
    await pass(80000);
    expect(names(a.session.state.here)).toEqual(["b"]);
    expect(names(b.session.state.here)).toEqual(["a"]);
    [a, b].forEach((v) => v.session.leave());
    const after = state.opened;
    await pass(120000);
    expect(state.opened).toBe(after);
  });
  it("notices a connection that died without a word", async () => {
    const { state } = network();
    const a = visit("a");
    await pass(1000);
    state.up = false;
    await pass(55000);
    state.up = true;
    await pass(5000);
    expect(state.opened).toBeGreaterThan(1);
    expect(a.session.state.status).toBe("in");
    a.session.leave();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANIMALS,
  CAPACITY,
  choosePerson,
  GESTURE_PAUSE,
  readStep,
  stepInterval,
  TICK,
  wavedText,
  type CompanyConnection,
  type Person,
  type Spot,
} from "../src/domain/company";
import { CompanySession } from "../src/domain/companySession";
import { canStand, floorPlan, scatteredArrival } from "../src/domain/floorPlan";
import { createSeed } from "../src/infrastructure/local/seed";
import type { RemoteClient } from "../src/infrastructure/supabase/client";
import { SupabaseCompany } from "../src/infrastructure/supabase/SupabaseCompany";
// A museum in memory, counting what goes through it.
class Hub implements CompanyConnection {
  people = new Map<string, Person>();
  messages: unknown[] = [];
  // As Supabase counts them: once for the sender and once for each listener.
  traffic = 0;
  #doors = new Set<(people: unknown[]) => void>();
  #spaces = new Map<string, Set<(message: unknown) => void>>();
  tell() {
    this.#doors.forEach((d) => d([...this.people.values()]));
  }
  museum(id: string, onPeople: (people: unknown[]) => void) {
    this.#doors.add(onPeople);
    queueMicrotask(() => onPeople([...this.people.values()]));
    return {
      show: (person: Person) => {
        this.people.set(id, person);
        queueMicrotask(() => this.tell());
      },
      leave: () => {
        this.#doors.delete(onPeople);
        this.people.delete(id);
        this.tell();
      },
    };
  }
  space(id: string, onMessage: (message: unknown) => void) {
    const listeners = this.#spaces.get(id) ?? new Set();
    this.#spaces.set(id, listeners);
    listeners.add(onMessage);
    return {
      send: (message: unknown) => {
        this.messages.push(message);
        this.traffic += listeners.size;
        [...listeners]
          .filter((l) => l !== onMessage)
          .forEach((l) => l(message));
      },
      leave: () => void listeners.delete(onMessage),
    };
  }
}
const visit = (hub: Hub, id: string, space = "room", self?: Person) => {
  const spot: Spot = { x: 0, z: 0, yaw: 0 };
  const waves: string[] = [];
  const session = new CompanySession({
    connection: hub,
    id,
    space,
    self,
    whereabouts: () => spot,
    onChange: () => {},
    onWave: ({ id }) => waves.push(id),
  });
  return { session, spot, waves };
};
const person = (id: string, animal = 0): Person => ({ id, animal, color: 0 });
describe("in company", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  it("shows people in the same space to each other as they walk", async () => {
    const hub = new Hub();
    const a = visit(hub, "a");
    await pass(1000);
    const b = visit(hub, "b");
    await pass(1500);
    expect(a.session.state.here.map((p) => p.id)).toEqual(["b"]);
    expect(b.session.state.here.map((p) => p.id)).toEqual(["a"]);
    expect(a.session.state.self!.animal).not.toBe(b.session.state.self!.animal);
    a.spot.x = 2.345;
    a.spot.yaw = 1;
    await pass(1000);
    expect(b.session.others.get("a")).toMatchObject({ x: 2.35, yaw: 1 });
    a.session.leave();
    expect(b.session.state).toMatchObject({ people: [], here: [] });
    b.session.leave();
  });
  it("keeps people of different spaces apart, but counts them", async () => {
    const hub = new Hub();
    const a = visit(hub, "a", "reception");
    const b = visit(hub, "b", "room");
    await pass(1500);
    expect(a.session.state.here).toEqual([]);
    expect(a.session.state.people.map((p) => p.id)).toEqual(["b"]);
    a.session.moveTo("room");
    await pass(1500);
    expect(a.session.state.here.map((p) => p.id)).toEqual(["b"]);
    expect(b.session.state.here.map((p) => p.id)).toEqual(["a"]);
    a.session.moveTo("reception");
    await pass(0);
    expect(b.session.state.here).toEqual([]);
    a.session.leave();
    b.session.leave();
  });
  it("sends little: nothing of the walk when alone, and no more than the interval allows", async () => {
    const hub = new Hub();
    const a = visit(hub, "a");
    const walk = setInterval(() => (a.spot.x += 0.3), 100);
    await pass(10000);
    expect(hub.messages).toHaveLength(1);
    const b = visit(hub, "b");
    await pass(1000);
    hub.messages = [];
    await pass(10000);
    expect(hub.messages.length).toBeLessThanOrEqual(21);
    expect(hub.messages.length).toBeGreaterThan(15);
    clearInterval(walk);
    await pass(1000);
    hub.messages = [];
    await pass(10000);
    expect(hub.messages.length).toBeLessThanOrEqual(2);
    a.session.leave();
    b.session.leave();
  });
  it.each([
    ["10 in each of 2 spaces", [10, 10]],
    ["20 in one space", [20]],
    ["15 in one and 5 in another", [15, 5]],
    ["5 in each of 4 spaces", [5, 5, 5, 5]],
    ["11 in one space", [11]],
    ["9 in one space", [9]],
    ["2 in each of 2 spaces", [2, 2]],
  ])(
    "stays within the limit of the whole museum: %s, half of them walking",
    async (_, spaces) => {
      const hub = new Hub();
      const visits = spaces.flatMap((count, s) =>
        Array.from({ length: count }, (_, i) => ({
          ...visit(hub, `${s}-${i}`, `space-${s}`),
          walks: i % 2 === 0 && i < count - (count % 2),
        })),
      );
      const walk = setInterval(
        () => visits.forEach((v) => v.walks && (v.spot.x += 0.3)),
        100,
      );
      await pass(20000);
      for (const { session } of visits) {
        const count = spaces[Number(session.state.self!.id[0])];
        expect(session.state.here).toHaveLength(count - 1);
      }
      hub.traffic = 0;
      await pass(60000);
      expect(hub.traffic / 60).toBeLessThanOrEqual(100);
      clearInterval(walk);
      visits.forEach((v) => v.session.leave());
    },
    // A minute of a full museum: takes long when the computer is busy.
    30000,
  );
  it("slows down only when the museum fills up, a whole number of ticks", () => {
    for (const [here, museum] of [
      [2, 2],
      [4, 8],
      [5, 15],
      [9, 9],
    ])
      expect(stepInterval(here, museum)).toBe(500);
    expect(stepInterval(10, 20)).toBe(1250);
    expect(stepInterval(20, 20)).toBe(2500);
    for (let n = 1; n <= CAPACITY; n++)
      expect(stepInterval(n, CAPACITY) % TICK).toBe(0);
  });
  it("carries a wave with a step, to one person or to everyone here", async () => {
    const hub = new Hub();
    const [a, b, c] = ["a", "b", "c"].map((id) => visit(hub, id));
    const away = visit(hub, "d", "elsewhere");
    await pass(3000);
    hub.messages = [];
    expect(a.session.wave("b")).toBe("waved");
    await pass(1000);
    expect(hub.messages).toHaveLength(1);
    expect(hub.messages[0]).toMatchObject({ id: "a", gesture: 0, to: "b" });
    expect([b.waves, c.waves, a.waves]).toEqual([["a"], [], []]);
    // Whoever is there sees the hand go up, even if it is for someone else.
    expect(c.session.others.get("a")!.wavedAt).toBeDefined();
    expect(a.session.wave()).toBe("soon");
    await pass(GESTURE_PAUSE);
    expect(a.session.wave()).toBe("waved");
    await pass(1000);
    expect([b.waves, c.waves, away.waves]).toEqual([["a", "a"], ["a"], []]);
    expect(a.session.wave("d")).toBe("nobody");
    expect(away.session.wave()).toBe("nobody");
    // Walking on does not repeat it.
    const { wavedAt } = b.session.others.get("a")!;
    a.spot.x = 3;
    await pass(1000);
    expect(b.session.others.get("a")).toMatchObject({ x: 3, wavedAt });
    [a, b, c, away].forEach((v) => v.session.leave());
  });
  it("does not let anyone insist, not even by leaving and coming back", async () => {
    const hub = new Hub();
    const a = visit(hub, "a");
    await pass(500);
    const pest = hub.space("room", () => {});
    const wave = { ...person("pest"), x: 1, z: 1, yaw: 0, gesture: 0 };
    for (let i = 0; i < 20; i++) {
      pest.send(wave);
      pest.send({ id: "pest", gone: true });
      await pass(100);
    }
    expect(a.waves).toEqual(["pest"]);
    await pass(GESTURE_PAUSE);
    pest.send(wave);
    expect(a.waves).toEqual(["pest", "pest"]);
    a.session.leave();
  });
  it("says who waved", () => {
    const [x, y, z] = [0, 1, 2].map((n) => person(`p${n}`, n));
    expect(wavedText([])).toBe("");
    expect(wavedText([x])).toBe("Capivara acenou para você");
    expect(wavedText([x, y])).toBe("Tuiuiú e mais 1 pessoa acenaram para você");
    expect(wavedText([x, y, z])).toContain("e mais 2 pessoas");
  });
  it("forgets whoever goes silent", async () => {
    const hub = new Hub();
    const a = visit(hub, "a");
    await pass(500);
    const ghost = hub.space("room", () => {});
    ghost.send({ ...person("ghost"), x: 1, z: 1, yaw: 0 });
    expect(a.session.state.here).toHaveLength(1);
    await pass(46000);
    expect(a.session.state.here).toEqual([]);
    a.session.leave();
  });
  it("lets a visitor in unseen when full, and seen once there is room", async () => {
    const hub = new Hub();
    for (let i = 0; i < CAPACITY; i++)
      hub.people.set(`p${i}`, person(`p${i}`, i));
    const a = visit(hub, "a");
    await pass(1000);
    expect(a.session.state.status).toBe("full");
    expect(hub.people.has("a")).toBe(false);
    expect(hub.messages).toEqual([]);
    hub.people.delete("p0");
    hub.tell();
    await pass(500);
    expect(a.session.state.status).toBe("in");
    a.session.leave();
  });
  it("keeps the name when coming back, unless it was taken", async () => {
    const hub = new Hub();
    const a = visit(hub, "a", "room", person("a", 5));
    await pass(300);
    expect(a.session.state.self!.animal).toBe(5);
    const b = visit(hub, "b", "room", person("b", 5));
    await pass(300);
    expect(b.session.state.self!.animal).not.toBe(5);
    a.session.leave();
    b.session.leave();
  });
  it("gives free names and drops messages that are not steps", () => {
    const others = ANIMALS.slice(1).map((_, i) => person(`p${i}`, i + 1));
    expect(choosePerson("a", others).animal).toBe(0);
    expect(new Set(ANIMALS).size).toBe(ANIMALS.length);
    expect(ANIMALS.length).toBeGreaterThan(CAPACITY);
    const step = { ...person("a"), x: 1, z: 2, yaw: 3 };
    expect(readStep({ ...step, name: "texto" })).toEqual(step);
    const wave = { ...step, gesture: 0, to: "b" };
    expect(readStep(wave)).toEqual(wave);
    for (const bad of [
      null,
      "x",
      {},
      { ...step, animal: 999 },
      { ...step, animal: "Texto" },
      { ...step, x: NaN },
      { ...step, z: 1e9 },
      { ...step, id: "x".repeat(65) },
      { ...step, gesture: 1 },
      { ...step, gesture: "texto" },
      { ...step, to: "b" },
      { ...wave, to: "" },
      { ...wave, to: "x".repeat(65) },
      { ...wave, to: { texto: true } },
    ])
      expect(readStep(bad)).toBeNull();
  });
});
it("spreads arrivals over places where one can stand", () => {
  const plan = floorPlan(createSeed().draft.rooms);
  for (const space of plan.spaces)
    for (const share of [0, 0.3, 0.7, 0.99])
      expect(
        canStand(
          plan,
          scatteredArrival(plan, space, () => share),
        ),
        space.name,
      ).toBe(true);
});
describe("over Supabase", () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  const fakeClient = () => {
    const log: string[] = [];
    const channels: {
      topic: string;
      join: (status: string) => void;
      sync: () => void;
    }[] = [];
    let closed = () => {};
    const client = {
      channel(topic: string) {
        log.push(`open ${topic}`);
        const entry = { topic, join: (_: string) => {}, sync: () => {} };
        channels.push(entry);
        const channel = {
          on(type: string, _: unknown, callback: () => void) {
            if (type === "presence") entry.sync = callback;
            return channel;
          },
          subscribe(callback: (status: string) => void) {
            entry.join = callback;
            return channel;
          },
          presenceState: () => ({ a: [person("a")], b: [person("b")] }),
          track: async (p: Person) => log.push(`track ${p.id}`),
          send: async () => log.push(`send ${topic}`),
        };
        return channel;
      },
      removeChannel: () =>
        new Promise<void>((resolve) => {
          log.push("close");
          closed = resolve;
        }),
    };
    return {
      client: client as unknown as RemoteClient,
      channels,
      log,
      closed: () => closed(),
    };
  };
  it("shows the visitor on joining, and again after a dropped connection", async () => {
    const { client, channels, log } = fakeClient();
    const onPeople = vi.fn();
    const museum = new SupabaseCompany(client).museum("a", onPeople);
    await settle();
    channels[0].join("SUBSCRIBED");
    channels[0].sync();
    expect(onPeople).toHaveBeenCalledWith([person("a"), person("b")]);
    museum.show(person("a"));
    channels[0].join("CHANNEL_ERROR");
    channels[0].join("SUBSCRIBED");
    expect(log).toEqual(["open museu", "track a", "track a"]);
  });
  it("sends only once joined, and reopens a space after it has closed", async () => {
    const { client, channels, log, closed } = fakeClient();
    const company = new SupabaseCompany(client);
    const step = { ...person("a"), x: 0, z: 0, yaw: 0 };
    const first = company.space("r", () => {});
    await settle();
    first.send(step);
    expect(log).toEqual(["open museu:r"]);
    channels[0].join("SUBSCRIBED");
    first.send(step);
    first.leave();
    company.space("r", () => {});
    await settle();
    expect(log).toEqual(["open museu:r", "send museu:r", "close"]);
    closed();
    await settle();
    expect(log.at(-1)).toBe("open museu:r");
  });
});

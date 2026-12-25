import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANIMALS,
  CAPACITY,
  choosePerson,
  readStep,
  stepInterval,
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
  const session = new CompanySession({
    connection: hub,
    id,
    space,
    self,
    whereabouts: () => spot,
    onChange: () => {},
  });
  return { session, spot };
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
    // With half of a full space walking.
    for (let n = 2; n <= CAPACITY; n++)
      expect((n * (n / 2) * 1000) / stepInterval(n)).toBeLessThanOrEqual(100);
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
    for (const bad of [
      null,
      "x",
      {},
      { ...step, animal: 999 },
      { ...step, animal: "Texto" },
      { ...step, x: NaN },
      { ...step, z: 1e9 },
      { ...step, id: "x".repeat(65) },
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

import {
  CAPACITY,
  choosePerson,
  readPerson,
  readStep,
  stepInterval,
  type CompanyConnection,
  type Other,
  type Person,
  type Spot,
} from "./company";
export interface CompanyState {
  // "full": visiting unseen until someone leaves.
  status: "entering" | "in" | "full";
  self?: Person;
  // Everyone else in the museum, and those of them in the same space.
  people: Person[];
  here: Person[];
}
const TICK = 250;
// Someone standing still speaks up now and then; after three misses they are
// taken as gone.
const HEARTBEAT = 15000;
const SILENCE = HEARTBEAT * 3;
const samePeople = (a: Person[], b: Person[]) =>
  a.length === b.length && a.every((p, i) => p.id === b[i].id);
// One visit in company, from walking in to leaving.
export class CompanySession {
  // Read on every frame by the 3D scene.
  readonly others = new Map<string, Other>();
  #state: CompanyState = { status: "entering", people: [], here: [] };
  #connection: CompanyConnection;
  #id: string;
  #whereabouts: () => Spot;
  #onChange: (state: CompanyState) => void;
  #now: () => number;
  #space: string;
  #museum: ReturnType<CompanyConnection["museum"]>;
  #channel?: ReturnType<CompanyConnection["space"]>;
  #timer: ReturnType<typeof setInterval>;
  #sent?: Spot & { at: number };
  #announce = true;
  #left = false;
  constructor(options: {
    connection: CompanyConnection;
    id: string;
    space: string;
    // Where the visitor is right now.
    whereabouts: () => Spot;
    onChange: (state: CompanyState) => void;
    // Who they were earlier in the same visit.
    self?: Person;
    now?: () => number;
  }) {
    this.#connection = options.connection;
    this.#id = options.id;
    this.#space = options.space;
    this.#whereabouts = options.whereabouts;
    this.#onChange = options.onChange;
    this.#now = options.now ?? Date.now;
    const before = options.self;
    this.#museum = this.#connection.museum(this.#id, (list) =>
      this.#meet(list, before),
    );
    this.#timer = setInterval(() => this.#tick(), TICK);
  }
  get state() {
    return this.#state;
  }
  moveTo(space: string) {
    if (space === this.#space) return;
    this.#space = space;
    if (this.#channel) this.#join();
  }
  leave() {
    if (this.#left) return;
    this.#quitSpace();
    this.#left = true;
    clearInterval(this.#timer);
    this.#museum.leave();
  }
  #set(patch: Partial<CompanyState>) {
    this.#state = { ...this.#state, ...patch };
    this.#onChange(this.#state);
  }
  #meet(list: unknown[], before?: Person) {
    if (this.#left) return;
    const people = [
      ...new Map(
        list
          .map(readPerson)
          .filter((p) => p !== null)
          .filter((p) => p.id !== this.#id)
          .map((p) => [p.id, p]),
      ).values(),
    ].sort((a, b) => a.id.localeCompare(b.id));
    // Left the museum without saying goodbye to the space.
    for (const { id } of this.#state.people)
      if (!people.some((p) => p.id === id)) this.others.delete(id);
    if (this.#state.status !== "in") {
      if (people.length >= CAPACITY) {
        this.#set({ status: "full", people });
        return;
      }
      const taken = people.some((p) => p.animal === before?.animal);
      const self = before && !taken ? before : choosePerson(this.#id, people);
      this.#set({ status: "in", self, people });
      this.#museum.show(self);
      this.#join();
    } else if (!samePeople(people, this.#state.people)) this.#set({ people });
    this.#refresh();
  }
  #join() {
    this.#quitSpace();
    this.#announce = true;
    const channel = this.#connection.space(this.#space, (message) => {
      if (this.#channel === channel) this.#hear(message);
    });
    this.#channel = channel;
    this.#refresh();
  }
  #quitSpace() {
    this.#channel?.send({ id: this.#id, gone: true });
    this.#channel?.leave();
    this.#channel = undefined;
    this.others.clear();
  }
  #hear(message: unknown) {
    const { id, gone } = (message ?? {}) as { id?: unknown; gone?: unknown };
    if (id === this.#id) return;
    if (gone === true) {
      if (typeof id === "string" && this.others.delete(id)) this.#refresh();
      return;
    }
    const step = readStep(message);
    if (!step) return;
    const known = this.others.has(step.id);
    if (!known && this.others.size >= CAPACITY) return;
    const heardAt = this.#now();
    this.others.set(step.id, {
      ...step,
      heardAt,
      // A little longer than the wait for the next step, so nobody stutters.
      until: heardAt + stepInterval(this.others.size + 1) * 1.2,
    });
    if (known) return;
    // Someone new does not know who is here yet.
    this.#announce = true;
    this.#refresh();
  }
  #refresh() {
    const here = [...this.others.values()]
      .map(({ id, animal, color }) => ({ id, animal, color }))
      .sort((a, b) => a.id.localeCompare(b.id));
    if (!samePeople(here, this.#state.here)) this.#set({ here });
  }
  #tick() {
    const now = this.#now();
    for (const { id, heardAt } of this.others.values())
      if (now - heardAt > SILENCE) this.others.delete(id);
    this.#refresh();
    const { self } = this.#state;
    if (!self || !this.#channel) return;
    const since = now - (this.#sent?.at ?? -Infinity);
    // One step per interval, however much there is to tell.
    if (since < stepInterval(this.others.size + 1) - TICK / 2) return;
    const { x, z, yaw } = this.#whereabouts();
    const moved =
      !this.#sent ||
      Math.hypot(x - this.#sent.x, z - this.#sent.z) > 0.05 ||
      Math.abs(yaw - this.#sent.yaw) > 0.1;
    // Alone in the space, there is nobody to tell about each step.
    if (
      !this.#announce &&
      since < HEARTBEAT &&
      !(moved && this.others.size > 0)
    )
      return;
    this.#announce = false;
    this.#sent = { x, z, yaw, at: now };
    const short = (n: number) => Math.round(n * 100) / 100;
    this.#channel.send({ ...self, x: short(x), z: short(z), yaw: short(yaw) });
  }
}

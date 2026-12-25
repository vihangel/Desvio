// Several people in the museum at once. Each one gets an animal for a name and
// is seen walking by those in the same space. Names and colours travel as
// numbers: what people write goes only through the chat (see chat.ts).
export const ANIMALS = [
  "Capivara",
  "Tuiuiú",
  "Onça-pintada",
  "Ariranha",
  "Lobo-guará",
  "Tamanduá",
  "Tucano",
  "Arara-azul",
  "Jaguatirica",
  "Quati",
  "Tatu-bola",
  "Garça",
  "Colhereiro",
  "Lontra",
  "Jabuti",
  "Beija-flor",
  "Coruja",
  "Ouriço",
  "Vaga-lume",
  "Libélula",
  "Seriema",
  "Cutia",
  "Suçuarana",
  "Jacaré",
  "Curicaca",
  "Mutum",
  "Martim-pescador",
  "João-de-barro",
];
export const PERSON_COLORS = [
  "#d1495b",
  "#00798c",
  "#edae49",
  "#6a4c93",
  "#3d8b5f",
  "#e07a3f",
  "#3f6fb5",
  "#c25a97",
];
// What people may say without words: a closed list, which travels as a number.
export const GESTURES = ["wave"] as const;
// Between two gestures of the same person, and how long one lasts.
export const GESTURE_PAUSE = 5000;
export const GESTURE_TIME = 2600;
// People seen at once in the whole museum. Every step goes to everyone in the
// same space, so the traffic grows with the square of this; the free plan of
// Supabase carries 100 messages a second.
export const CAPACITY = 20;
export interface Person {
  id: string;
  animal: number;
  color: number;
}
export interface Spot {
  x: number;
  z: number;
  yaw: number;
}
// A gesture goes along with a step, so it costs no message of its own. Without
// `to`, it is for everyone in the space.
export interface Step extends Person, Spot {
  gesture?: number;
  to?: string;
}
// Someone else in the same space: on the way to `x`, `z` until `until`.
export interface Other extends Person, Spot {
  heardAt: number;
  until: number;
  wavedAt?: number;
}
// What carries the messages: Supabase, or the other tabs in the demo.
export interface CompanyConnection {
  // Everyone in the museum. `onPeople` hears who is there on arrival and
  // whenever that changes.
  museum(
    id: string,
    onPeople: (people: unknown[]) => void,
  ): { show(person: Person): void; leave(): void };
  // The people in one space, who hear each other's steps.
  space(
    id: string,
    onMessage: (message: unknown) => void,
  ): { send(message: Step | { id: string; gone: true }): void; leave(): void };
}
export const animalName = ({ animal }: Person) => ANIMALS[animal];
export const personColor = ({ color }: Person) => PERSON_COLORS[color];
const isIndex = (value: unknown, list: unknown[]): value is number =>
  Number.isInteger(value) &&
  (value as number) >= 0 &&
  (value as number) < list.length;
const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 64;
// Messages come from other browsers: anything odd is dropped.
export function readPerson(value: unknown): Person | null {
  if (typeof value !== "object" || !value) return null;
  const { id, animal, color } = value as Partial<Person>;
  if (!isId(id)) return null;
  if (!isIndex(animal, ANIMALS) || !isIndex(color, PERSON_COLORS)) return null;
  return { id, animal, color };
}
export function readStep(value: unknown): Step | null {
  const person = readPerson(value);
  if (!person) return null;
  const { x, z, yaw, gesture, to } = value as Partial<Step>;
  const fits = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1000;
  if (!fits(x) || !fits(z) || !fits(yaw)) return null;
  const step = { ...person, x, z, yaw };
  if (gesture === undefined && to === undefined) return step;
  if (!isIndex(gesture, [...GESTURES])) return null;
  if (to === undefined) return { ...step, gesture };
  return isId(to) ? { ...step, gesture, to } : null;
}
// A name nobody in the museum has, and one of the least used colours.
export function choosePerson(
  id: string,
  others: Person[],
  random: () => number = Math.random,
): Person {
  const pick = (options: number[]) =>
    options[Math.floor(random() * options.length)];
  const all = ANIMALS.map((_, i) => i);
  const free = all.filter((i) => !others.some((o) => o.animal === i));
  const uses = PERSON_COLORS.map(
    (_, i) => others.filter((o) => o.color === i).length,
  );
  const fewest = Math.min(...uses);
  return {
    id,
    animal: pick(free.length ? free : all),
    color: pick(uses.flatMap((n, i) => (n === fewest ? [i] : []))),
  };
}
// How often each visit looks at what there is to send.
export const TICK = 250;
// Milliseconds between two steps sent by someone walking among `here` people,
// of the `museum` there are in all spaces, themselves included. Each step
// counts once for whoever sends it and once for each person who hears it, and
// the limit is of the whole museum: a space gets the part of it that goes with
// how many people it has. With half of them walking, and the others only
// showing they are still there, it all stays within 100 messages a second.
export const stepInterval = (here: number, museum: number) =>
  Math.max(500, Math.ceil((here * Math.max(here, museum) * 6) / TICK) * TICK);
// What the visitor reads when others wave at them.
export function wavedText(people: Person[]) {
  if (!people.length) return "";
  const last = animalName(people[people.length - 1]);
  const more = people.length - 1;
  if (!more) return `${last} acenou para você`;
  return `${last} e mais ${more} ${more === 1 ? "pessoa" : "pessoas"} acenaram para você`;
}

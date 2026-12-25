// Several people in the museum at once. Each one gets an animal for a name and
// is seen walking by those in the same space. Nothing they type or choose is
// sent: names and colours travel as numbers, so nobody can write to others.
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
export type Step = Person & Spot;
// Someone else in the same space: on the way to `x`, `z` until `until`.
export interface Other extends Step {
  heardAt: number;
  until: number;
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
// Messages come from other browsers: anything odd is dropped.
export function readPerson(value: unknown): Person | null {
  if (typeof value !== "object" || !value) return null;
  const { id, animal, color } = value as Partial<Person>;
  if (typeof id !== "string" || !id || id.length > 64) return null;
  if (!isIndex(animal, ANIMALS) || !isIndex(color, PERSON_COLORS)) return null;
  return { id, animal, color };
}
export function readStep(value: unknown): Step | null {
  const person = readPerson(value);
  if (!person) return null;
  const { x, z, yaw } = value as Partial<Spot>;
  const fits = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 1000;
  return fits(x) && fits(z) && fits(yaw) ? { ...person, x, z, yaw } : null;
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
// Milliseconds between two steps sent by someone walking among `people`. The
// fuller the space, the fewer: with half of them walking it stays within the
// 100 messages a second.
export const stepInterval = (people: number) =>
  Math.max(500, people * people * 5);

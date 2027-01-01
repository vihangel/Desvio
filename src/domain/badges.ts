// What a person wears in the museum. The team's badges, with position and a
// figure of their own, are kept in the database; visitors with an account may
// show their name on a plain one. Nothing of this travels between browsers:
// each one asks the database what the people it sees are wearing.
export const LOOKS = ["linscker", "angel", "museu"] as const;
export type Look = (typeof LOOKS)[number];
export interface Badge {
  name: string;
  // Only on the team's.
  title?: string;
  look?: Look;
}
export interface MyBadge {
  // Null without a name to write on it.
  badge: Badge | null;
  shown: boolean;
}
export interface BadgeService {
  // Puts on the badge of whoever is signed in, if they want it shown; `shown`
  // changes that. Null, and nothing worn, for who has not signed in.
  wear(visit: string, shown?: boolean): Promise<MyBadge | null>;
  read(people: string[]): Promise<Map<string, Badge>>;
  // Hears that someone put a badge on or took it off.
  listen(onChange: () => void): () => void;
}
export function readBadge(value: unknown): Badge | null {
  const { name, title, look } = (value ?? {}) as Partial<Badge>;
  if (typeof name !== "string" || !name) return null;
  if (typeof title !== "string") return { name };
  // A newer version of the site may know figures this one does not.
  return { name, title, look: LOOKS.find((l) => l === look) ?? "museu" };
}
// How a person is called: the team by name, visitors with their animal, so
// nobody passes for someone else.
export const calledName = (animal: string, badge?: Badge) =>
  !badge ? animal : badge.look ? badge.name : `${badge.name} · ${animal}`;

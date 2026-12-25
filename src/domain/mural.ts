// The wall where whoever passed by leaves their name. A name shows up to
// everyone once the curators approve it; its author sees it right away.
export const SIGNATURE_LENGTH = 40;
export type SignatureStatus = "pending" | "shown" | "hidden";
export interface Signature {
  id: string;
  name: string;
  at: string;
}
export interface Mural {
  // The latest ones first.
  signatures: Signature[];
  total: number;
  mine: (Signature & { status: SignatureStatus }) | null;
}
export type SignResult =
  | Mural
  // Someone already signed with this name: the first signature is the one that
  // stays, unless it is somebody else.
  | { known: { name: string; at: string } }
  | { error: "slow" };
export interface MuralService {
  read(secret: string): Promise<Mural>;
  sign(signature: {
    secret: string;
    name: string;
    // It is not the person who signed with the same name before.
    another: boolean;
  }): Promise<SignResult>;
  // Whoever signed can take their name off the wall.
  erase(secret: string): Promise<Mural>;
}
export interface MuralReview {
  signatures: (Signature & { status: SignatureStatus })[];
}
export type MuralAction = "approve" | "approve_all" | "hide" | "erase";
export interface MuralModeration {
  review(): Promise<MuralReview>;
  moderate(action: MuralAction, target?: string): Promise<MuralReview>;
}
// One line, without invisible characters or ones that turn the text around.
export const cleanName = (name: string) =>
  name
    .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();
// "José  da Silva" and "jose da silva" are the same name.
export const foldName = (name: string) =>
  cleanName(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export const signatureDate = (at: string) =>
  new Date(at).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
// Whoever signed sees their own name on the board while it waits for approval.
export const onBoard = ({ signatures, mine }: Mural): Signature[] =>
  mine?.status === "pending" ? [mine, ...signatures] : signatures;
// How many names side by side and one under another: few names are written
// large, and get smaller as more people sign.
export const boardGrid = (count: number): [number, number] =>
  count <= 1
    ? [1, 1]
    : count <= 2
      ? [2, 1]
      : count <= 6
        ? [3, 2]
        : count <= 12
          ? [3, 4]
          : [4, 7];
// Where each name goes on the wall: rows and columns, a little out of line, as
// if written by hand. Always the same for the same signature.
export function boardSpots(
  signatures: Signature[],
  { width, height }: { width: number; height: number },
) {
  const [columns, rows] = boardGrid(signatures.length);
  return signatures.slice(0, columns * rows).map((signature, i) => {
    const seed = [...signature.id].reduce(
      (n, c) => (n * 31 + c.charCodeAt(0)) % 9973,
      7,
    );
    const off = (n: number) => ((seed * n) % 97) / 97 - 0.5;
    return {
      ...signature,
      x: (((i % columns) + 0.5) / columns - 0.5) * width + off(3) * 0.06,
      y:
        (0.5 - (Math.floor(i / columns) + 0.5) / rows) * height + off(5) * 0.04,
      turn: off(7) * 0.09,
      ink: seed % 4,
    };
  });
}

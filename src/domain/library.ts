import type { Book, BookTheme } from "./entities";
import { SHELF } from "./libraryLayout";
// The library's books: each one leads to an article or page elsewhere. They
// are part of the exhibition's data, and the bookcase holds no more than this.
export const MAX_BOOKS = 36;
export const BOOK_THEMES: { value: BookTheme; label: string }[] = [
  { value: "artists", label: "Artistas de Mato Grosso" },
  { value: "zines", label: "Zines & publicações" },
  { value: "archive", label: "Arquivo dissidente" },
  { value: "theory", label: "Teoria & crítica" },
];
export const themeOf = ({ theme = "theory" }: Book): BookTheme => theme;
export const themeLabel = (theme: BookTheme) =>
  BOOK_THEMES.find((t) => t.value === theme)!.label;
export interface Bay {
  theme?: BookTheme;
  // From the lowest row to the highest one.
  rows: Book[][];
}
const PER_ROW = 3;
const PER_BAY = PER_ROW * SHELF.rows;
// Where each book stands: a bay for each theme in the bookcase facing the
// entrance and, for what does not fit there, the closest ones on the right.
// Four extra bays are enough for MAX_BOOKS however the themes are divided.
export function shelveBooks(books: Book[]): Bay[] {
  const bay = (theme?: BookTheme, own: Book[] = []): Bay => ({
    theme,
    // Fills the row at eye level first, then the one above.
    rows: [2, 0, 1].map((n) => own.slice(n * PER_ROW, (n + 1) * PER_ROW)),
  });
  const shelves = BOOK_THEMES.map(({ value }) => ({
    value,
    own: books.filter((b) => themeOf(b) === value),
  }));
  const extra = shelves.flatMap(({ value, own }) => {
    const more: Bay[] = [];
    for (let i = PER_BAY; i < own.length; i += PER_BAY)
      more.push(bay(value, own.slice(i, i + PER_BAY)));
    return more;
  });
  return [
    ...shelves.map(({ value, own }) => bay(value, own.slice(0, PER_BAY))),
    ...Array.from({ length: SHELF.bays - extra.length }, () => bay()),
    ...extra,
  ];
}
export const isWebAddress = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};
export function validateBooks(books: Book[] = []): void {
  if (books.length > MAX_BOOKS)
    throw new Error(`A estante comporta até ${MAX_BOOKS} livros.`);
  if (new Set(books.map((b) => b.id)).size < books.length)
    throw new Error("Há um livro repetido na estante.");
  for (const { title, url } of books) {
    if (!title.trim()) throw new Error("Informe o título do livro.");
    if (!isWebAddress(url))
      throw new Error(
        `O link de “${title}” precisa começar com http:// ou https://.`,
      );
  }
}

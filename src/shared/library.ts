import type { Book, Exhibition } from "../domain/entities";
import { references } from "./references";
// The readings on archives and dissident memory; the others are theory.
const ARCHIVE = ["baptista", "boita", "caswell", "tmdc"];
// Until the curators change the shelf, it holds the readings behind the museum.
const READINGS: Book[] = Object.entries(references).map(
  ([id, { title, authors, url }]) => ({
    id: `leitura-${id}`,
    title: title.replace(/\.$/, ""),
    author: authors.replace(/\.$/, ""),
    url,
    theme: ARCHIVE.includes(id) ? "archive" : "theory",
  }),
);
export const booksOf = ({ books }: Exhibition): Book[] => books ?? READINGS;

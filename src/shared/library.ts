import type { Book, Exhibition } from "../domain/entities";
import { references } from "./references";
// Until the curators change the shelf, it holds the readings behind the museum.
const READINGS: Book[] = Object.entries(references).map(
  ([id, { title, authors, url }]) => ({
    id: `leitura-${id}`,
    title: title.replace(/\.$/, ""),
    author: authors.replace(/\.$/, ""),
    url,
  }),
);
export const booksOf = ({ books }: Exhibition): Book[] => books ?? READINGS;

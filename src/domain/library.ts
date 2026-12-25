import type { Book } from "./entities";
// The library's books: each one leads to an article or page elsewhere. They
// are part of the exhibition's data, and the bookcase holds no more than this.
export const MAX_BOOKS = 36;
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

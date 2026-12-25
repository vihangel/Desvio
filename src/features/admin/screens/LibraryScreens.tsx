import { useMemo } from "react";
import type { Book } from "../../../domain/entities";
import {
  BOOK_THEMES,
  MAX_BOOKS,
  themeLabel,
  themeOf,
} from "../../../domain/library";
import { booksOf } from "../../../shared/library";
import {
  FormPage,
  ItemCard,
  ListPage,
  NotFound,
  Section,
  SelectField,
  TextField,
  UnsavedPill,
  UrlField,
  useConfirm,
} from "../ui";
import { useFormDraft } from "../useFormDraft";
import type { AdminContext } from "./types";
// The shelf is part of the exhibition's data, saved as a whole.
const useShelf = ({ state, editor }: AdminContext) => {
  const { exhibition } = state.draft;
  return {
    books: booksOf(exhibition),
    save: (books: Book[], message: string) =>
      editor.saveLibrary({ ...exhibition, books }, message),
  };
};
export function LibraryScreen({ admin }: { admin: AdminContext }) {
  const { books, save } = useShelf(admin);
  const { editor, open } = admin;
  const move = (from: number, to: number) => {
    const next = [...books];
    next.splice(to, 0, ...next.splice(from, 1));
    void save(next, "Ordem da estante atualizada.");
  };
  return (
    <ListPage
      title="Biblioteca"
      description={`As estantes da biblioteca do museu, por tema. Cada livro leva a um artigo ou página, e os últimos da lista também aparecem em destaque na parede. ${books.length} de ${MAX_BOOKS} livros.`}
      action={
        <button
          type="button"
          className="primary"
          disabled={books.length >= MAX_BOOKS}
          onClick={() => open("library", "nova")}
        >
          + Novo livro
        </button>
      }
    >
      <ul className="card-list">
        {books.map((book, i) => (
          <li key={book.id} className="room-item">
            <ItemCard thumb={null} onOpen={() => open("library", book.id)}>
              <b>{book.title}</b>
              <small>
                {themeLabel(themeOf(book))} ·{" "}
                {book.author || new URL(book.url).hostname}
              </small>
            </ItemCard>
            <div className="reorder">
              <button
                type="button"
                aria-label={`Mover “${book.title}” para antes`}
                disabled={editor.busy || i === 0}
                onClick={() => move(i, i - 1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Mover “${book.title}” para depois`}
                disabled={editor.busy || i === books.length - 1}
                onClick={() => move(i, i + 1)}
              >
                ↓
              </button>
            </div>
          </li>
        ))}
      </ul>
      {!books.length && (
        <p className="empty-state">A estante está vazia. Adicione um livro.</p>
      )}
    </ListPage>
  );
}
export function BookScreen({ admin, id }: { admin: AdminContext; id: string }) {
  const { books } = useShelf(admin);
  const isNew = id === "nova";
  const blank = useMemo(
    (): Book => ({ id: crypto.randomUUID(), title: "", author: "", url: "" }),
    [id],
  );
  const initial = isNew ? blank : books.find((b) => b.id === id);
  if (!initial)
    return (
      <NotFound
        text="Livro não encontrado."
        onBack={() => admin.toList("library")}
      />
    );
  return (
    <BookForm key={initial.id} admin={admin} initial={initial} isNew={isNew} />
  );
}
function BookForm({
  admin,
  initial,
  isNew,
}: {
  admin: AdminContext;
  initial: Book;
  isNew: boolean;
}) {
  const { books, save } = useShelf(admin);
  const { editor, open, toList, setDirty } = admin;
  const confirm = useConfirm();
  const { value, setValue, dirty, reset } = useFormDraft(
    initial,
    isNew,
    setDirty,
  );
  const change = (patch: Partial<Book>) =>
    setValue((current) => ({ ...current, ...patch }));
  return (
    <FormPage
      title={isNew ? "Novo livro" : initial.title}
      backLabel="Biblioteca"
      onBack={() => open("library")}
      badge={dirty && !isNew ? <UnsavedPill /> : undefined}
      busy={editor.busy}
      dirty={dirty}
      onDiscard={isNew ? undefined : reset}
      onSave={async () => {
        const book = {
          ...value,
          title: value.title.trim(),
          author: value.author.trim(),
          url: value.url.trim(),
        };
        const next = isNew
          ? [...books, book]
          : books.map((b) => (b.id === book.id ? book : b));
        if (await save(next, `“${book.title}” está na estante.`))
          toList("library");
      }}
    >
      <Section title="Livro">
        <TextField
          label="Título"
          hint="Aparece na capa. Títulos longos são cortados na estante."
          value={value.title}
          onChange={(title) => change({ title })}
        />
        <TextField
          label="Autoria"
          hint="Quem escreveu (opcional)."
          value={value.author}
          onChange={(author) => change({ author })}
        />
        <SelectField
          label="Estante"
          hint="O tema em que o livro fica guardado."
          value={themeOf(value)}
          options={BOOK_THEMES}
          onChange={(theme) => change({ theme })}
        />
        <UrlField
          label="Link"
          hint="Endereço do artigo ou página. Abre em outra aba."
          value={value.url}
          onChange={(url) => change({ url })}
        />
      </Section>
      {!isNew && (
        <Section title="Tirar da estante" tone="danger">
          <button
            type="button"
            className="danger-outline"
            onClick={async () => {
              if (
                (await confirm({
                  title: `Tirar “${initial.title}” da estante?`,
                  body: "O livro some do museu. Para voltar, é preciso cadastrar de novo.",
                  confirmLabel: "Tirar",
                  tone: "danger",
                })) &&
                (await save(
                  books.filter((b) => b.id !== initial.id),
                  "Livro retirado da estante.",
                ))
              )
                toList("library");
            }}
          >
            Tirar da estante
          </button>
        </Section>
      )}
    </FormPage>
  );
}

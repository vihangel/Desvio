import { createPortal } from "react-dom";
import { ExternalLink, X } from "lucide-react";
import type { Book } from "../../domain/entities";
import { useDialogFocus } from "../../shared/useDialogFocus";
// A book taken from the shelf: what it is, and the way to its text.
export default function BookDialog({
  book: { title, author, url },
  onClose,
}: {
  book: Book;
  onClose: () => void;
}) {
  const dialog = useDialogFocus<HTMLDivElement>(onClose);
  return createPortal(
    <div className="scrim" onClick={onClose}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-title"
        className="modal modal-book"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-toolbar">
          <button className="dismiss" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </div>
        <div className="book">
          <small>BIBLIOTECA</small>
          <h2 id="book-title">{title}</h2>
          {author && <p>{author}</p>}
          <a
            className="primary"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir o texto <ExternalLink size={17} aria-hidden="true" />
          </a>
          <p className="book-address">
            Abre {new URL(url).hostname} em outra aba.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

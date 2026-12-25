import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { WallText } from "../../shared/entreFiosTexts";
import { useDialogFocus } from "../../shared/useDialogFocus";
// The wall texts of a room, in full.
export default function RoomTextsDialog({
  title,
  texts,
  onClose,
}: {
  title: string;
  texts: WallText[];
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
        aria-labelledby="room-texts-title"
        className="modal modal-texts"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-toolbar">
          <button className="dismiss" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </div>
        <div className="room-texts">
          <small>TEXTOS DA EXPOSIÇÃO</small>
          <h2 id="room-texts-title">{title}</h2>
          {texts.map((text) => (
            <section key={text.title}>
              <h3>{text.title}</h3>
              {text.paragraphs.map((p) => (
                <p key={p.slice(0, 40)}>{p}</p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

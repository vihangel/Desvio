import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useDialogFocus } from "../../shared/useDialogFocus";
// The frame of the dialogs opened from the reception.
export default function VisitDialog({
  label,
  className,
  onClose,
  children,
}: {
  label: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useDialogFocus<HTMLDivElement>(onClose);
  return createPortal(
    <div className="scrim" onClick={onClose}>
      <div
        ref={dialog}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`modal modal-desk ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialog-toolbar">
          <button className="dismiss" onClick={onClose} aria-label="Fechar">
            <X />
          </button>
        </div>
        <div className="desk">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

import { EXHIBITION_CALLS } from "../../shared/openCalls";
import CallList from "../calls/CallList";
import VisitDialog from "./VisitDialog";
export default function CallsDialog({ onClose }: { onClose: () => void }) {
  return (
    <VisitDialog
      label="Chamadas abertas"
      className="modal-calls"
      onClose={onClose}
    >
      <small>RECEPÇÃO</small>
      <h2>Chamadas abertas</h2>
      <CallList heading="h3" />
      <p className="desk-note">{EXHIBITION_CALLS}</p>
    </VisitDialog>
  );
}

import { useState } from "react";
import type { ReviewDecision } from "../../../domain/review";
import { Section, TextAreaField } from "../ui";
// For the curators, on a work an artist sent: publish it as it is, or send it
// back explaining what to change. The artist reads the comment in the editor.
export default function ReviewSection({
  dirty,
  busy,
  onReview,
}: {
  dirty: boolean;
  busy: boolean;
  onReview: (decision: ReviewDecision, note?: string) => Promise<boolean>;
}) {
  const [note, setNote] = useState("");
  const [returning, setReturning] = useState(false);
  return (
    <Section
      title="Revisão da curadoria"
      description="A pessoa artista enviou esta obra para revisão."
    >
      {dirty && (
        <p className="callout callout-warning">
          Salve ou descarte suas alterações antes de aprovar ou devolver.
        </p>
      )}
      {returning ? (
        <>
          <TextAreaField
            label="O que precisa mudar"
            hint="A pessoa artista vê este comentário ao abrir a obra."
            rows={4}
            value={note}
            onChange={setNote}
          />
          <div className="inline-actions">
            <button
              type="button"
              className="primary"
              disabled={busy || dirty || !note.trim()}
              onClick={async () => {
                if (await onReview("return", note)) setReturning(false);
              }}
            >
              Devolver com comentário
            </button>
            <button
              type="button"
              className="link-button"
              onClick={() => setReturning(false)}
            >
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <div className="inline-actions">
          <button
            type="button"
            className="primary"
            disabled={busy || dirty}
            onClick={() => void onReview("approve")}
          >
            Aprovar e publicar
          </button>
          <button
            type="button"
            className="outline"
            disabled={busy || dirty}
            onClick={() => setReturning(true)}
          >
            Devolver para a artista
          </button>
        </div>
      )}
    </Section>
  );
}

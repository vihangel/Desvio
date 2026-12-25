import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../../../domain/errors";
import {
  signatureDate,
  type MuralAction,
  type MuralModeration,
  type MuralReview,
} from "../../../domain/mural";
import { ListPage, Section, StatusPill, useConfirm } from "../ui";
import type { AdminContext } from "./types";
type Signed = MuralReview["signatures"][number];
// The names left on the reception's wall: approving, hiding and erasing.
export function MuralScreen({
  admin: { editor },
  service,
}: {
  admin: AdminContext;
  service: MuralModeration;
}) {
  const { notify } = editor;
  const confirm = useConfirm();
  const [review, setReview] = useState<MuralReview>();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setReview(await service.review());
      setProblem("");
    } catch (error) {
      setProblem(errorMessage(error, "Falha ao ler o mural."));
    }
  }, [service]);
  useEffect(() => void refresh(), [refresh]);
  const act = async (action: MuralAction, success: string, target?: string) => {
    setBusy(true);
    try {
      setReview(await service.moderate(action, target));
      notify(success, "success");
    } catch (error) {
      notify(errorMessage(error, "Falha ao mudar o mural."), "error");
      void refresh();
    } finally {
      setBusy(false);
    }
  };
  const erase = async ({ id, name }: Signed) => {
    if (
      await confirm({
        title: `Apagar a assinatura de ${name}?`,
        body: "O nome e a data são apagados para sempre. Para só tirar do museu, use “Esconder”.",
        confirmLabel: "Apagar assinatura",
        tone: "danger",
      })
    )
      await act("erase", "Assinatura apagada.", id);
  };
  const all = review?.signatures ?? [];
  const waiting = all.filter((s) => s.status === "pending");
  const others = all.filter((s) => s.status !== "pending");
  const list = (signatures: Signed[]) => (
    <ul className="message-list">
      {signatures.map((s) => (
        <li
          key={s.id}
          className={s.status === "hidden" ? "hidden-message" : ""}
        >
          <p>
            <b>{s.name}</b> <small>{signatureDate(s.at)}</small>
            {s.status === "hidden" && (
              <span className="item-pills">
                <StatusPill tone="archived">Escondida</StatusPill>
              </span>
            )}
          </p>
          <div>
            {s.status !== "shown" && (
              <button
                type="button"
                className="outline"
                disabled={busy}
                aria-label={`${s.status === "pending" ? "Aprovar" : "Mostrar"} ${s.name}`}
                onClick={() =>
                  void act("approve", `${s.name} está no mural.`, s.id)
                }
              >
                {s.status === "pending" ? "Aprovar" : "Mostrar"}
              </button>
            )}
            {s.status !== "hidden" && (
              <button
                type="button"
                className="outline"
                disabled={busy}
                aria-label={`Esconder ${s.name}`}
                onClick={() => void act("hide", "Assinatura escondida.", s.id)}
              >
                Esconder
              </button>
            )}
            <button
              type="button"
              className="danger-outline"
              disabled={busy}
              aria-label={`Apagar ${s.name}`}
              onClick={() => void erase(s)}
            >
              Apagar
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <ListPage
      title="Mural"
      description="Nomes que visitantes deixam na recepção. Cada um só aparece no museu depois que você aprovar."
    >
      {problem && (
        <p className="callout" role="alert">
          {problem}
        </p>
      )}
      {!review && !problem && <p role="status">Carregando assinaturas…</p>}
      {review && (
        <>
          <Section title={`Esperando aprovação (${waiting.length})`}>
            {waiting.length > 1 && (
              <div className="inline-actions">
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    void act("approve_all", "Todas estão no mural.")
                  }
                >
                  Aprovar todas
                </button>
              </div>
            )}
            {list(waiting)}
            {!waiting.length && (
              <p className="empty-state">Nenhum nome esperando.</p>
            )}
          </Section>
          {!!others.length && (
            <Section title={`Já vistas (${others.length})`}>
              {list(others)}
            </Section>
          )}
        </>
      )}
    </ListPage>
  );
}

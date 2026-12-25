import { useCallback, useEffect, useMemo, useState } from "react";
import {
  speaker,
  type ChatAction,
  type ChatModeration,
  type ChatReview,
  type ReviewedMessage,
} from "../../../domain/chat";
import { errorMessage } from "../../../domain/errors";
import { floorPlan } from "../../../domain/floorPlan";
import { ListPage, Section, StatusPill, useConfirm } from "../ui";
import type { AdminContext } from "./types";
const REFRESH = 10000;
const time = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
// What visitors write to each other: switching it on and off, hiding a
// message and blocking whoever wrote it.
export function MessagesScreen({
  admin: { state, editor },
  service,
}: {
  admin: AdminContext;
  service: ChatModeration;
}) {
  const { notify } = editor;
  const confirm = useConfirm();
  const [review, setReview] = useState<ChatReview>();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const spaces = useMemo(
    () =>
      new Map(floorPlan(state.draft.rooms).spaces.map((s) => [s.id, s.name])),
    [state.draft.rooms],
  );
  const refresh = useCallback(async () => {
    try {
      setReview(await service.review());
      setProblem("");
    } catch (error) {
      setProblem(errorMessage(error, "Falha ao ler as mensagens."));
    }
  }, [service]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, REFRESH);
    return () => clearInterval(timer);
  }, [refresh]);
  const act = async (action: ChatAction, success: string, target?: string) => {
    setBusy(true);
    try {
      setReview(await service.moderate(action, target));
      notify(success, "success");
    } catch (error) {
      notify(errorMessage(error, "Falha ao moderar."), "error");
      void refresh();
    } finally {
      setBusy(false);
    }
  };
  const block = async (message: ReviewedMessage) => {
    const { name } = speaker(message);
    if (
      await confirm({
        title: `Bloquear ${name}?`,
        body: "As mensagens dessa pessoa somem do museu e ela fica um dia sem poder escrever, mesmo abrindo o site de novo. Quem usa a mesma rede de internet também fica sem escrever. Você pode desbloquear antes.",
        confirmLabel: "Bloquear",
        tone: "danger",
      })
    )
      await act(
        "block",
        `${name}: mensagens bloqueadas por um dia.`,
        message.id,
      );
  };
  const { enabled, messages = [], blocks = [] } = review ?? {};
  return (
    <ListPage
      title="Mensagens"
      description="O que visitantes escrevem no museu 3D. As mensagens são apagadas em um dia."
    >
      {problem && (
        <p className="callout" role="alert">
          {problem}
        </p>
      )}
      {!review && !problem && <p role="status">Carregando mensagens…</p>}
      {review && (
        <>
          <Section
            title="Conversa no museu"
            description={
              <>
                <StatusPill tone={enabled ? "published" : "archived"}>
                  {enabled ? "Ligada" : "Desligada"}
                </StatusPill>{" "}
                {enabled
                  ? "Visitantes no mesmo espaço podem escrever entre si."
                  : "Ninguém consegue ler nem escrever mensagens."}
              </>
            }
          >
            <div className="inline-actions">
              <button
                type="button"
                className={enabled ? "danger-outline" : "primary"}
                disabled={busy}
                onClick={() =>
                  void (enabled
                    ? act("disable", "Conversa desligada em todo o museu.")
                    : act("enable", "Conversa ligada."))
                }
              >
                {enabled ? "Desligar conversa" : "Ligar conversa"}
              </button>
            </div>
            {!enabled && (
              <p className="field-hint">
                As mensagens aparecem na hora, sem análise automática. Ligue
                quando alguém da curadoria puder acompanhar.
              </p>
            )}
          </Section>
          {blocks.length > 0 && (
            <Section title="Pessoas bloqueadas">
              <ul className="message-list">
                {blocks.map((b) => (
                  <li key={b.id}>
                    <p>
                      <b>{speaker(b).name}</b>{" "}
                      <small>até {time(b.until)}</small>
                    </p>
                    <div>
                      <button
                        type="button"
                        className="outline"
                        disabled={busy}
                        onClick={() =>
                          void act("unblock", "Pessoa desbloqueada.", b.id)
                        }
                      >
                        Desbloquear
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <Section title="Últimas mensagens">
            <ul className="message-list">
              {messages.map((m) => (
                <li key={m.id} className={m.hidden ? "hidden-message" : ""}>
                  <p>
                    <b>{speaker(m).name}</b>{" "}
                    <small>
                      {spaces.get(m.space) ?? "Sala removida"} · {time(m.at)}
                    </small>
                    <span>{m.text}</span>
                    {(m.hidden || m.blocked) && (
                      <span className="item-pills">
                        {m.hidden && (
                          <StatusPill tone="archived">Escondida</StatusPill>
                        )}
                        {m.blocked && (
                          <StatusPill tone="draft">Pessoa bloqueada</StatusPill>
                        )}
                      </span>
                    )}
                  </p>
                  <div>
                    <button
                      type="button"
                      className="outline"
                      disabled={busy}
                      onClick={() =>
                        void act(
                          m.hidden ? "show" : "hide",
                          m.hidden
                            ? "Mensagem de volta ao museu."
                            : "Mensagem escondida.",
                          m.id,
                        )
                      }
                    >
                      {m.hidden ? "Mostrar" : "Esconder"}
                    </button>
                    {!m.blocked && (
                      <button
                        type="button"
                        className="danger-outline"
                        disabled={busy}
                        onClick={() => void block(m)}
                      >
                        Bloquear pessoa
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {!messages.length && (
              <p className="empty-state">Nenhuma mensagem no último dia.</p>
            )}
          </Section>
        </>
      )}
    </ListPage>
  );
}

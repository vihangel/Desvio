import { useCallback, useEffect, useMemo, useState } from "react";
import {
  speaker,
  type ChatAction,
  type ChatModeration,
  type ChatReview,
  type ReviewedMember,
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
    const name = message.author?.name ?? speaker(message).name;
    if (
      await confirm({
        title: `Bloquear ${name}?`,
        body: "As mensagens dessa pessoa somem do museu e ela não escreve mais com esta conta, até você desbloquear. Por um dia, ninguém abre conta nova na mesma rede de internet; quem já tem conta não é afetado.",
        confirmLabel: "Bloquear",
        tone: "danger",
      })
    )
      await act("block", `${name}: mensagens bloqueadas.`, message.id);
  };
  const remove = async ({ id, name, email }: ReviewedMember) => {
    if (
      await confirm({
        title: `Apagar a conta de ${name}?`,
        body: `O nome, o e-mail (${email}) e as mensagens dessa pessoa são apagados para sempre. Ela pode criar outra conta.`,
        confirmLabel: "Apagar conta",
        tone: "danger",
      })
    )
      await act("remove", `A conta de ${name} foi apagada.`, id);
  };
  const { enabled, messages = [], members = [] } = review ?? {};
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
                  ? "Quem tem conta escreve; quem está no mesmo espaço lê."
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
          <Section title="Últimas mensagens">
            <ul className="message-list">
              {messages.map((m) => (
                <li key={m.id} className={m.hidden ? "hidden-message" : ""}>
                  <p>
                    <b>{speaker(m).name}</b>{" "}
                    <small>
                      {m.author && `${m.author.name} (${m.author.email}) · `}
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
          {!!members.length && (
            <Section
              title={`Contas da conversa (${members.length})`}
              description="Nome e e-mail só aparecem aqui, para a curadoria. Quem esqueceu a senha precisa que a conta seja apagada para criar outra."
            >
              <ul className="message-list">
                {members.map((m) => (
                  <li key={m.id}>
                    <p>
                      <b>{m.name}</b>{" "}
                      <small>
                        {m.email} · desde {time(m.since)}
                      </small>
                      {m.blocked && (
                        <span className="item-pills">
                          <StatusPill tone="draft">Bloqueada</StatusPill>
                        </span>
                      )}
                    </p>
                    <div>
                      {m.blocked && (
                        <button
                          type="button"
                          className="outline"
                          disabled={busy}
                          onClick={() =>
                            void act("unblock", "Pessoa desbloqueada.", m.id)
                          }
                        >
                          Desbloquear
                        </button>
                      )}
                      <button
                        type="button"
                        className="danger-outline"
                        disabled={busy}
                        onClick={() => void remove(m)}
                      >
                        Apagar conta
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}
    </ListPage>
  );
}

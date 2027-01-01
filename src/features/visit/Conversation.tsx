import { useEffect, useRef, useState } from "react";
import { Send, UserRound, VolumeX } from "lucide-react";
import { calledName, type Badge } from "../../domain/badges";
import { MESSAGE_LENGTH, speaker } from "../../domain/chat";
import type { Chat } from "./useChat";
// What people in this space are saying, and a line to answer.
export default function Conversation({
  chat: { messages, say, mute, accounts, member },
  self,
  badges,
  onAccount,
}: {
  chat: Chat;
  self: string;
  badges: ReadonlyMap<string, Badge>;
  // Opens what is needed to have an account, or to leave it.
  onAccount: () => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const last = messages.at(-1)?.id;
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [last]);
  const send = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    const failure = await say(text);
    setSending(false);
    setProblem(failure);
    if (!failure) setText("");
  };
  return (
    <section className="conversation" aria-label="Conversa neste espaço">
      <h3>Conversa neste espaço</h3>
      <ul ref={list} role="log" aria-label="Mensagens" tabIndex={0}>
        {messages.map((m) => {
          const { name: animal, color } = speaker(m);
          const name = calledName(animal, badges.get(m.person));
          const mine = m.person === self;
          return (
            <li key={m.id}>
              <span
                className="person-color"
                style={{ background: color }}
                aria-hidden="true"
              />
              <p>
                <b>{mine ? "Você" : name}</b> {m.text}
              </p>
              {!mine && (
                <button
                  type="button"
                  aria-label={`Silenciar ${name}`}
                  title={`Silenciar ${name}`}
                  onClick={() => mute(m.person)}
                >
                  <VolumeX size={16} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
        {!messages.length && <li>Ninguém escreveu aqui ainda.</li>}
      </ul>
      {accounts && !member?.name ? (
        <button
          type="button"
          className="conversation-enter"
          onClick={onAccount}
        >
          Entrar para escrever
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <input
            aria-label="Sua mensagem"
            placeholder="Escreva uma mensagem"
            autoComplete="off"
            enterKeyHint="send"
            maxLength={MESSAGE_LENGTH}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setProblem("");
            }}
          />
          <button
            type="submit"
            aria-label="Enviar"
            disabled={!text.trim() || sending}
          >
            <Send size={18} aria-hidden="true" />
          </button>
        </form>
      )}
      {problem && (
        <p className="conversation-problem" role="alert">
          {problem}
        </p>
      )}
      <p className="conversation-note">
        Quem está neste espaço lê o que você escreve. A curadoria pode apagar
        mensagens e bloquear quem ofende. Tudo some em um dia.
      </p>
      {accounts && member?.name && (
        <button
          type="button"
          className="conversation-account"
          onClick={onAccount}
        >
          <UserRound size={16} aria-hidden="true" /> Sua conta: {member.name}
        </button>
      )}
    </section>
  );
}

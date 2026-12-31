import { useState } from "react";
import { MessageCircle, UserX } from "lucide-react";
import type { Page } from "../../app/routes";
import type { ChatAccounts, ChatMember } from "../../domain/chat";
import { contactLink } from "../../domain/shop";
import AppLink from "../../shared/AppLink";
import AccountDialog from "../visit/AccountDialog";
import type { Policy } from "./texts";
export default function PolicyPage({
  policy: { eyebrow, title, intro, updated, sections },
  other,
  accounts,
  go,
}: {
  policy: Policy;
  // The other policy, which this one leads to.
  other: { page: Page; label: string };
  // Lets people erase their account right here.
  accounts?: ChatAccounts;
  go: (page: Page) => void;
}) {
  const [member, setMember] = useState<ChatMember | null>();
  const contact = contactLink(
    accounts
      ? "Olá! Tenho um pedido sobre os meus dados no Museu do Desvio."
      : "Olá! Tenho uma dúvida sobre a política do Museu do Desvio.",
  );
  return (
    <main className="about foundations">
      <div className="foundations-hero">
        <div className="eyebrow">{eyebrow}</div>
        <h1>
          {title[0]} <em>{title[1]}</em>
        </h1>
        <p>{intro}</p>
      </div>
      <div className="foundations-layout">
        <nav className="foundations-toc" aria-labelledby="indice">
          <h2 id="indice">Nesta página</h2>
          <ol>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
            <li>
              <a href="#contato">Falar com a equipe</a>
            </li>
          </ol>
        </nav>
        <article className="foundations-text">
          {sections.map((s) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-titulo`}>
              <h2 id={`${s.id}-titulo`}>{s.title}</h2>
              {s.body.map((part, i) =>
                typeof part === "string" ? (
                  <p key={i}>{part}</p>
                ) : (
                  <ul key={i}>
                    {part.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ),
              )}
              {accounts && s.id === "apagar" && (
                <button
                  className="danger-outline policy-erase"
                  onClick={() =>
                    void accounts
                      .current()
                      .then(setMember, () => setMember(null))
                  }
                >
                  <UserX size={18} aria-hidden="true" /> Apagar minha conta
                </button>
              )}
            </section>
          ))}
          <section id="contato" aria-labelledby="contato-titulo">
            <h2 id="contato-titulo">Falar com a equipe</h2>
            <p>
              O Museu do Desvio é cuidado por Linscker Marim, na direção, e Vih
              Angel, na codireção e no desenvolvimento.
            </p>
            {contact && (
              <a
                className="outline policy-contact"
                href={contact}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={18} aria-hidden="true" /> Escrever para a
                equipe no WhatsApp
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            )}
            <p>
              Leia também:{" "}
              <AppLink page={other.page} go={go}>
                {other.label}
              </AppLink>
              .
            </p>
            <p>
              <small>Em vigor desde {updated}.</small>
            </p>
          </section>
        </article>
      </div>
      {accounts && member !== undefined && (
        <AccountDialog
          accounts={accounts}
          member={member}
          initialForm="enter"
          onClose={() => setMember(undefined)}
        />
      )}
    </main>
  );
}

import { Hand, IdCard, Users } from "lucide-react";
import { calledName, type Badge, type MyBadge } from "../../domain/badges";
import { animalName, personColor, type Person } from "../../domain/company";
import type { CompanyState } from "../../domain/companySession";
import Conversation from "./Conversation";
import type { Chat } from "./useChat";
const Name = ({
  person,
  note,
  badge,
  onWave,
  onBadge,
}: {
  person: Person;
  badge?: Badge;
  onBadge: (person: Person) => void;
  note: string;
  onWave?: (to: Person) => void;
}) => (
  <li>
    <span
      className="person-color"
      style={{ background: personColor(person) }}
      aria-hidden="true"
    />
    <span className="person-name">
      <b>{calledName(animalName(person), badge)}</b>{" "}
      <small>{badge?.title ?? note}</small>
    </span>
    {badge && (
      <button
        type="button"
        className="see-badge"
        aria-label={`Ver o crachá de ${badge.name}`}
        title="Ver o crachá"
        onClick={() => onBadge(person)}
      >
        <IdCard size={20} aria-hidden="true" />
      </button>
    )}
    {onWave && (
      <button
        type="button"
        className="wave"
        aria-label={`Acenar para ${calledName(animalName(person), badge)}`}
        onClick={() => onWave(person)}
      >
        <Hand size={16} aria-hidden="true" /> Acenar
      </button>
    )}
  </li>
);
// Who else is in the museum, and the choice of not being seen.
export default function PeoplePanel({
  state,
  alone,
  chat,
  unread,
  open,
  onToggle,
  onAlone,
  onWave,
  onAccount,
  badges,
  mine,
  onShowBadge,
  onBadge,
}: {
  state: CompanyState | null;
  alone: boolean;
  chat: Chat | null;
  // Messages that arrived with the panel closed.
  unread: number;
  open: boolean;
  onToggle: () => void;
  onAlone: (alone: boolean) => void;
  // At everyone in the same space, without `to`.
  onWave: (to?: Person) => void;
  onAccount?: () => void;
  badges: ReadonlyMap<string, Badge>;
  // The visitor's own, even when it is not shown.
  mine: MyBadge | null;
  onShowBadge: (shown: boolean) => void;
  onBadge: (person: Person) => void;
}) {
  const { status, self, people = [], here = [] } = state ?? {};
  // Not connected, or not yet: nothing to show or choose.
  if (!alone && (!status || status === "entering")) return null;
  return (
    <div className="museum-people">
      <button
        aria-expanded={open}
        aria-controls="museum-people-panel"
        onClick={onToggle}
      >
        <Users size={18} aria-hidden="true" />
        <span className="tool-label">
          {alone ? "Visitando só" : "Pessoas no museu"}
        </span>
        {!alone && (
          <span className="tool-count">{people.length + (self ? 1 : 0)}</span>
        )}
        {unread > 0 && (
          <span className="unread">
            {unread} {unread === 1 ? "nova" : "novas"}
          </span>
        )}
      </button>
      {open && (
        <section
          id="museum-people-panel"
          className="museum-people-panel"
          aria-label="Pessoas no museu"
        >
          {alone ? (
            <p>Você não aparece para outras pessoas nem vê quem está aqui.</p>
          ) : status === "full" ? (
            <p>
              O museu está cheio agora. Sua visita segue normalmente, e você
              aparece assim que abrir um lugar.
            </p>
          ) : (
            <>
              {/* First, so the line to write is in sight on small screens. */}
              {chat && self && (
                <Conversation
                  chat={chat}
                  self={self.id}
                  badges={badges}
                  onAccount={onAccount ?? (() => {})}
                />
              )}
              <ul>
                {self && (
                  <Name
                    person={self}
                    note="você"
                    badge={badges.get(self.id)}
                    onBadge={onBadge}
                  />
                )}
                {people.map((person) => {
                  const near = here.some((p) => p.id === person.id);
                  return (
                    <Name
                      key={person.id}
                      person={person}
                      badge={badges.get(person.id)}
                      onBadge={onBadge}
                      note={near ? "neste espaço" : "em outro espaço"}
                      onWave={near ? onWave : undefined}
                    />
                  );
                })}
              </ul>
              {mine?.badge ? (
                <button
                  type="button"
                  className="wave wave-all"
                  onClick={() => onShowBadge(!mine.shown)}
                >
                  <IdCard size={16} aria-hidden="true" />{" "}
                  {mine.shown
                    ? "Guardar meu crachá"
                    : "Mostrar meu nome num crachá"}
                </button>
              ) : (
                onAccount && (
                  <button
                    type="button"
                    className="wave wave-all"
                    onClick={onAccount}
                  >
                    <IdCard size={16} aria-hidden="true" /> Quero um crachá
                  </button>
                )
              )}
              {here.length > 1 && (
                <button
                  type="button"
                  className="wave wave-all"
                  onClick={() => onWave()}
                >
                  <Hand size={16} aria-hidden="true" /> Acenar para todas as
                  pessoas aqui
                </button>
              )}
              <p>
                {!people.length && "Por enquanto, só você está aqui. "}
                Os nomes de animal são sorteados, e o museu não guarda por onde
                você andou.
              </p>
            </>
          )}
          <button className="visit-alone" onClick={() => onAlone(!alone)}>
            {alone ? "Voltar a ver pessoas" : "Prefiro visitar só"}
          </button>
        </section>
      )}
    </div>
  );
}

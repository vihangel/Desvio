import { useState } from "react";
import type { CollectionSnapshot } from "../../../domain/entities";
import {
  RECORD_STATUSES,
  type RecordStatus,
} from "../../../domain/publication";
import { canEditRecord, type Access } from "../../../domain/access";
import { ListPage } from "../ui";
import WorkCard, { workItem, type WorkItem } from "./WorkCard";
const filterLabels: Record<RecordStatus, string> = {
  published: "Publicadas",
  draft: "Rascunhos",
  archived: "Desativadas",
};
type Filter = RecordStatus | "review" | "all";
const matchesFilter = (work: WorkItem, filter: Filter) =>
  filter === "all" ||
  (filter === "review"
    ? !!work.record.reviewRequested
    : work.status === filter);
export default function WorksList({
  snapshot,
  access,
  onOpen,
  onCreate,
  onOpenRoom,
  canCreate,
}: {
  snapshot: CollectionSnapshot;
  access: Access;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onOpenRoom: (id: string) => void;
  canCreate: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const artist = access.kind === "artist";
  const works = snapshot.records
    .filter((record) => canEditRecord(access, snapshot, record.id))
    .map((record) => workItem(snapshot, record));
  const count = (f: Filter) => works.filter((w) => matchesFilter(w, f)).length;
  const term = query.trim().toLocaleLowerCase("pt-BR");
  const visible = works.filter(
    (w) =>
      matchesFilter(w, filter) &&
      (!term ||
        `${w.record.title} ${w.author} ${w.room?.name ?? ""}`
          .toLocaleLowerCase("pt-BR")
          .includes(term)),
  );
  const groups = [
    ...[...snapshot.rooms].sort((a, b) => a.order - b.order),
    undefined,
  ]
    .map((room) => ({
      room,
      works: visible.filter((w) => w.room?.id === room?.id),
    }))
    .filter((group) => group.works.length > 0);
  const filters: Filter[] = [
    "all",
    ...(count("review") ? (["review"] as const) : []),
    ...RECORD_STATUSES,
  ];
  return (
    <ListPage
      title={artist ? "Obras das suas salas" : "Obras"}
      description={
        artist
          ? "Toque em uma obra para editar. Obras novas ou editadas vão para a curadoria antes de aparecer no site."
          : "Todas as obras, separadas por sala. Só as Publicadas aparecem no site."
      }
      action={
        canCreate && (
          <button type="button" className="primary" onClick={onCreate}>
            + Nova obra
          </button>
        )
      }
    >
      <div className="list-tools">
        <input
          type="search"
          placeholder="Buscar por título, artista ou sala"
          aria-label="Buscar obras"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="chip-row" role="group" aria-label="Filtrar por status">
          {filters.map((f) => (
            <button
              type="button"
              key={f}
              aria-pressed={filter === f}
              className={filter === f ? "chip active" : "chip"}
              onClick={() => setFilter(f)}
            >
              {f === "all"
                ? "Todas"
                : f === "review"
                  ? artist
                    ? "Em revisão"
                    : "Para revisar"
                  : filterLabels[f]}{" "}
              <span>{count(f)}</span>
            </button>
          ))}
        </div>
      </div>
      {groups.map(({ room, works }) => (
        <section className="work-group" key={room?.id ?? "none"}>
          <h2>
            {room?.name ?? "Sem sala"}
            {room && (
              <button
                type="button"
                className="link-button"
                aria-label={`Abrir a sala ${room.name}`}
                onClick={() => onOpenRoom(room.id)}
              >
                Abrir sala
              </button>
            )}
          </h2>
          <ul className="card-list">
            {works.map((work) => (
              <li key={work.record.id}>
                <WorkCard
                  work={work}
                  access={access}
                  onOpen={() => onOpen(work.record.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!visible.length && (
        <p className="empty-state">
          {works.length
            ? "Nenhuma obra encontrada com esses filtros."
            : artist
              ? "Ainda não há obras nas suas salas."
              : "Nenhuma obra cadastrada."}
        </p>
      )}
    </ListPage>
  );
}

import { useState } from "react";
import type {
  CollectionSnapshot,
  ExhibitionRoom,
} from "../../../domain/entities";
import type { Access } from "../../../domain/access";
import { freeSlots } from "../../../domain/mounting";
import { slotSupports } from "../../../domain/slots";
import { SelectField } from "../ui";
import WorkCard, { workItem } from "../works/WorkCard";
import RoomNav, { type RoomPage } from "./RoomNav";
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
// A room opens here: the works in it, and how to put more.
export default function RoomWorks({
  room,
  snapshot,
  access,
  busy,
  onBack,
  onPage,
  onOpenWork,
  onCreate,
  onBring,
}: {
  room: ExhibitionRoom;
  snapshot: CollectionSnapshot;
  access: Access;
  busy: boolean;
  onBack: () => void;
  onPage: (page: RoomPage) => void;
  onOpenWork: (id: string) => void;
  onCreate: () => void;
  // Only curators: an artist's change would take the work off the site.
  onBring?: (recordId: string) => Promise<boolean>;
}) {
  const [chosen, setChosen] = useState("");
  const inRoom = (recordId: string) =>
    snapshot.placements.some(
      (p) => p.recordId === recordId && p.roomId === room.id,
    );
  const works = snapshot.records
    .filter((r) => inRoom(r.id))
    .map((r) => workItem(snapshot, r));
  const free = freeSlots(snapshot, room);
  const others = snapshot.records
    .filter((r) => !inRoom(r.id))
    .filter((r) => {
      const media = snapshot.media.find((m) => m.recordId === r.id);
      return !!media && free.some((slot) => slotSupports(slot, media.type));
    })
    .map((r) => workItem(snapshot, r));
  return (
    <section className="list-page">
      <button type="button" className="back-link" onClick={onBack}>
        ← Salas
      </button>
      <div className="list-header">
        <div>
          <h1>{room.name}</h1>
          <p className="section-description">
            {plural(works.length, "obra", "obras")} ·{" "}
            {free.length
              ? plural(free.length, "lugar livre", "lugares livres")
              : "sala cheia"}
          </p>
        </div>
        <button
          type="button"
          className="primary"
          disabled={busy || !free.length}
          onClick={onCreate}
        >
          + Nova obra nesta sala
        </button>
      </div>
      <RoomNav current="obras" onOpen={onPage} />
      {works.length ? (
        <ul className="card-list">
          {works.map((work) => (
            <li key={work.record.id}>
              <WorkCard
                work={work}
                access={access}
                onOpen={() => onOpenWork(work.record.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-state">Ainda não há obras nesta sala.</p>
      )}
      {!free.length && (
        <p className="field-hint">
          Para caber mais uma obra, aumente a capacidade em “Dados da sala” ou
          leve uma obra para outra sala.
        </p>
      )}
      {onBring && others.length > 0 && (
        <div className="form-section">
          <h2>Trazer uma obra de outra sala</h2>
          <SelectField
            label="Obra"
            hint="Ela sai da sala em que está e vem para um lugar livre daqui. Se estiver publicada, muda no site na hora."
            value={chosen}
            options={[
              { value: "", label: "Escolha uma obra" },
              ...others.map((w) => ({
                value: w.record.id,
                label: [w.record.title, w.room?.name]
                  .filter(Boolean)
                  .join(" · "),
              })),
            ]}
            onChange={setChosen}
          />
          <button
            type="button"
            className="outline"
            disabled={busy || !chosen}
            onClick={() =>
              void onBring(chosen).then((ok) => ok && setChosen(""))
            }
          >
            Trazer para esta sala
          </button>
        </div>
      )}
    </section>
  );
}

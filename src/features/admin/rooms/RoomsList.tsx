import type { ReactNode } from "react";
import type { CollectionSnapshot } from "../../../domain/entities";
import { ROOM_LIMIT } from "../../../domain/constants";
import { editableRooms, type Access } from "../../../domain/access";
import { freeSlots } from "../../../domain/mounting";
import { ItemCard, ListPage } from "../ui";
import { WorkThumb, workItem } from "../works/WorkCard";
export default function RoomsList({
  snapshot,
  access,
  busy,
  onOpen,
  onCreate,
  onOrder,
  children,
}: {
  snapshot: CollectionSnapshot;
  access: Access;
  busy: boolean;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onOrder: (ids: string[]) => Promise<boolean>;
  children?: ReactNode;
}) {
  const curator = access.kind === "curator";
  const rooms = [...editableRooms(access, snapshot)].sort(
    (a, b) => a.order - b.order,
  );
  const move = (index: number, delta: number) => {
    const ids = rooms.map((r) => r.id);
    [ids[index + delta], ids[index]] = [ids[index], ids[index + delta]];
    void onOrder(ids);
  };
  return (
    <ListPage
      title={curator ? "Salas" : "Suas salas"}
      description={
        curator
          ? "Toque em uma sala para ver e mudar as obras dela. A visita segue esta ordem."
          : "Toque em uma sala para ver as obras dela, montar em 3D ou mudar o nome e o texto. Mudanças na sala aparecem direto no site."
      }
      action={
        curator && (
          <button
            type="button"
            className="primary"
            disabled={busy || rooms.length >= ROOM_LIMIT}
            onClick={onCreate}
          >
            + Nova sala
          </button>
        )
      }
    >
      <ol className="card-list">
        {rooms.map((room, index) => {
          const works = snapshot.records
            .map((r) => workItem(snapshot, r))
            .filter((w) => w.room?.id === room.id);
          const free = freeSlots(snapshot, room).length;
          return (
            <li key={room.id} className="room-item">
              <ItemCard
                thumb={
                  <span className="item-thumb room-number" aria-hidden="true">
                    {room.order + 1}
                  </span>
                }
                onOpen={() => onOpen(room.id)}
              >
                <b>{room.name}</b>
                <small>
                  {works.length === 1 ? "1 obra" : `${works.length} obras`} ·{" "}
                  {free === 0
                    ? "sala cheia"
                    : free === 1
                      ? "1 lugar livre"
                      : `${free} lugares livres`}
                </small>
                {works.length > 0 && (
                  <span className="room-thumbs" aria-hidden="true">
                    {works.slice(0, 6).map((w) => (
                      <WorkThumb key={w.record.id} work={w} />
                    ))}
                    {works.length > 6 && <small>+{works.length - 6}</small>}
                  </span>
                )}
              </ItemCard>
              {curator && rooms.length > 1 && (
                <span className="reorder">
                  <button
                    type="button"
                    aria-label={`Mover ${room.name} para antes`}
                    disabled={busy || index === 0}
                    onClick={() => move(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Mover ${room.name} para depois`}
                    disabled={busy || index === rooms.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {!rooms.length && (
        <p className="empty-state">
          {curator
            ? "Nenhuma sala."
            : "Nenhuma sala está vinculada a você ainda. Peça à curadoria."}
        </p>
      )}
      {children}
    </ListPage>
  );
}

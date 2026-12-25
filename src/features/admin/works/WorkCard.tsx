import type {
  CollectionRecord,
  CollectionSnapshot,
} from "../../../domain/entities";
import type { Access } from "../../../domain/access";
import {
  asRecordStatus,
  recordStatusLabels,
} from "../../../domain/publication";
import { posterOf } from "../../../domain/selectors";
import { slotLabel } from "../../../domain/slots";
import { ItemCard, StatusPill } from "../ui";
const mediaIcons = { video: "▶", model: "◈", image: "▣" };
// What the lists show about a work, wherever it appears.
export function workItem(
  snapshot: CollectionSnapshot,
  record: CollectionRecord,
) {
  const media = snapshot.media.find((m) => m.recordId === record.id);
  const placement = snapshot.placements.find((p) => p.recordId === record.id);
  const room = snapshot.rooms.find((r) => r.id === placement?.roomId);
  return {
    record,
    status: asRecordStatus(record.status),
    image:
      media?.type === "image"
        ? media.src
        : media?.type === "model" && media.src
          ? posterOf(media.src)
          : undefined,
    icon: mediaIcons[media?.type ?? "image"],
    author: [
      ...record.credits.map(
        (c) => snapshot.artists.find((a) => a.id === c.artistId)?.name,
      ),
      record.creditNote,
    ]
      .filter(Boolean)
      .join(" e "),
    room,
    place: room && placement ? slotLabel(room, placement.slotId) : undefined,
  };
}
export type WorkItem = ReturnType<typeof workItem>;
export const WorkThumb = ({ work }: { work: WorkItem }) =>
  work.image ? (
    <img src={work.image} alt="" />
  ) : (
    <span className="item-thumb" aria-hidden="true">
      {work.icon}
    </span>
  );
export default function WorkCard({
  work,
  access,
  onOpen,
}: {
  work: WorkItem;
  access: Access;
  onOpen: () => void;
}) {
  const artist = access.kind === "artist";
  const { record, status } = work;
  return (
    <ItemCard thumb={<WorkThumb work={work} />} onOpen={onOpen}>
      <b>{record.title}</b>
      <small>{[work.author, work.place].filter(Boolean).join(" · ")}</small>
      <span className="item-pills">
        <StatusPill tone={status}>
          {artist && status === "published"
            ? "No site"
            : recordStatusLabels[status]}
        </StatusPill>
        {record.reviewNote && !record.reviewRequested && (
          <StatusPill tone="returned">
            {artist ? "Devolvida com comentário" : "Devolvida"}
          </StatusPill>
        )}
        {record.reviewRequested && (
          <StatusPill tone="review">
            {artist ? "Em revisão" : "Enviada pela pessoa artista"}
          </StatusPill>
        )}
      </span>
    </ItemCard>
  );
}

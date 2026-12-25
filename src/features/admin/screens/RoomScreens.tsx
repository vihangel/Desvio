import { useMemo } from "react";
import type {
  CollectionSnapshot,
  CollectionState,
} from "../../../domain/entities";
import type { CollectionRepository } from "../../../domain/repository";
import { isOnAir } from "../../../domain/publication";
import LocalImport from "../LocalImport";
import ExhibitionEditor from "../rooms/ExhibitionEditor";
import RoomEditor, { newRoom } from "../rooms/RoomEditor";
import RoomNav, { type RoomPage } from "../rooms/RoomNav";
import RoomsList from "../rooms/RoomsList";
import RoomWorks from "../rooms/RoomWorks";
import { NotFound, useConfirm } from "../ui";
import RoomStage from "../stage/RoomStage";
import { adminPath } from "../useAdminRoute";
import type { AdminContext } from "./types";
export function RoomsListScreen({
  admin,
  repository,
  loadLocalDraft,
  onChange,
}: {
  admin: AdminContext;
  repository: CollectionRepository;
  loadLocalDraft?: () => Promise<CollectionSnapshot>;
  onChange: (state: CollectionState) => void;
}) {
  const { state, access, curator, remote, editor, setDirty, open } = admin;
  const confirm = useConfirm();
  return (
    <RoomsList
      snapshot={state.draft}
      access={access}
      busy={editor.busy}
      onOpen={(id) => open("rooms", id)}
      onCreate={() => open("rooms", "nova")}
      onOrder={editor.reorderRooms}
    >
      {curator && (
        <>
          <ExhibitionEditor
            key={`exhibition-${state.revision}`}
            snapshot={state.draft}
            live={isOnAir(state.draft)}
            busy={editor.busy}
            onSave={editor.saveExhibition}
            onPublish={editor.publish}
            onArchive={editor.archive}
            onDirty={setDirty}
          />
          {remote && loadLocalDraft && (
            <LocalImport
              repository={repository}
              revision={state.revision}
              load={loadLocalDraft}
              onChange={onChange}
            />
          )}
          {!remote && (
            <button
              type="button"
              disabled={editor.busy}
              className="link-button danger-link"
              onClick={async () => {
                if (
                  await confirm({
                    title: "Restaurar o acervo de exemplo?",
                    body: "Apaga as alterações feitas neste navegador.",
                    confirmLabel: "Restaurar",
                    tone: "danger",
                  })
                )
                  void editor.reset();
              }}
            >
              Restaurar acervo de exemplo
            </button>
          )}
        </>
      )}
    </RoomsList>
  );
}
// A room has three pages: its works (where it opens), its details ("dados")
// and the 3D editor ("montar").
export function RoomScreen({
  admin,
  id,
  view: page,
}: {
  admin: AdminContext;
  id: string;
  view?: string;
}) {
  const { state, view, access, curator, editor, setDirty, open, toList } =
    admin;
  const isNew = id === "nova" && curator;
  const draftRoom = useMemo(() => newRoom(state.draft.rooms.length), [id]);
  const initial = isNew ? draftRoom : view.rooms.find((r) => r.id === id);
  if (!initial)
    return (
      <NotFound
        text="Sala não encontrada ou não vinculada a você."
        onBack={() => toList("rooms")}
      />
    );
  const openPage = (next: RoomPage) =>
    open("rooms", initial.id, next === "obras" ? undefined : next);
  if (!isNew && page !== "dados")
    return (
      <RoomWorks
        key={initial.id}
        room={initial}
        snapshot={view}
        access={access}
        busy={editor.busy}
        onBack={() => open("rooms")}
        onPage={openPage}
        onOpenWork={(work) => admin.openWork(work, initial.id)}
        onCreate={() => admin.openWork("nova", initial.id)}
        onBring={
          curator ? (work) => editor.moveToRoom(work, initial) : undefined
        }
      />
    );
  return (
    <RoomEditor
      key={`${initial.id}:${state.revision}`}
      initial={initial}
      isNew={isNew}
      snapshot={state.draft}
      access={access}
      busy={editor.busy}
      onDirty={setDirty}
      onBack={() => open("rooms")}
      nav={isNew ? undefined : <RoomNav current="dados" onOpen={openPage} />}
      onSave={async (room) => {
        const ok = await editor.saveRoom(room);
        if (ok && isNew) await admin.replaceWithSaved("rooms", room.id);
        return ok;
      }}
      onDelete={async (room) => {
        if (await editor.deleteRoom(room)) toList("rooms");
      }}
    />
  );
}
// The room's 3D editor: lights, colours and where each work stands.
export function RoomStageScreen({
  admin,
  id,
  onPreview,
}: {
  admin: AdminContext;
  id: string;
  onPreview: (path: string) => Promise<unknown>;
}) {
  const { state, view, editor, setDirty, open, toList } = admin;
  const room = view.rooms.find((r) => r.id === id);
  if (!room)
    return (
      <NotFound
        text="Sala não encontrada ou não vinculada a você."
        onBack={() => toList("rooms")}
      />
    );
  const firstWork = view.placements.find((p) => p.roomId === id)?.recordId;
  return (
    <RoomStage
      key={`${room.id}:${state.revision}`}
      room={room}
      snapshot={view}
      busy={editor.busy}
      onDirty={setDirty}
      onBack={() => open("rooms", id)}
      onSave={editor.saveRoomLayout}
      onPreview={() =>
        void onPreview(
          `${adminPath("preview")}${firstWork ? `?obra=${firstWork}` : ""}`,
        )
      }
    />
  );
}

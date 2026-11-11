import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type {
  Artwork,
  ExhibitionRoom,
  MediaType,
} from "../../../domain/entities";
import { selectArtworks } from "../../../domain/selectors";
import { unlitPlacements } from "../../../domain/lighting";
import type { RoomLayout } from "../../../domain/roomLayout";
import { UnsavedPill, useConfirm } from "../ui";
import StagePanel from "./StagePanel";
import { useStageLayout } from "./useStageLayout";
import type { GizmoMode } from "./StageCanvas";
const StageCanvas = lazy(() => import("./StageCanvas"));
// Full-screen editor for one room: the room in 3D on one side, everything it
// can do as plain controls on the other.
export default function RoomStage({
  room,
  snapshot,
  busy,
  onSave,
  onBack,
  onPreview,
  onDirty,
}: {
  room: ExhibitionRoom;
  snapshot: Parameters<typeof selectArtworks>[0];
  busy: boolean;
  onSave: (layout: RoomLayout) => Promise<boolean>;
  onBack: () => void;
  onPreview: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const confirm = useConfirm();
  const placements = useMemo(
    () => snapshot.placements.filter((p) => p.roomId === room.id),
    [snapshot, room.id],
  );
  const mediaTypes = useMemo(
    () =>
      Object.fromEntries(
        placements.map((p) => [
          p.id,
          snapshot.media.find((m) => m.id === p.mediaId)?.type ?? "image",
        ]),
      ) as Record<string, MediaType>,
    [placements, snapshot.media],
  );
  const works: Artwork[] = useMemo(
    () => selectArtworks(snapshot).filter((a) => a.roomId === room.id),
    [snapshot, room.id],
  );
  const stage = useStageLayout(room, placements, mediaTypes);
  const [advanced, setAdvanced] = useState(false);
  const [mode, setMode] = useState<GizmoMode>("translate");
  useEffect(() => {
    onDirty(stage.dirty);
    return () => onDirty(false);
  }, [stage.dirty, onDirty]);
  // Ctrl/Cmd+Z undoes, Shift+Ctrl/Cmd+Z redoes, outside text fields.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      e.preventDefault();
      if (e.shiftKey) stage.redo();
      else stage.undo();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const shown = { ...room, ...stage.layout };
  const unlit = unlitPlacements(
    shown,
    placements.map((p) => ({
      ...p,
      ...stage.layout.placements.find((l) => l.id === p.id),
    })),
  ).map((p) => p.id);
  return (
    <div className="stage">
      <div className="stage-header">
        <button type="button" className="back-link" onClick={onBack}>
          ← {room.name}
        </button>
        <h1>Montar a sala</h1>
        {stage.dirty && <UnsavedPill />}
        <div className="inline-actions">
          <button
            type="button"
            className="outline"
            disabled={!stage.canUndo}
            onClick={stage.undo}
          >
            Desfazer
          </button>
          <button
            type="button"
            className="outline"
            disabled={!stage.canRedo}
            onClick={stage.redo}
          >
            Refazer
          </button>
          <button
            type="button"
            className="link-button"
            disabled={!stage.dirty}
            onClick={async () => {
              if (
                await confirm({
                  title: "Voltar à montagem salva?",
                  body: "As mudanças desta tela são descartadas.",
                  confirmLabel: "Descartar mudanças",
                  tone: "danger",
                })
              )
                stage.reset();
            }}
          >
            Descartar
          </button>
          <button
            type="button"
            className="outline"
            disabled={busy}
            onClick={onPreview}
          >
            Ver como visitante
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy || !stage.dirty}
            onClick={() => void onSave(stage.layout)}
          >
            {busy ? "Salvando…" : "Salvar montagem"}
          </button>
        </div>
      </div>
      <div className="stage-body">
        <div
          className="stage-canvas"
          role="img"
          aria-label={`Vista 3D da sala ${room.name}. Tudo o que se faz aqui também está no painel de propriedades.`}
        >
          <Suspense fallback={<p role="status">Carregando a sala…</p>}>
            <StageCanvas
              room={room}
              works={works}
              stage={stage}
              mediaTypes={mediaTypes}
              mode={mode}
              advanced={advanced}
            />
          </Suspense>
          <p className="stage-help">
            Arraste para girar a vista, use dois dedos ou a roda do mouse para
            aproximar. Toque em uma obra ou em uma luz para movê-la.
          </p>
        </div>
        <StagePanel
          room={room}
          works={works}
          stage={stage}
          mediaTypes={mediaTypes}
          advanced={advanced}
          onAdvanced={setAdvanced}
          mode={mode}
          onMode={setMode}
          unlit={unlit}
        />
      </div>
    </div>
  );
}

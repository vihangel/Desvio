import type { GalleryNavigation } from "../../gallery/types";
import { lazy, Suspense, useState, useCallback, useMemo } from "react";
import { Compass, Info, List, Volume2, VolumeX } from "lucide-react";
import type { Artwork, ExhibitionRoom } from "../../domain/entities";
import { tourStops } from "../../domain/tour";
import { prefersReducedMotion } from "../../shared/motion";
import { preferences, usePreferences } from "../../shared/preferences";
import MobileJoystick from "./MobileJoystick";
import TourPanel from "./TourPanel";
const Gallery = lazy(() => import("../../gallery/Gallery"));
export default function VisitPage({
  works,
  rooms,
  onSelect,
  disabled,
  initialGuided,
  initialWorkId,
}: {
  works: Artwork[];
  rooms: ExhibitionRoom[];
  onSelect: (art: Artwork) => void;
  disabled: boolean;
  initialGuided: boolean;
  initialWorkId?: string;
}) {
  const { sound, brightRooms } = usePreferences();
  const [focusedVideo, setFocusedVideo] = useState<Artwork | null>(null);
  const videoFocus = useCallback(
    (art: Artwork, focused: boolean) =>
      setFocusedVideo((current) =>
        focused ? art : current?.id === art.id ? null : current,
      ),
    [],
  );
  const [room, setRoom] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const tour = useMemo(() => tourStops(works), [works]);
  const [jumpTo, setJumpTo] = useState<GalleryNavigation>(() => {
    const first = initialGuided ? tour[0] : undefined;
    if (first)
      return {
        room: first.room,
        version: 0,
        focus: first.placement,
        walk: !prefersReducedMotion(),
      };
    const work = works.find((w) => w.id === initialWorkId);
    return { room: work?.room ?? 0, version: 0, focus: work?.placement };
  });
  const [guided, setGuided] = useState(initialGuided);
  const [stop, setStop] = useState(0);
  // On the way to the current stop of the guided visit.
  const [walking, setWalking] = useState(!!jumpTo.walk);
  const index = tour.length ? stop % tour.length : 0;
  const current = tour[index];
  const activeRoom = rooms.find((r) => r.order === room) ?? rooms[0];
  const roomWorks = works.filter((w) => w.roomId === activeRoom?.id);
  const jump = (order: number) => {
    setWalking(false);
    setJumpTo((j) => ({ room: order, version: j.version + 1 }));
  };
  // Takes the visitor to a work, without opening it: at once, or on foot.
  const goTo = (work: Artwork, walk = false) => {
    setWalking(walk);
    setJumpTo((j) => ({
      room: work.room,
      version: j.version + 1,
      focus: work.placement,
      walk,
    }));
  };
  const goToStop = (next: number) => {
    setStop(next);
    goTo(tour[next], !prefersReducedMotion());
  };
  const arrive = useCallback(() => setWalking(false), []);
  const toggleGuided = () => {
    setGuided(!guided);
    if (guided) setWalking(false);
    else if (current) goToStop(index);
  };
  return (
    <main className="viewer" aria-labelledby="visit-title">
      <h1 id="visit-title" className="sr-only">
        Museu 3D
      </h1>
      {/* The 3D scene is visual only; every work is also reachable through
          "Obras desta sala" and the room menu, which screen readers can use. */}
      <div className="viewer-scene" aria-hidden="true">
        <Suspense fallback={<p>Carregando museu…</p>}>
          <Gallery
            works={works}
            rooms={rooms}
            jumpTo={jumpTo}
            onSelect={onSelect}
            onRoom={setRoom}
            onVideoFocus={videoFocus}
            enabled={!disabled}
            brightRooms={brightRooms}
            guided={guided}
            onArrive={arrive}
          />
        </Suspense>
      </div>
      <p className="sr-only" aria-live="polite">
        {activeRoom &&
          `Sala ${activeRoom.order + 1} de ${rooms.length}: ${activeRoom.name}. ${roomWorks.length} obra(s).`}
      </p>
      <div className="viewer-top">
        {activeRoom && (
          <div className="scene-title">
            <small>
              SALA {activeRoom.order + 1} DE {rooms.length}
            </small>
            <h2>{activeRoom.name}</h2>
            <p>{activeRoom.subtitle}</p>
          </div>
        )}
        <nav className="room-picker" aria-label="Salas">
          {rooms.map((r) => (
            <button
              key={r.id}
              className={room === r.order ? "active" : ""}
              aria-current={room === r.order ? "location" : undefined}
              onClick={() => jump(r.order)}
            >
              {r.order + 1} · {r.name}
            </button>
          ))}
        </nav>
        {/* Phones: one compact control instead of a stack of buttons. */}
        <label className="room-select">
          <span className="sr-only">Ir para a sala</span>
          <select
            value={activeRoom?.order ?? 0}
            onChange={(e) => jump(Number(e.target.value))}
          >
            {rooms.map((r) => (
              <option key={r.id} value={r.order}>
                Sala {r.order + 1} · {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <MobileJoystick disabled={disabled} />
      {focusedVideo && !disabled && (
        <div className="video-watch-action">
          <span>{focusedVideo.title}</span>
          <button onClick={() => onSelect(focusedVideo)}>
            Ampliar vídeo e ver detalhes
          </button>
        </div>
      )}
      <div className="viewer-tools">
        <button
          className="sound-toggle"
          aria-pressed={sound}
          onClick={() => preferences.set({ sound: !sound })}
        >
          {sound ? (
            <Volume2 size={18} aria-hidden="true" />
          ) : (
            <VolumeX size={18} aria-hidden="true" />
          )}
          <span className="tool-label">
            {sound ? "Som ligado" : "Som desligado"}
          </span>
        </button>
        <div className="room-works">
          <button
            aria-expanded={listOpen}
            aria-controls="room-works-list"
            onClick={() => setListOpen(!listOpen)}
          >
            <List size={18} aria-hidden="true" />
            <span className="tool-label">Obras desta sala</span>
            <span className="tool-count">{roomWorks.length}</span>
          </button>
          {listOpen && (
            <ul id="room-works-list">
              {roomWorks.map((w) => (
                <li key={w.id}>
                  <button onClick={() => onSelect(w)}>
                    <b>{w.title}</b>
                    <small>
                      {[w.author, w.kind].filter(Boolean).join(" · ")}
                    </small>
                  </button>
                  <button
                    className="go-to-work"
                    aria-label={`Ir até ${w.title}`}
                    onClick={() => {
                      goTo(w);
                      setListOpen(false);
                    }}
                  >
                    Ir até
                  </button>
                </li>
              ))}
              {!roomWorks.length && <li>Esta sala ainda não tem obras.</li>}
            </ul>
          )}
        </div>
        <button
          className="guide-toggle"
          aria-pressed={guided}
          onClick={toggleGuided}
        >
          <Compass size={17} aria-hidden="true" />
          <span className="tool-label">
            {guided ? "Encerrar visita guiada" : "Iniciar visita guiada"}
          </span>
        </button>
      </div>
      <span className="crosshair" aria-hidden="true">
        +
      </span>
      <p className="help">
        <Info size={15} aria-hidden="true" /> ↑ ↓ ou W S para andar · ← → para
        virar · A D para o lado · Arraste para olhar · Clique nas obras ou use
        “Obras desta sala”
      </p>
      {guided && (
        <TourPanel
          current={current}
          index={index}
          total={tour.length}
          walking={walking}
          onOpen={onSelect}
          onSkip={() => goTo(current)}
          onNext={() => goToStop((index + 1) % tour.length)}
        />
      )}
    </main>
  );
}

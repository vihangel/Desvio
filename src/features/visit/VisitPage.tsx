import type { DeskView } from "../../gallery/FrontWall";
import type { GalleryNavigation, VisitorState } from "../../gallery/types";
import {
  lazy,
  Suspense,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from "react";
import {
  Armchair,
  Compass,
  ConciergeBell,
  FileText,
  Library,
  Info,
  List,
  Map,
  MapPin,
  Volume2,
  VolumeX,
} from "lucide-react";
import { calledName, type BadgeService } from "../../domain/badges";
import type { ChatService } from "../../domain/chat";
import {
  animalName,
  personColor,
  wavedText,
  type CompanyConnection,
  type Person,
} from "../../domain/company";
import type {
  Artist,
  Artwork,
  Book,
  ExhibitionRoom,
} from "../../domain/entities";
import {
  arrivalSpot,
  floorPlan,
  freeSeat,
  seatsIn,
  LIBRARY,
  MEMORY,
  placeInPlan,
  RECEPTION,
  spaceById,
} from "../../domain/floorPlan";
import { themeLabel, themeOf } from "../../domain/library";
import type { Seat } from "../../domain/libraryLayout";
import { scenographyFor } from "../../domain/scenography";
import { onBoard, type MuralService } from "../../domain/mural";
import { tourStops } from "../../domain/tour";
import { ENTRE_FIOS_TEXTS } from "../../shared/entreFiosTexts";
import { prefersReducedMotion } from "../../shared/motion";
import { preferences, usePreferences } from "../../shared/preferences";
import { useStateMap } from "../../shared/useStateMap";
import { artistsByCity } from "../../domain/artistMap";
import { ArtistOpener } from "../../gallery/artistOpener";
import { MAP_HOW, MAP_INVITE, MAP_SIGN_UP } from "../../shared/artistMapTexts";
import ArtistCard from "../artists/ArtistCard";
import ArtistNames from "../artists/ArtistNames";
import VisitDialog from "./VisitDialog";
import BookDialog from "./BookDialog";
import CallsDialog from "./CallsDialog";
import MuralDialog from "./MuralDialog";
import PostcardDialog from "./PostcardDialog";
import ShopDialog from "./ShopDialog";
import MapPanel from "./MapPanel";
import MobileJoystick from "./MobileJoystick";
import PeoplePanel from "./PeoplePanel";
import RoomTextsDialog from "./RoomTextsDialog";
import TourPanel from "./TourPanel";
import AccountDialog from "./AccountDialog";
import BadgeDialog from "./BadgeDialog";
import { useBadges } from "./useBadges";
import { useChat } from "./useChat";
import { useCompany } from "./useCompany";
import { useMural } from "./useMural";
// What to do in the spaces that are not rooms.
const HINTS = {
  reception: "Siga pelas portas ao fundo ou escolha uma sala no mapa.",
  lounge: "Uma pausa entre as salas.",
  library: "Escolha um livro para abrir o texto, ou uma cadeira para sentar.",
  memory: "Toque numa cidade do mapa.",
  room: "",
};
const Gallery = lazy(() => import("../../gallery/Gallery"));
type Panel = "works" | "map" | "people" | "books" | "desk";
export default function VisitPage({
  works: storedWorks,
  artists,
  rooms,
  books = [],
  onSelect,
  disabled,
  initialGuided,
  initialWorkId,
  onAbout,
  onCatalogue,
  connection,
  chatService,
  muralService,
  badgeService,
}: {
  works: Artwork[];
  artists: Artist[];
  rooms: ExhibitionRoom[];
  books?: Book[];
  onSelect: (art: Artwork) => void;
  disabled: boolean;
  initialGuided: boolean;
  initialWorkId?: string;
  onAbout?: () => void;
  // Opens the catalogue of the exhibition the room recreates.
  onCatalogue?: () => void;
  // Without it, the visit is solitary.
  connection?: CompanyConnection;
  // Without it, those people do not talk.
  chatService?: ChatService;
  // Without it, nobody leaves their name in the reception.
  muralService?: MuralService;
  // Without it, nobody wears a badge.
  badgeService?: BadgeService;
}) {
  const { sound, brightRooms, alone } = usePreferences();
  const [focusedVideo, setFocusedVideo] = useState<Artwork | null>(null);
  const videoFocus = useCallback(
    (art: Artwork, focused: boolean) =>
      setFocusedVideo((current) =>
        focused ? art : current?.id === art.id ? null : current,
      ),
    [],
  );
  const plan = useMemo(() => floorPlan(rooms), [rooms]);
  const works = useMemo(
    () => placeInPlan(plan, storedWorks),
    [plan, storedWorks],
  );
  const visitor = useRef<VisitorState>({
    ...arrivalSpot(spaceById(plan, RECEPTION)),
    yaw: 0,
  });
  const [open, setOpen] = useState<Panel | null>(null);
  const toggle = (panel: Panel) => setOpen(open === panel ? null : panel);
  const tour = useMemo(() => tourStops(works, plan), [works, plan]);
  const [jumpTo, setJumpTo] = useState<GalleryNavigation>(() => {
    const first = initialGuided ? tour[0] : undefined;
    if (first)
      return {
        space: first.roomId,
        version: 0,
        focus: first.placement,
        walk: !prefersReducedMotion(),
      };
    const work = works.find((w) => w.id === initialWorkId);
    return {
      space: work?.roomId ?? RECEPTION,
      version: 0,
      focus: work?.placement,
    };
  });
  const [here, setHere] = useState(initialWorkId ? jumpTo.space : RECEPTION);
  const company = useCompany(connection, alone, here, visitor);
  const { chat, speech, unread, muted } = useChat(
    chatService,
    company.state?.self,
    here,
    open === "people",
  );
  const { badges, mine, show } = useBadges(
    badgeService,
    chatService?.accounts,
    company.state?.self,
    company.state?.people,
  );
  // Whose badge is being seen up close.
  const [wearer, setWearer] = useState<Person | null>(null);
  const seen = wearer && badges.get(wearer.id);
  const [account, setAccount] = useState(false);
  const greetings = wavedText(
    company.waves.filter((p) => !muted.has(p.id)),
    (p) => calledName(animalName(p), badges.get(p.id)),
  );
  const [seat, setSeat] = useState<Seat | null>(null);
  const { others } = company;
  // On that seat, unless someone took it, or on the closest one.
  const sit = useCallback(
    (wanted?: Seat) => {
      const free = freeSeat(
        plan,
        wanted ?? visitor.current,
        others.current.values(),
      );
      if (free && (!wanted || free.id === wanted.id)) setSeat(free);
    },
    [plan, others],
  );
  const stand = useCallback(() => setSeat(null), []);
  const [desk, setDesk] = useState<DeskView | null>(null);
  const { mural, sign, erase } = useMural(muralService, here === RECEPTION);
  const closeDesk = useCallback(() => setDesk(null), []);
  // For the stamp on the postcard.
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => setVisited((was) => new Set(was).add(here)), [here]);
  const [book, setBook] = useState<Book | null>(null);
  // From the map of artists: someone's card, and everyone as a list.
  const [card, setCard] = useState<Artist | null>(null);
  const [listing, setListing] = useState(false);
  const [city, setCity] = useState<string>();
  const stateMap = useStateMap();
  const [guided, setGuided] = useState(initialGuided);
  const [stop, setStop] = useState(0);
  // On the way to the current stop of the guided visit.
  const [walking, setWalking] = useState(!!jumpTo.walk);
  const index = tour.length ? stop % tour.length : 0;
  const current = tour[index];
  const space = spaceById(plan, here);
  const activeRoom = space.room;
  const exhibited = activeRoom && scenographyFor(activeRoom);
  const [reading, setReading] = useState(false);
  const readTexts = useCallback(() => setReading(true), []);
  const destinations = [
    { id: RECEPTION, label: "Recepção" },
    ...[...rooms]
      .sort((a, b) => a.order - b.order)
      .map((r) => ({ id: r.id, label: `${r.order + 1} · ${r.name}` })),
    { id: LIBRARY, label: "Biblioteca" },
    { id: MEMORY, label: "Memória" },
  ];
  const deskList = [
    {
      title: "Lojinha",
      text: "Peças do museu e de artistas",
      onOpen: () => setDesk({ kind: "shop" }),
    },
    ...(mural
      ? [
          {
            title: "Mural de assinaturas",
            text: "Deixe seu nome e o dia da visita",
            onOpen: () => setDesk({ kind: "mural" }),
          },
        ]
      : []),
    {
      title: "Chamadas abertas",
      text: "Mapa de artistas e biblioteca de pesquisas",
      onOpen: () => setDesk({ kind: "calls" }),
    },
    {
      title: "Cartão-postal",
      text: "Com uma obra e o carimbo da visita",
      onOpen: () => setDesk({ kind: "postcard" }),
    },
    ...(onAbout
      ? [
          {
            title: "Sobre o museu",
            text: "O que é o Museu do Desvio",
            onOpen: onAbout,
          },
        ]
      : []),
  ];
  const roomWorks = works.filter((w) => w.roomId === activeRoom?.id);
  const jump = useCallback((id: string) => {
    setSeat(null);
    setWalking(false);
    setJumpTo((j) => ({ space: id, version: j.version + 1 }));
  }, []);
  // Takes the visitor to a work, without opening it: at once, or on foot.
  const goTo = (work: Artwork, walk = false) => {
    setSeat(null);
    setWalking(walk);
    setJumpTo((j) => ({
      space: work.roomId,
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
          <ArtistOpener value={setCard}>
            <Gallery
              works={works}
              plan={plan}
              visitor={visitor}
              jumpTo={jumpTo}
              onSelect={onSelect}
              onSpace={setHere}
              onGoTo={jump}
              onAbout={onAbout}
              onReadTexts={readTexts}
              onCatalogue={onCatalogue && (() => onCatalogue())}
              signatures={mural && onBoard(mural)}
              onOpenDesk={setDesk}
              onVideoFocus={videoFocus}
              artists={artists}
              books={books}
              onOpenBook={setBook}
              seat={seat}
              onSit={sit}
              onStand={stand}
              enabled={
                !disabled &&
                !reading &&
                !book &&
                !card &&
                !listing &&
                !desk &&
                !seen &&
                !(account && chat?.accounts)
              }
              brightRooms={brightRooms}
              guided={guided}
              onArrive={arrive}
              shared={!!connection && !alone}
              company={
                company.state
                  ? {
                      here: company.state.here,
                      others: company.others,
                      speech,
                      muted,
                      badges,
                      onBadge: setWearer,
                    }
                  : undefined
              }
            />
          </ArtistOpener>
        </Suspense>
      </div>
      <p className="sr-only" aria-live="polite">
        {activeRoom
          ? `Sala ${activeRoom.order + 1} de ${rooms.length}: ${activeRoom.name}. ${roomWorks.length} obra(s).`
          : `${space.name}.${seat ? " Você se sentou." : ""}`}
      </p>
      <div className="viewer-top">
        <div className="scene-title">
          <small>
            {activeRoom
              ? `SALA ${activeRoom.order + 1} DE ${rooms.length}`
              : "MUSEU VIRTUAL"}
          </small>
          <h2>{space.name}</h2>
          <p>{activeRoom?.subtitle ?? HINTS[space.kind]}</p>
        </div>
        <nav className="room-picker" aria-label="Salas">
          {destinations.map(({ id, label }) => (
            <button
              key={id}
              className={here === id ? "active" : ""}
              aria-current={here === id ? "location" : undefined}
              onClick={() => jump(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        {/* Phones: one compact control instead of a stack of buttons. */}
        <label className="room-select">
          <span className="sr-only">Ir para a sala</span>
          <select value={here} onChange={(e) => jump(e.target.value)}>
            {/* The lounge is only listed while there. */}
            {!destinations.some((d) => d.id === here) && (
              <option value={here}>{space.name}</option>
            )}
            {destinations.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {/* Always there, so screen readers notice when it changes. */}
      <div className="wave-notice" role="status">
        {greetings && <p>{greetings}</p>}
        {company.waved && <p>{company.waved}</p>}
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
        {here === RECEPTION && (
          <div className="room-works">
            <button
              aria-expanded={open === "desk"}
              aria-controls="desk-list"
              onClick={() => toggle("desk")}
            >
              <ConciergeBell size={18} aria-hidden="true" />
              <span className="tool-label">Na recepção</span>
            </button>
            {open === "desk" && (
              <ul id="desk-list">
                {deskList.map(({ title, text, onOpen }) => (
                  <li key={title}>
                    <button
                      onClick={() => {
                        setOpen(null);
                        onOpen();
                      }}
                    >
                      <b>{title}</b>
                      <small>{text}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {connection && (
          <PeoplePanel
            state={company.state}
            alone={alone}
            chat={chat}
            unread={unread}
            open={open === "people"}
            onToggle={() => toggle("people")}
            onAlone={(alone) => preferences.set({ alone })}
            onWave={company.wave}
            onAccount={() => setAccount(true)}
            badges={badges}
            mine={mine}
            onShowBadge={(shown) => void show(shown)}
            onBadge={setWearer}
          />
        )}
        <MapPanel
          plan={plan}
          here={here}
          visitor={visitor}
          open={open === "map"}
          onToggle={() => toggle("map")}
          onGoTo={(id) => {
            jump(id);
            setOpen(null);
          }}
        >
          <Map size={18} aria-hidden="true" />
          <span className="tool-label">Mapa</span>
        </MapPanel>
        {exhibited && (
          <button className="room-texts-button" onClick={readTexts}>
            <FileText size={18} aria-hidden="true" />
            <span className="tool-label">Textos da sala</span>
          </button>
        )}
        {seatsIn(plan, here).length > 0 && (
          <button
            className="sit-toggle"
            data-sitting={!!seat}
            onClick={() => (seat ? stand() : sit())}
          >
            <Armchair size={18} aria-hidden="true" />
            <span className="tool-label">{seat ? "Levantar" : "Sentar"}</span>
          </button>
        )}
        {here === MEMORY && (
          <div className="room-works">
            <button aria-haspopup="dialog" onClick={() => setListing(true)}>
              <MapPin size={18} aria-hidden="true" />
              <span className="tool-label">Artistas do mapa</span>
            </button>
          </div>
        )}
        {here === LIBRARY && (
          <div className="room-works">
            <button
              aria-expanded={open === "books"}
              aria-controls="library-list"
              onClick={() => toggle("books")}
            >
              <Library size={18} aria-hidden="true" />
              <span className="tool-label">Livros</span>
              <span className="tool-count">{books.length}</span>
            </button>
            {open === "books" && (
              <ul id="library-list">
                {books.map((b) => (
                  <li key={b.id}>
                    <a href={b.url} target="_blank" rel="noopener noreferrer">
                      <b>{b.title}</b>
                      <small>
                        {[b.author, themeLabel(themeOf(b))]
                          .filter(Boolean)
                          .join(" · ")}
                        <span className="sr-only"> (abre em outra aba)</span>
                      </small>
                    </a>
                  </li>
                ))}
                {!books.length && <li>A estante ainda não tem livros.</li>}
              </ul>
            )}
          </div>
        )}
        {activeRoom && (
          <div className="room-works">
            <button
              aria-expanded={open === "works"}
              aria-controls="room-works-list"
              onClick={() => toggle("works")}
            >
              <List size={18} aria-hidden="true" />
              <span className="tool-label">Obras desta sala</span>
              <span className="tool-count">{roomWorks.length}</span>
            </button>
            {open === "works" && (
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
                        setOpen(null);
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
        )}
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
      {account && chat?.accounts && (
        <AccountDialog
          accounts={chat.accounts}
          member={chat.member}
          onClose={() => setAccount(false)}
        />
      )}
      {wearer && seen && (
        <BadgeDialog
          badge={seen}
          color={personColor(wearer)}
          onClose={() => setWearer(null)}
        />
      )}
      {book && <BookDialog book={book} onClose={() => setBook(null)} />}
      {(desk?.kind === "shop" || desk?.kind === "donate") && (
        <ShopDialog
          initial={desk.kind === "donate" ? "donate" : desk.item}
          onClose={closeDesk}
        />
      )}
      {desk?.kind === "mural" && mural && (
        <MuralDialog
          mural={mural}
          onSign={sign}
          onErase={erase}
          onDonate={() => setDesk({ kind: "donate" })}
          onClose={closeDesk}
        />
      )}
      {desk?.kind === "calls" && <CallsDialog onClose={closeDesk} />}
      {desk?.kind === "postcard" && (
        <PostcardDialog
          visited={visited.size}
          spaces={plan.spaces.length}
          works={works}
          name={mural?.mine?.name}
          onClose={closeDesk}
        />
      )}
      {listing && (
        <VisitDialog
          label="Artistas do mapa"
          className="modal-artist"
          onClose={() => setListing(false)}
        >
          <small>MEMÓRIA</small>
          <h2>Mapa de artistas</h2>
          <p className="artist-map-invite">
            <b>{MAP_INVITE}</b> {MAP_HOW}{" "}
            <a href={MAP_SIGN_UP} target="_blank" rel="noopener noreferrer">
              Preencher o formulário ↗
              <span className="sr-only"> (abre em nova aba)</span>
            </a>
          </p>
          <ArtistNames
            places={artistsByCity(artists, stateMap?.cities)}
            city={city}
            onCity={setCity}
            onOpen={(artist) => {
              setListing(false);
              setCard(artist);
            }}
          />
        </VisitDialog>
      )}
      {card && (
        <ArtistCard
          artist={card}
          works={works}
          map={stateMap}
          onSelect={onSelect}
          onClose={() => setCard(null)}
        />
      )}
      {reading && exhibited && (
        <RoomTextsDialog
          title={exhibited.name}
          texts={ENTRE_FIOS_TEXTS}
          onClose={() => setReading(false)}
          onCatalogue={
            onCatalogue &&
            (() => {
              setReading(false);
              onCatalogue();
            })
          }
        />
      )}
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

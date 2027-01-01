import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { GalleryNavigation, GuideState, VisitorState } from "./types";
import type { Artist, Artwork, Book } from "../domain/entities";
import {
  connected,
  LIBRARY,
  MEMORY,
  RECEPTION,
  roomSpace,
  spaceById,
  type FloorPlan,
} from "../domain/floorPlan";
import type { Seat } from "../domain/libraryLayout";
import { isLit } from "../domain/evenLights";
import { roomAmbience } from "../domain/lighting";
import type { Signature } from "../domain/mural";
import ClosedDoor from "./ClosedDoor";
import DoorSigns from "./DoorSigns";
import EvenLights from "./EvenLights";
import Frames, { InSpace } from "./Frames";
import type { DeskView } from "./FrontWall";
import Guide from "./Guide";
import Library from "./Library";
import Memory from "./Memory";
import Seats from "./Seats";
import OtherPeople, { type Company } from "./OtherPeople";
import Player from "./Player";
import Reception from "./Reception";
import { DETAIL, useQuality } from "../shared/quality";
import RoomLights from "./RoomLights";
import RoomShell from "./RoomShell";
import RoomWorks from "./RoomWorks";
import SceneLighting from "./SceneLighting";
import { Lounge } from "./SharedSpaces";
import RoomSet from "./scenery/RoomSet";
import { isSetWork } from "../domain/setWorks";
import { useOpening } from "./useOpening";
import { fixedObstacles, standsInTheWay } from "./walkPath";
export interface SceneProps {
  onSelect: (a: Artwork) => void;
  onVideoFocus: (art: Artwork, focused: boolean) => void;
  // The visitor walked into another space of the plan.
  onSpace: (id: string) => void;
  // Asked on the reception's map to go somewhere.
  onGoTo: (space: string) => void;
  onAbout?: () => void;
  onReadTexts?: () => void;
  onCatalogue?: () => void;
  // The names on the reception's wall; null while there is no wall.
  signatures?: Signature[] | null;
  onOpenDesk?: (view: DeskView) => void;
  artists: Artist[];
  books: Book[];
  onOpenBook: (book: Book) => void;
  // Where the visitor is sitting, if they are.
  seat: Seat | null;
  onSit: (seat: Seat) => void;
  // Asked to walk while sitting.
  onStand: () => void;
  enabled: boolean;
  // Works already placed in the plan (see placeInPlan).
  works: Artwork[];
  plan: FloorPlan;
  visitor: React.RefObject<VisitorState>;
  jumpTo: GalleryNavigation;
  brightRooms?: boolean;
  guided?: boolean;
  // The guided walk reached the work.
  onArrive?: () => void;
  // The other people visiting now.
  company?: Company;
  shared?: boolean;
}
export default function Scene({
  onSelect,
  onVideoFocus,
  onSpace,
  onGoTo,
  onAbout,
  onReadTexts,
  onCatalogue,
  signatures = null,
  onOpenDesk,
  artists,
  books,
  onOpenBook,
  seat,
  onSit,
  onStand,
  enabled,
  works,
  jumpTo,
  plan,
  visitor,
  brightRooms = false,
  guided = false,
  onArrive,
  company,
  shared,
}: SceneProps) {
  const [current, setCurrent] = useState(jumpTo.space);
  const guide = useRef<GuideState>({
    x: 0,
    z: 0,
    walking: false,
    remaining: 0,
    behind: false,
  });
  // What the guided walk goes around.
  const obstacles = useMemo(
    () => [
      ...fixedObstacles(plan),
      ...works
        .filter((w) => {
          const space = roomSpace(plan, w.roomId);
          return !!space && standsInTheWay(w.placement, space);
        })
        .map(({ placement: { position } }) => ({
          x: position[0],
          z: position[2],
        })),
    ],
    [works, plan],
  );
  const here = spaceById(plan, current).room;
  // The models at the far end wait until the visitor is next to them.
  const [near, setNear] = useState({ library: false, memory: false });
  useEffect(() => {
    setNear((was) => ({
      library: was.library || connected(plan, current, LIBRARY),
      memory: was.memory || connected(plan, current, MEMORY),
    }));
  }, [plan, current]);
  const { shadows } = DETAIL[useQuality()];
  // The reception, or its bare walls after a while, comes before the rest.
  const [settled, setSettled] = useState(false);
  const settle = useCallback(() => setSettled(true), []);
  useEffect(() => {
    const id = setTimeout(settle, 6000);
    return () => clearTimeout(id);
  }, [settle]);
  const opened = useOpening(plan, current, visitor, settled);
  return (
    <Frames
      plan={plan}
      current={current}
      livelyShadows={guided}
      settled={settled}
    >
      <color attach="background" args={["#dfdad0"]} />
      <SceneLighting
        level={here ? roomAmbience(here).ambient : 1}
        minimum={brightRooms ? 0.8 : 0}
      />
      <Player
        plan={plan}
        visitor={visitor}
        enabled={enabled}
        // Without holding the step that goes through the door.
        onSpace={(space) =>
          startTransition(() => {
            setCurrent(space);
            onSpace(space);
          })
        }
        jumpTo={jumpTo}
        guided={guided}
        obstacles={obstacles}
        guide={guide}
        shared={shared}
        seat={seat}
        onStand={onStand}
        onArrive={() => onArrive?.()}
      />
      {company && <OtherPeople {...company} plan={plan} />}
      {enabled && (
        <Seats plan={plan} space={current} seat={seat} onSit={onSit} />
      )}
      {guided && (
        <Guide
          plan={plan}
          state={guide}
          jumpTo={jumpTo}
          obstacles={obstacles}
          enabled={enabled}
        />
      )}
      <EvenLights plan={plan} current={current} shadows={shadows} />
      <Reception
        plan={plan}
        settled={settled}
        onShown={settle}
        works={works}
        here={current === RECEPTION}
        visitor={visitor}
        onGoTo={onGoTo}
        onAbout={onAbout}
        signatures={signatures}
        onOpenDesk={enabled ? onOpenDesk : undefined}
      />
      <DoorSigns plan={plan} />
      {/* The room behind it is out of sight: it goes with who sees it. */}
      {plan.closedDoors.map((door) => (
        <InSpace key={`${door.x}:${door.z}`} ids={[door.between[1]]}>
          <ClosedDoor
            door={door}
            name={spaceById(plan, door.between[0]).name}
          />
        </InSpace>
      ))}
      {plan.spaces.map((space) => {
        const { room } = space;
        if (space.kind === "library")
          return (
            <InSpace key={space.id} ids={[space.id]}>
              <Library
                plan={plan}
                space={space}
                books={books}
                ready={near.library}
                active={enabled && current === LIBRARY}
                onOpenBook={onOpenBook}
              />
            </InSpace>
          );
        if (space.kind === "lounge")
          return (
            <InSpace key={space.id} ids={[space.id]}>
              <Lounge space={space} />
            </InSpace>
          );
        if (space.kind === "memory")
          return (
            <InSpace key={space.id} ids={[space.id]}>
              <Memory
                plan={plan}
                space={space}
                artists={artists}
                works={works}
                books={books}
                ready={near.memory}
                active={enabled && current === MEMORY}
                onSelect={onSelect}
                onVideoFocus={onVideoFocus}
                onOpenBook={onOpenBook}
              />
            </InSpace>
          );
        if (!room) return null;
        const own = works.filter((a) => a.roomId === room.id);
        return (
          <group key={space.id}>
            <InSpace ids={[space.id]}>
              <group position={[space.x, 0, space.z]}>
                <RoomShell room={room} bare={!opened.rooms.has(space.id)} />
                {opened.rooms.has(space.id) && (
                  <RoomSet
                    room={room}
                    works={own}
                    origin={space}
                    active={enabled && space.id === current}
                    onReadTexts={enabled ? onReadTexts : undefined}
                    onCatalogue={enabled ? onCatalogue : undefined}
                    onSelect={enabled ? onSelect : undefined}
                  />
                )}
              </group>
              {opened.works.has(space.id) && (
                <RoomWorks
                  room={room}
                  works={own.filter((w) => !isSetWork(w))}
                  enabled={enabled}
                  onSelect={onSelect}
                  onVideoFocus={onVideoFocus}
                />
              )}
            </InSpace>
            {/* Only the room visited and those next to it keep their lights on. */}
            <group position={[space.x, 0, space.z]}>
              <RoomLights
                room={room}
                lit={isLit(plan, space.id, current)}
                shadows={shadows}
              />
            </group>
          </group>
        );
      })}
    </Frames>
  );
}

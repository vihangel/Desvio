import { useEffect, useMemo, useRef, useState } from "react";
import type { GalleryNavigation, GuideState, VisitorState } from "./types";
import type { Artwork, Book } from "../domain/entities";
import {
  connected,
  LIBRARY,
  RECEPTION,
  roomSpace,
  spaceById,
  type FloorPlan,
} from "../domain/floorPlan";
import type { Seat } from "../domain/libraryLayout";
import { roomAmbience } from "../domain/lighting";
import DoorSigns from "./DoorSigns";
import Guide from "./Guide";
import Library from "./Library";
import Seats from "./Seats";
import OtherPeople, { type Company } from "./OtherPeople";
import Player from "./Player";
import Reception from "./Reception";
import RoomLights from "./RoomLights";
import RoomShell from "./RoomShell";
import RoomWorks from "./RoomWorks";
import SceneLighting from "./SceneLighting";
import { Lounge, Passage } from "./SharedSpaces";
import RoomSet from "./scenery/RoomSet";
import { standsInTheWay } from "./walkPath";
export interface SceneProps {
  onSelect: (a: Artwork) => void;
  onVideoFocus: (art: Artwork, focused: boolean) => void;
  // The visitor walked into another space of the plan.
  onSpace: (id: string) => void;
  // Asked on the reception's map to go somewhere.
  onGoTo: (space: string) => void;
  onAbout?: () => void;
  onReadTexts?: () => void;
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
  const guide = useRef<GuideState>({ x: 0, z: 0, walking: false });
  // What the guided walk goes around.
  const obstacles = useMemo(
    () =>
      works
        .filter((w) => {
          const space = roomSpace(plan, w.roomId);
          return !!space && standsInTheWay(w.placement, space);
        })
        .map(({ placement: { position } }) => ({
          x: position[0],
          z: position[2],
        })),
    [works, plan],
  );
  const here = spaceById(plan, current).room;
  // The library's model waits until the visitor is next to it.
  const [nearLibrary, setNearLibrary] = useState(false);
  useEffect(() => {
    if (connected(plan, current, LIBRARY)) setNearLibrary(true);
  }, [plan, current]);
  return (
    <>
      <color attach="background" args={["#dfdad0"]} />
      <SceneLighting
        level={here ? roomAmbience(here).ambient : 1}
        minimum={brightRooms ? 0.8 : 0}
      />
      <Player
        plan={plan}
        visitor={visitor}
        enabled={enabled}
        onSpace={(space) => {
          setCurrent(space);
          onSpace(space);
        }}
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
      <Reception
        plan={plan}
        works={works}
        here={current === RECEPTION}
        visitor={visitor}
        onGoTo={onGoTo}
        onAbout={onAbout}
      />
      <DoorSigns plan={plan} />
      {plan.spaces.map((space) => {
        const { room } = space;
        if (space.kind === "library")
          return (
            <Library
              key={space.id}
              plan={plan}
              space={space}
              books={books}
              ready={nearLibrary}
              active={enabled && current === LIBRARY}
              onOpenBook={onOpenBook}
            />
          );
        if (space.kind === "lounge")
          return <Lounge key={space.id} space={space} />;
        if (space.kind === "passage")
          return <Passage key={space.id} space={space} />;
        if (!room) return null;
        return (
          <group key={space.id}>
            <group position={[space.x, 0, space.z]}>
              <RoomShell room={room} />
              <RoomSet
                room={room}
                works={works.filter((a) => a.roomId === room.id)}
                origin={space}
                onReadTexts={enabled ? onReadTexts : undefined}
              />
              {/* Only the room in view and those next to it keep their lights
                  on; only the room in view casts shadows. */}
              <RoomLights
                room={room}
                lit={connected(plan, space.id, current)}
                shadows={space.id === current}
              />
            </group>
            <RoomWorks
              room={room}
              works={works.filter((a) => a.roomId === room.id)}
              enabled={enabled}
              onSelect={onSelect}
              onVideoFocus={onVideoFocus}
            />
          </group>
        );
      })}
    </>
  );
}

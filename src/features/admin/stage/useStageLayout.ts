import { useMemo, useState } from "react";
import type {
  ExhibitionRoom,
  Placement,
  RoomAmbience,
  RoomLight,
  Vector3,
} from "../../../domain/entities";
import {
  applyPreset,
  defaultAmbience,
  newLight,
  roomAmbience,
  roomLights,
  toCorridorSpace,
  toRoomSpace,
  type LightingPreset,
} from "../../../domain/lighting";
import { arrangeAsExhibited } from "../../../domain/arrangement";
import { scenographyFor } from "../../../domain/scenography";
import { roomSlots, slotSupports } from "../../../domain/slots";
import type { RoomLayout } from "../../../domain/roomLayout";
import {
  LIGHT_LIMITS,
  ROOM_BOUNDS,
  ROOM_SPACE,
  SCALE_LIMITS,
} from "../../../domain/constants";
import type { MediaType } from "../../../domain/entities";
export type StageSelection =
  { kind: "work"; id: string } | { kind: "light"; id: string } | null;
type StagePlacement = RoomLayout["placements"][number];
const HISTORY = 60;
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
// Keeps a work inside the room, in corridor coordinates.
export function clampWork(room: ExhibitionRoom, position: Vector3): Vector3 {
  const [x, y, z] = toRoomSpace(room, position);
  return toCorridorSpace(room, [
    clamp(x, -ROOM_BOUNDS.side, ROOM_BOUNDS.side),
    clamp(y, ROOM_BOUNDS.minHeight, ROOM_BOUNDS.maxHeight),
    clamp(z, -ROOM_BOUNDS.depth, ROOM_BOUNDS.depth),
  ]);
}
// Keeps a light inside the room, in room coordinates.
export const clampLight = ([x, y, z]: Vector3): Vector3 => [
  clamp(x, -ROOM_SPACE.side, ROOM_SPACE.side),
  clamp(y, 0, ROOM_SPACE.height),
  clamp(z, -ROOM_SPACE.depth, ROOM_SPACE.depth),
];
export const clampScale = (n: number) =>
  clamp(Math.round(n * 100) / 100, SCALE_LIMITS.min, SCALE_LIMITS.max);
const layoutOf = (
  room: ExhibitionRoom,
  placements: Placement[],
): RoomLayout => ({
  roomId: room.id,
  lights: structuredClone(roomLights(room)),
  ambience: { ...roomAmbience(room) },
  placements: placements.map(
    ({ id, slotId, position, rotation, scale, presentation }) => ({
      id,
      slotId,
      position,
      rotation,
      scale,
      presentation,
    }),
  ),
});
// The room being arranged, with undo and redo. A drag counts as one step:
// `begin` marks where it started and the moves that follow replace each other.
export function useStageLayout(
  room: ExhibitionRoom,
  placements: Placement[],
  mediaTypes: Record<string, MediaType>,
) {
  const initial = useMemo(() => layoutOf(room, placements), [room, placements]);
  const [layout, setLayout] = useState(initial);
  const [past, setPast] = useState<RoomLayout[]>([]);
  const [future, setFuture] = useState<RoomLayout[]>([]);
  const [selection, select] = useState<StageSelection>(null);
  const commit = (next: RoomLayout) => {
    setPast((p) => [...p.slice(-HISTORY), layout]);
    setFuture([]);
    setLayout(next);
  };
  // Live updates during a drag, after `begin`.
  const replace = (next: RoomLayout) => setLayout(next);
  const change = (next: RoomLayout, live = false) =>
    live ? replace(next) : commit(next);
  const updatePlacement = (
    id: string,
    patch: Partial<StagePlacement>,
    live = false,
  ) =>
    change(
      {
        ...layout,
        placements: layout.placements.map((p) =>
          p.id === id
            ? {
                ...p,
                ...patch,
                position: patch.position
                  ? clampWork(room, patch.position)
                  : p.position,
                scale: patch.scale
                  ? (patch.scale.map(clampScale) as Vector3)
                  : p.scale,
              }
            : p,
        ),
      },
      live,
    );
  const updateLight = (id: string, patch: Partial<RoomLight>, live = false) =>
    change(
      {
        ...layout,
        lights: layout.lights.map((l) =>
          l.id === id
            ? {
                ...l,
                ...patch,
                position: patch.position
                  ? clampLight(patch.position)
                  : l.position,
                target: patch.target ? clampLight(patch.target) : l.target,
              }
            : l,
        ),
      },
      live,
    );
  return {
    layout,
    selection,
    select,
    dirty: JSON.stringify(layout) !== JSON.stringify(initial),
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    begin: () => {
      setPast((p) => [...p.slice(-HISTORY), layout]);
      setFuture([]);
    },
    undo: () => {
      const previous = past.at(-1);
      if (!previous) return;
      setPast(past.slice(0, -1));
      setFuture([layout, ...future]);
      setLayout(previous);
    },
    redo: () => {
      const [next, ...rest] = future;
      if (!next) return;
      setPast([...past, layout]);
      setFuture(rest);
      setLayout(next);
    },
    reset: () => commit(initial),
    updatePlacement,
    updateLight,
    setAmbience: (patch: Partial<RoomAmbience>) =>
      commit({ ...layout, ambience: { ...layout.ambience, ...patch } }),
    addLight: (kind: RoomLight["kind"]) => {
      if (layout.lights.length >= LIGHT_LIMITS.perRoom) return;
      const light = newLight(kind);
      commit({ ...layout, lights: [...layout.lights, light] });
      select({ kind: "light", id: light.id });
    },
    removeLight: (id: string) => {
      commit({ ...layout, lights: layout.lights.filter((l) => l.id !== id) });
      select(null);
    },
    applyPreset: (preset: LightingPreset) => {
      const current = placements.map((p) => ({
        ...p,
        ...layout.placements.find((l) => l.id === p.id),
      }));
      commit({ ...layout, ...applyPreset(preset, room, current) });
      select(null);
    },
    // Everything as in the exhibition the room recreates.
    arrange: (titles: Record<string, string>) => {
      const mountings = arrangeAsExhibited(
        room,
        layout.placements.map((p) => ({
          id: p.id,
          slotId: p.slotId,
          title: titles[p.id] ?? "",
          type: mediaTypes[p.id],
        })),
      );
      commit({
        ...layout,
        lights: structuredClone(scenographyFor(room)?.lights ?? layout.lights),
        ambience: { ...defaultAmbience(room) },
        placements: layout.placements.map((p) => ({
          ...p,
          ...mountings.get(p.id),
        })),
      });
      select(null);
    },
    // Simple mode: snap a work to a suggested position. A work already there
    // trades places with it.
    moveToSlot: (id: string, slotId: string) => {
      const moving = layout.placements.find((p) => p.id === id);
      const slot = roomSlots(room).find((s) => s.id === slotId);
      if (!moving || !slot || !slotSupports(slot, mediaTypes[id])) return;
      const other = layout.placements.find(
        (p) => p.id !== id && p.slotId === slotId,
      );
      commit({
        ...layout,
        placements: layout.placements.map((p) =>
          p.id === id
            ? {
                ...p,
                slotId,
                position: slot.position,
                rotation: slot.rotation,
                scale: slot.scale ?? p.scale,
                presentation: slot.presentation ?? p.presentation,
              }
            : p.id === other?.id
              ? {
                  ...p,
                  slotId: moving.slotId,
                  position: moving.position,
                  rotation: moving.rotation,
                  presentation: moving.presentation,
                }
              : p,
        ),
      });
    },
  };
}
export type StageLayout = ReturnType<typeof useStageLayout>;

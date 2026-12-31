import { startTransition, useEffect, useState, type RefObject } from "react";
import type { FloorPlan } from "../domain/floorPlan";
import { distanceToSpace } from "../domain/sightlines";
import { useQuality } from "../shared/quality";
import { whenIdle } from "./turns";
import type { VisitorState } from "./types";
// Weak devices only ask for the works of a room this close to its door.
const NEAR = 7;
const none: ReadonlySet<string> = new Set();
// The museum opens in parts: the space where the visitor is; then, one at a
// time and while nothing else happens, the other rooms; then their works.
export function useOpening(
  plan: FloorPlan,
  current: string,
  visitor: RefObject<VisitorState>,
  settled: boolean,
) {
  const [opened, setOpened] = useState({ rooms: none, works: none });
  const light = useQuality() === "light";
  useEffect(() => {
    const open = (part: "rooms" | "works", id: string) =>
      startTransition(() =>
        setOpened((was) =>
          was[part].has(id)
            ? was
            : { ...was, [part]: new Set(was[part]).add(id) },
        ),
      );
    open("rooms", current);
    open("works", current);
    if (!settled) return;
    const ids = plan.spaces.filter((s) => s.room).map((s) => s.id);
    const away = (id: string) => distanceToSpace(plan, id, visitor.current);
    // Taken from where the visitor is by then, the closest first.
    const nearest = (part: "rooms" | "works") =>
      ids
        .filter((id) => !opened[part].has(id))
        .sort((a, b) => away(a) - away(b))
        .at(0);
    const room = nearest("rooms");
    if (room) return whenIdle(() => open("rooms", room));
    const works = nearest("works");
    if (!works) return;
    if (!light) return whenIdle(() => open("works", works));
    const look = setInterval(() => {
      const next = nearest("works");
      if (next && away(next) < NEAR) open("works", next);
    }, 400);
    return () => clearInterval(look);
  }, [plan, current, visitor, settled, light, opened]);
  return opened;
}

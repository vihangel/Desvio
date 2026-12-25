import { useEffect, useMemo, useRef, type ReactNode } from "react";
import {
  planBounds,
  planWalls,
  LIBRARY,
  RECEPTION,
  spaceById,
  spaceColor,
  type FloorPlan,
  type FloorPoint,
} from "../../domain/floorPlan";
import type { VisitorState } from "../../gallery/types";
const MARGIN = 1.5;
const corners = (points: FloorPoint[]) =>
  points.map(({ x, z }) => `${x},${z}`).join(" ");
// The museum's floor plan at hand in any room: the same plan as on the
// reception's wall, plus a list that works without seeing the drawing.
export default function MapPanel({
  plan,
  here,
  visitor,
  open,
  onToggle,
  onGoTo,
  children,
}: {
  plan: FloorPlan;
  here: string;
  visitor: React.RefObject<VisitorState>;
  open: boolean;
  onToggle: () => void;
  onGoTo: (space: string) => void;
  // Icon and label of the button.
  children: ReactNode;
}) {
  const pin = useRef<SVGGElement>(null);
  const { minX, maxX, minZ, maxZ } = useMemo(() => planBounds(plan), [plan]);
  const walls = useMemo(
    () =>
      planWalls(plan)
        .map(([a, b]) => `M${a.x} ${a.z}L${b.x} ${b.z}`)
        .join(""),
    [plan],
  );
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const follow = () => {
      const { x, z, yaw } = visitor.current;
      pin.current?.setAttribute(
        "transform",
        `translate(${x} ${z}) rotate(${(-yaw * 180) / Math.PI})`,
      );
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [open, visitor]);
  const places = [
    spaceById(plan, RECEPTION),
    ...plan.spaces
      .filter((s) => s.room)
      .sort((a, b) => a.room!.order - b.room!.order),
    spaceById(plan, LIBRARY),
  ];
  return (
    <div className="museum-map">
      <button
        aria-expanded={open}
        aria-controls="museum-map-panel"
        onClick={onToggle}
      >
        {children}
      </button>
      {open && (
        <section
          id="museum-map-panel"
          className="museum-map-panel"
          aria-label="Mapa do museu"
        >
          {/* The list beside it says the same, for those who do not see it. */}
          <svg
            aria-hidden="true"
            viewBox={`${minX - MARGIN} ${minZ - MARGIN} ${maxX - minX + MARGIN * 2} ${maxZ - minZ + MARGIN * 2}`}
          >
            {plan.spaces.map((space) => (
              <polygon
                key={space.id}
                points={corners(space.outline)}
                fill={spaceColor(space)}
                onClick={() => onGoTo(space.id)}
              />
            ))}
            <path className="map-walls" d={walls} />
            {plan.spaces.map(
              ({ id, room, x, z }) =>
                room && (
                  <text key={id} x={x} y={z}>
                    {room.order + 1}
                  </text>
                ),
            )}
            <g ref={pin} className="map-pin">
              <path d="M0 -4.6L2.6 -1.2H-2.6Z" />
              <circle r="1.7" />
            </g>
          </svg>
          <div>
            <p>
              Você está aqui: <b>{spaceById(plan, here).name}</b>
            </p>
            <ul>
              {places.map(({ id, name, room }) => (
                <li key={id}>
                  <button
                    aria-current={id === here ? "location" : undefined}
                    onClick={() => onGoTo(id)}
                  >
                    <b>{room ? `${room.order + 1} · ${name}` : name}</b>
                    {room?.subtitle && <small>{room.subtitle}</small>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}

import { useState } from "react";
import { Billboard, Text, useCursor } from "@react-three/drei";
import { seatsIn, type FloorPlan } from "../domain/floorPlan";
import type { Seat } from "../domain/libraryLayout";
const INK = "#1c1a18";
function SeatTarget({ seat, onSit }: { seat: Seat; onSit: (s: Seat) => void }) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  return (
    <group
      position={[seat.x, 0, seat.z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        // Fingers do not hover: the label would stay after the touch.
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        // Dragging to look around is not a click.
        if (e.delta > 4) return;
        e.stopPropagation();
        onSit(seat);
      }}
    >
      <mesh position={[0, 0.45, 0]} visible={false}>
        <boxGeometry args={[0.6, 0.9, 0.6]} />
      </mesh>
      {hovered && (
        <Billboard position={[0, 1.12, 0]}>
          <Text
            fontSize={0.11}
            color={INK}
            outlineWidth={0.03}
            outlineColor="#fffaf3"
          >
            Sentar
          </Text>
        </Billboard>
      )}
    </group>
  );
}
// What to click to sit, over the chairs and benches of the models.
export default function Seats({
  plan,
  space,
  seat: mine,
  onSit,
}: {
  plan: FloorPlan;
  space: string;
  // Where the visitor is sitting.
  seat: Seat | null;
  onSit: (seat: Seat) => void;
}) {
  return seatsIn(plan, space)
    .filter((seat) => seat.id !== mine?.id)
    .map((seat) => <SeatTarget key={seat.id} seat={seat} onSit={onSit} />);
}

import { useState } from "react";
import { Text, useCursor } from "@react-three/drei";
import { OPEN_CALLS } from "../shared/openCalls";
const SIZE = { width: 1.5, height: 2.05 };
const INK = "#1c1a18";
const RED = "#b3260f";
const LEFT = -SIZE.width / 2 + 0.13;
const ROOM = SIZE.width - 0.26;
// The open calls, on a stand in the reception that opens the full list.
export default function CallsPoster({ onOpen }: { onOpen?: () => void }) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && !!onOpen);
  return (
    <group
      position={[0, 1.27, 0]}
      scale={hovered && onOpen ? 0.77 : 0.75}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        // Dragging to look around is not a click.
        if (!onOpen || e.delta > 4) return;
        e.stopPropagation();
        onOpen();
      }}
    >
      {[-0.6, 0.6].map((x) => (
        <group key={x} position={[x, 0, -0.03]}>
          <mesh position={[0, -0.33, 0]}>
            <boxGeometry args={[0.06, 2.72, 0.05]} />
            <meshBasicMaterial color="#3a332d" toneMapped={false} />
          </mesh>
          <mesh position={[0, -1.665, 0]}>
            <boxGeometry args={[0.09, 0.05, 0.5]} />
            <meshBasicMaterial color="#2c2622" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0, 0.01]}>
        <boxGeometry args={[SIZE.width, SIZE.height, 0.02]} />
        <meshBasicMaterial color="#fffaf3" toneMapped={false} />
      </mesh>
      <mesh position={[0, SIZE.height / 2 - 0.035, 0.022]}>
        <planeGeometry args={[SIZE.width, 0.07]} />
        <meshBasicMaterial color="#e5391d" toneMapped={false} />
      </mesh>
      <group position={[LEFT, 0, 0.024]}>
        <Text
          position={[0, 0.88, 0]}
          anchorX="left"
          anchorY="top"
          fontSize={0.17}
          lineHeight={1.05}
          color={INK}
        >
          {"CHAMADAS\nABERTAS"}
        </Text>
        {OPEN_CALLS.map(({ title, notice }, i) => (
          <group key={title} position={[0, 0.38 - i * 0.56, 0]}>
            <Text
              anchorX="left"
              anchorY="top"
              fontSize={0.094}
              lineHeight={1.2}
              maxWidth={ROOM}
              color={RED}
            >
              {title}
            </Text>
            <Text
              position={[0, -0.26, 0]}
              anchorX="left"
              anchorY="top"
              fontSize={0.058}
              lineHeight={1.35}
              maxWidth={ROOM}
              color={INK}
            >
              {notice}
            </Text>
          </group>
        ))}
        <Text
          position={[0, -0.86, 0]}
          anchorX="left"
          fontSize={0.066}
          color={INK}
        >
          Toque para participar
        </Text>
      </group>
    </group>
  );
}

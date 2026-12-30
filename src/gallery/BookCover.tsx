import { useState } from "react";
import { Text, useCursor } from "@react-three/drei";
import type { Book } from "../domain/entities";
import Surface from "./Surface";
const COVER = { width: 0.44, height: 0.6, thickness: 0.045 };
const COVERS = [
  ["#7a1f2b", "#fff4e4"],
  ["#1f4b57", "#fff4e4"],
  ["#e8b04a", "#2b2118"],
  ["#4d3470", "#fff4e4"],
  ["#2f6a47", "#fff4e4"],
  ["#d9693a", "#2b1408"],
  ["#f1e3cb", "#3a2a1c"],
  ["#294a80", "#fff4e4"],
  ["#b6467f", "#fff4e4"],
];
// The same book has the same colour wherever it is.
const coverOf = ({ id }: Book) =>
  COVERS[
    [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7) %
      COVERS.length
  ];
const short = (text: string, length: number) =>
  text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
// A book with its cover to the room, so that it can be read and touched. It
// opens its link.
export default function BookCover({
  book,
  position,
  scale = 1,
  onOpen,
}: {
  book: Book;
  // Of the middle of its lower edge.
  position: [number, number, number];
  scale?: number;
  onOpen?: (book: Book) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const active = hovered && !!onOpen;
  useCursor(active);
  const [x, y, z] = position;
  const [cover, ink] = coverOf(book);
  return (
    <group
      position={[x, y + (COVER.height / 2) * scale, z + (active ? 0.07 : 0)]}
      scale={scale}
      // Leaning back on the shelf.
      rotation={[-0.09, 0, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        // Dragging to look around is not a click.
        if (!onOpen || e.delta > 4) return;
        e.stopPropagation();
        onOpen(book);
      }}
    >
      <mesh>
        <boxGeometry args={[COVER.width, COVER.height, COVER.thickness]} />
        <Surface color={cover} roughness={0.7} />
      </mesh>
      <mesh position={[-COVER.width / 2 + 0.028, 0, COVER.thickness / 2]}>
        <planeGeometry args={[0.012, COVER.height]} />
        <meshBasicMaterial color={ink} transparent opacity={0.35} />
      </mesh>
      <Text
        position={[-0.17, 0.26, COVER.thickness / 2 + 0.002]}
        anchorX="left"
        anchorY="top"
        fontSize={0.038}
        lineHeight={1.18}
        maxWidth={0.36}
        color={ink}
      >
        {short(book.title, 90)}
      </Text>
      {book.author && (
        <Text
          position={[-0.17, -0.26, COVER.thickness / 2 + 0.002]}
          anchorX="left"
          anchorY="bottom"
          fontSize={0.024}
          lineHeight={1.2}
          maxWidth={0.36}
          color={ink}
        >
          {short(book.author, 48)}
        </Text>
      )}
    </group>
  );
}

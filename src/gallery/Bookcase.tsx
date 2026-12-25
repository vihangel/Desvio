import { useState } from "react";
import { Text, useCursor } from "@react-three/drei";
import type { Book } from "../domain/entities";
import { BOOKCASE } from "../domain/floorPlan";
const ROWS = 3;
const PITCH = 0.54;
const ROW_HEIGHT = 0.74;
const LOWEST = 0.56;
const COVER = { width: 0.44, height: 0.6, thickness: 0.045 };
const WOOD = "#a9794f";
const DARK_WOOD = "#8a5f3c";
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
const short = (text: string, length: number) =>
  text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
function BookCover({
  book,
  colors: [cover, ink],
  position,
  onOpen,
}: {
  book: Book;
  colors: string[];
  position: [number, number, number];
  onOpen?: (book: Book) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const active = hovered && !!onOpen;
  useCursor(active);
  const [x, y, z] = position;
  return (
    <group
      position={[x, y + COVER.height / 2, z + (active ? 0.07 : 0)]}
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
        <meshStandardMaterial color={cover} roughness={0.7} />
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
// The library's bookcase, facing the benches. Books show their covers, so
// that they can be read and touched, and each one opens its link.
export default function Bookcase({
  books,
  onOpen,
}: {
  books: Book[];
  onOpen?: (book: Book) => void;
}) {
  const perRow = Math.max(5, Math.ceil(books.length / ROWS));
  const width = perRow * PITCH + 0.24;
  const height = LOWEST + ROWS * ROW_HEIGHT;
  const { depth } = BOOKCASE;
  return (
    <group>
      <mesh position={[0, height / 2, -depth / 2 + 0.02]} receiveShadow>
        <boxGeometry args={[width, height, 0.04]} />
        <meshStandardMaterial color={DARK_WOOD} roughness={0.85} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * width) / 2, height / 2, 0]}>
          <boxGeometry args={[0.06, height + 0.06, depth]} />
          <meshStandardMaterial color={WOOD} roughness={0.8} />
        </mesh>
      ))}
      {Array.from({ length: ROWS + 1 }, (_, i) => (
        <mesh key={i} position={[0, LOWEST + i * ROW_HEIGHT, 0]}>
          <boxGeometry args={[width, 0.05, depth]} />
          <meshStandardMaterial color={WOOD} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, LOWEST / 2, 0.01]}>
        <boxGeometry args={[width, LOWEST, depth - 0.04]} />
        <meshStandardMaterial color={WOOD} roughness={0.8} />
      </mesh>
      {books.map((book, i) => {
        const row = Math.floor(i / perRow);
        // The last row is centred when it is not full.
        const inRow = Math.min(perRow, books.length - row * perRow);
        return (
          <BookCover
            key={book.id}
            book={book}
            colors={COVERS[(i + row * 2) % COVERS.length]}
            position={[
              ((i % perRow) - (inRow - 1) / 2) * PITCH,
              LOWEST + (ROWS - 1 - row) * ROW_HEIGHT + 0.025,
              0,
            ]}
            onOpen={onOpen}
          />
        );
      })}
      <Text
        position={[0, height + 0.42, -depth / 2 + 0.02]}
        fontSize={0.24}
        letterSpacing={0.12}
        color="#b3260f"
      >
        BIBLIOTECA
      </Text>
      <Text
        position={[0, height + 0.18, -depth / 2 + 0.02]}
        fontSize={0.1}
        color="#3a352f"
      >
        {books.length
          ? "Escolha um livro para abrir o texto"
          : "Novos livros em breve"}
      </Text>
    </group>
  );
}

import { useMemo, useState } from "react";
import { Billboard, Text, useCursor } from "@react-three/drei";
import type { Book } from "../domain/entities";
import { LIBRARY, type FloorPlan, type Space } from "../domain/floorPlan";
import { shelveBooks, themeLabel, type Bay } from "../domain/library";
import {
  BOOKCASES,
  DISPLAY_CASE,
  LEDGES,
  LIBRARY_HEIGHT,
  SHELF,
  type Seat,
} from "../domain/libraryLayout";
import BakedSpace, { Daylight, useBakedModel } from "./BakedSpace";
import BookCover from "./BookCover";
// Made by tools/library/build.py, with the light already in its textures.
const MODEL = "/models/biblioteca.glb";
const INK = "#1c1a18";
const PER_LEDGE = 5;
// Closed books that dress a row until there are real ones for it.
const FILLING = /^fill-(\d)-(\d)$/;
function LibraryModel({ bays }: { bays: Bay[] }) {
  const scene = useBakedModel(MODEL);
  const parts = useMemo(
    () =>
      scene.children.map((part) => ({ name: part.name, part: part.clone() })),
    [scene],
  );
  return parts.map(({ name, part }) => {
    const [, bay, row] = FILLING.exec(name) ?? [];
    return bay && bays[+bay].rows[+row].length ? null : (
      <primitive key={name} object={part} />
    );
  });
}
// The names and the books of one bookcase, over the model's shelves.
function Shelves({
  bays,
  onOpen,
}: {
  bays: Bay[];
  onOpen?: (book: Book) => void;
}) {
  const { bay, first, pitch, rows, depth } = SHELF;
  return bays.map(({ theme, rows: books }, i) => (
    <group key={i} position={[(i - (bays.length - 1) / 2) * bay, 0, 0]}>
      {theme && (
        <Text
          position={[0, first + rows * pitch + 0.08, depth / 2 + 0.004]}
          fontSize={0.09}
          letterSpacing={0.05}
          maxWidth={bay}
          color={INK}
        >
          {themeLabel(theme).toUpperCase()}
        </Text>
      )}
      {books.map((row, r) =>
        row.map((book, n) => (
          <BookCover
            key={book.id}
            book={book}
            position={[
              (n - (row.length - 1) / 2) * 0.5,
              first + r * pitch + 0.005,
              depth / 2 - 0.09,
            ]}
            onOpen={onOpen}
          />
        )),
      )}
    </group>
  ));
}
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
const glass = (
  <meshBasicMaterial
    color="#ffffff"
    transparent
    opacity={0.13}
    depthWrite={false}
    toneMapped={false}
  />
);
// The library, at the far end of the museum: books by theme, a table, and
// places to sit by the window.
export default function Library({
  plan,
  space,
  books,
  ready,
  active,
  seat: mine,
  onOpenBook,
  onSit,
}: {
  plan: FloorPlan;
  space: Space;
  books: Book[];
  // Close enough to be worth loading.
  ready: boolean;
  // The visitor is here, and nothing is open over the scene.
  active: boolean;
  // Where the visitor is sitting.
  seat: Seat | null;
  onOpenBook: (book: Book) => void;
  onSit: (seat: Seat) => void;
}) {
  const bays = useMemo(() => shelveBooks(books), [books]);
  const onOpen = active ? onOpenBook : undefined;
  // The latest ones on the list, also shown on the wall.
  const featured = books.slice(-PER_LEDGE * LEDGES.rows.length).reverse();
  return (
    <>
      <group position={[space.x, 0, space.z]}>
        <Daylight
          position={[-14.2, 3.4, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[30, 9, 1]}
        />
        <mesh
          position={[8.25, LIBRARY_HEIGHT + 0.78, -0.9]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[2.2, 8.7]} />
          <meshBasicMaterial color="#fffefa" toneMapped={false} />
        </mesh>
        {BOOKCASES.map(({ x, z, rotation }, i) => (
          <group key={i} position={[x, 0, z]} rotation={[0, rotation, 0]}>
            <Shelves
              bays={bays.slice(i * SHELF.bays, (i + 1) * SHELF.bays)}
              onOpen={onOpen}
            />
          </group>
        ))}
        <group
          position={[LEDGES.x, 0, LEDGES.z]}
          rotation={[0, -Math.PI / 2, 0]}
        >
          {LEDGES.rows.map((y, row) =>
            featured
              .slice(row * PER_LEDGE, (row + 1) * PER_LEDGE)
              .map((book, n, { length }) => (
                <BookCover
                  key={book.id}
                  book={book}
                  position={[(n - (length - 1) / 2) * 0.72, y + 0.003, 0]}
                  scale={0.85}
                  onOpen={onOpen}
                />
              )),
          )}
        </group>
        <mesh position={[DISPLAY_CASE.x, 0.94, DISPLAY_CASE.z]}>
          <boxGeometry args={[DISPLAY_CASE.width, 0.28, DISPLAY_CASE.depth]} />
          {glass}
        </mesh>
        <mesh position={[5.1, 4.75, -5.93]}>
          <planeGeometry args={[3.4, 0.9]} />
          {glass}
        </mesh>
        <Text
          position={[7.42, 1.85, -5.912]}
          anchorX="left"
          fontSize={0.125}
          lineHeight={1.45}
          maxWidth={1.4}
          color={INK}
        >
          Pesquisa, publicações e memória dissidente em Mato Grosso
        </Text>
      </group>
      <BakedSpace
        plan={plan}
        id={LIBRARY}
        height={LIBRARY_HEIGHT}
        ready={ready}
      >
        <group position={[space.x, 0, space.z]}>
          <LibraryModel bays={bays} />
        </group>
      </BakedSpace>
      {active &&
        plan.seats
          .filter((seat) => seat.id !== mine?.id)
          .map((seat) => (
            <SeatTarget key={seat.id} seat={seat} onSit={onSit} />
          ))}
    </>
  );
}

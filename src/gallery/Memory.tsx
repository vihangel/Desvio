import { Suspense, useContext, useMemo, useState, type ReactNode } from "react";
import { Line, Text, useCursor } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import MAP from "../assets/mato-grosso.json?url";
import FULL_MODEL from "../assets/memoria.glb?url";
import LIGHT_MODEL from "../assets/memoria.leve.glb?url";
import {
  artistsByCity,
  labelHeights,
  nameOnRight,
  onDrawing,
  openPlace,
} from "../domain/artistMap";
import type { StateMap } from "../domain/cities";
import type { Artist, Artwork, Book } from "../domain/entities";
import { MEMORY, type FloorPlan, type Space } from "../domain/floorPlan";
import { themeOf } from "../domain/library";
import { TRANS_FORMA_ACAO } from "../domain/workIds";
import {
  BOARDS,
  FRAMES,
  MEMORY_BACK,
  MEMORY_HEIGHT,
  PHRASE_FACE,
  RACK,
  SCREEN,
  SHOWCASE,
} from "../domain/memoryLayout";
import {
  ABOUT_COLLECTION,
  ABOUT_INTRO,
  ABOUT_QUOTE,
  RESIDENCY,
} from "../shared/aboutMuseum";
import { MAP_INVITE } from "../shared/artistMapTexts";
import BakedSpace, {
  ModelBoundary,
  forDevice,
  useBakedModel,
} from "./BakedSpace";
import { ArtistOpener } from "./artistOpener";
import BookCover from "./BookCover";
import NearVideo from "./NearVideo";
import { usePicture } from "./usePicture";
const MODEL = forDevice(FULL_MODEL, LIGHT_MODEL);
const INK = "#1c1a18";
const SOFT = "#4c453e";
const RED = "#b3260f";
type Point = [number, number, number];
function MemoryModel() {
  const scene = useBakedModel(MODEL);
  return scene.children.map((part) => (
    <primitive key={part.name} object={part.clone()} />
  ));
}
// Something to touch, unless `onOpen` is missing.
function Touchable({
  onOpen,
  position,
  children,
}: {
  onOpen?: () => void;
  position: Point;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && !!onOpen);
  return (
    <group
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        // Dragging to look around is not a click.
        if (!onOpen || e.delta > 4) return;
        e.stopPropagation();
        onOpen();
      }}
    >
      {children}
    </group>
  );
}
// The whole image, as large as fits.
function Picture({
  image,
  width,
  height,
}: {
  image: string;
  width: number;
  height: number;
}) {
  const texture = usePicture(image);
  const size = texture.image;
  const scale = Math.min(width / size.width, height / size.height);
  return (
    <mesh>
      <planeGeometry args={[size.width * scale, size.height * scale]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}
// One that does not load leaves its place empty.
const SafePicture = (props: Parameters<typeof Picture>[0]) => (
  <ModelBoundary fallback={null}>
    <Suspense fallback={null}>
      <Picture {...props} />
    </Suspense>
  </ModelBoundary>
);
const Words = ({
  size,
  color = INK,
  ...props
}: {
  size: number;
  color?: string;
  position: Point;
  maxWidth?: number;
  lineHeight?: number;
  letterSpacing?: number;
  children: string;
}) => (
  <Text anchorX="left" anchorY="top" fontSize={size} color={color} {...props} />
);
// Where the drawing of the state goes on the wall, and the names beside it.
const STATE = { left: -1.05, bottom: 0.52, width: 1.9 };
const NAMES = { left: 1.3, top: 2.24, width: 1.7, row: 0.165, rows: 7 };
const LABEL_GAP = 45; // between cities, in the units of the drawing
const OUTSIDE: [number, number] = [230, 60]; // for who is in no city of it
// A line of the wall that can be touched, all of its width.
function NameLine({
  y,
  x = NAMES.left,
  width = NAMES.width,
  color = INK,
  onOpen,
  children,
}: {
  y: number;
  x?: number;
  width?: number;
  color?: string;
  onOpen?: () => void;
  children: string;
}) {
  return (
    <Touchable position={[x, y, 0.006]} onOpen={onOpen}>
      <mesh position={[width / 2, 0, -0.001]}>
        <planeGeometry args={[width, NAMES.row]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Text
        anchorX="left"
        anchorY="middle"
        fontSize={0.082}
        maxWidth={width}
        whiteSpace="nowrap"
        clipRect={[0, -NAMES.row, width, NAMES.row]}
        color={color}
      >
        {children}
      </Text>
    </Touchable>
  );
}
// Mato Grosso with the cities of the artists. Touching one lists beside the
// map who is there, from A to Z, and touching a name opens the card.
function StateOfArt({
  artists,
  onOpen,
}: {
  artists: Artist[];
  onOpen?: (artist: Artist) => void;
}) {
  const file = useLoader(THREE.FileLoader, MAP) as string;
  const map = useMemo(() => JSON.parse(file) as StateMap, [file]);
  const drawing = useMemo(() => {
    const scale = STATE.width / map.width;
    const at = (x: number, y: number, z = 0.004): Point => [
      STATE.left + x * scale,
      STATE.bottom + y * scale,
      z,
    ];
    const segments = (lines: number[][]) =>
      lines.flatMap((line) =>
        line.flatMap((x, i) =>
          i % 2 || i + 3 >= line.length
            ? []
            : [at(x, line[i + 1]), at(line[i + 2], line[i + 3])],
        ),
      );
    return {
      at,
      outline: segments(map.outline),
      borders: segments(map.borders),
    };
  }, [map]);
  const [city, setCity] = useState<string>();
  const [over, setOver] = useState<string>();
  const [page, setPage] = useState(0);
  const places = useMemo(
    () => artistsByCity(artists, map.cities),
    [artists, map],
  );
  const pins = onDrawing(places);
  const heights = labelHeights(pins, LABEL_GAP);
  const dots = [
    ...pins.map(({ city, at }, i) => ({
      city,
      at: drawing.at(...at, 0.008),
      label: ((heights[i] - at[1]) * STATE.width) / map.width,
      side: nameOnRight(pins, at) ? 1 : -1,
    })),
    ...places
      .filter((p) => !p.at)
      .map(({ city }) => ({
        city,
        at: drawing.at(...OUTSIDE, 0.008),
        label: 0,
        side: -1,
      })),
  ];
  const place = openPlace(places, city);
  const pages = Math.ceil((place?.artists.length ?? 0) / NAMES.rows);
  const line = (n: number) => NAMES.top - 0.26 - n * NAMES.row;
  return (
    <>
      <Line
        segments
        points={drawing.borders}
        color="#8d857a"
        lineWidth={0.5}
        transparent
        opacity={0.7}
      />
      <Line segments points={drawing.outline} color={INK} lineWidth={1.6} />
      {dots.map(({ city, at, label, side }) => {
        const marked = city === over || city === place?.city;
        return (
          <group
            key={city}
            onPointerOver={() => setOver(city)}
            onPointerOut={() => setOver(undefined)}
          >
            <Touchable
              position={at}
              onOpen={
                onOpen &&
                (() => {
                  setCity(city);
                  setPage(0);
                })
              }
            >
              {/* Larger than the dot and the name, for fingers. */}
              <mesh position={[0.24 * side, label, -0.001]}>
                <planeGeometry args={[0.62, 0.085]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
              <mesh scale={marked ? 1.5 : 1}>
                <circleGeometry args={[0.026, 24]} />
                <meshBasicMaterial color={RED} toneMapped={false} />
              </mesh>
              <Text
                position={[0.05 * side, label, 0]}
                anchorX={side > 0 ? "left" : "right"}
                fontSize={0.06}
                color={marked ? RED : INK}
                outlineWidth={0.012}
                outlineColor="#f7f1e8"
              >
                {city}
              </Text>
            </Touchable>
          </group>
        );
      })}
      <Words
        position={[NAMES.left, NAMES.top, 0.006]}
        size={place ? 0.105 : 0.088}
        color={RED}
        maxWidth={NAMES.width}
        lineHeight={1.3}
      >
        {place?.city ??
          (places.length
            ? "Toque numa cidade para ver quem faz arte nela."
            : "O mapa está começando.")}
      </Words>
      {place?.artists
        .slice(page * NAMES.rows, (page + 1) * NAMES.rows)
        .map((artist, i) => (
          <NameLine
            key={artist.id}
            y={line(i)}
            onOpen={onOpen && (() => onOpen(artist))}
          >
            {artist.name}
          </NameLine>
        ))}
      {pages > 1 && (
        <>
          <NameLine
            y={line(NAMES.rows)}
            width={0.8}
            color={RED}
            onOpen={onOpen && (() => setPage((page + pages - 1) % pages))}
          >
            ‹ Anteriores
          </NameLine>
          <NameLine
            y={line(NAMES.rows)}
            x={NAMES.left + 0.85}
            width={0.85}
            color={RED}
            onOpen={onOpen && (() => setPage((page + 1) % pages))}
          >
            {`Próximos › ${page + 1}/${pages}`}
          </NameLine>
        </>
      )}
    </>
  );
}
// The wall that stands in the middle, with the museum's phrase.
function PhraseWall(props: Parameters<typeof StateOfArt>[0]) {
  return (
    <group position={[0, 0, PHRASE_FACE + 0.004]}>
      <Text
        position={[0, 3.7, 0]}
        anchorY="top"
        fontSize={0.225}
        lineHeight={1.28}
        maxWidth={4.35}
        textAlign="center"
        color={INK}
      >
        {ABOUT_QUOTE}
      </Text>
      <Words
        position={[-2.95, 2.24, 0]}
        size={0.115}
        lineHeight={1.22}
        maxWidth={1.75}
      >
        DESVIO: MEMÓRIA & PRODUÇÃO ARTÍSTICA DISSIDENTE EM MATO GROSSO
      </Words>
      <Words
        position={[-2.95, 1.56, 0]}
        size={0.066}
        lineHeight={1.5}
        maxWidth={1.65}
        color={SOFT}
      >
        {`${ABOUT_INTRO}\n\n${ABOUT_COLLECTION}`}
      </Words>
      <ModelBoundary fallback={null}>
        <Suspense fallback={null}>
          <StateOfArt {...props} />
        </Suspense>
      </ModelBoundary>
      <Words position={[-0.98, 0.5, 0]} size={0.042} color={SOFT}>
        {`Mapa de artistas. Toque numa cidade e depois num nome.\n${MAP_INVITE} Veja como em Chamadas, na recepção.\nDesenho: IBGE.`}
      </Words>
    </group>
  );
}
const PER_SHELF = 3;
// Lying in the glass case, between the papers of the model.
const LYING = [-1.4, -0.52, 0.29, 1.11];
// The memory space, which closes the way through the museum: the phrase and
// the map of the state in the middle, and around them what the museum keeps.
export default function Memory({
  plan,
  space,
  artists,
  works,
  books,
  ready,
  active,
  onSelect: select,
  onVideoFocus,
  onOpenBook,
}: {
  plan: FloorPlan;
  space: Space;
  artists: Artist[];
  works: Artwork[];
  books: Book[];
  // Close enough to be worth loading.
  ready: boolean;
  // The visitor is here, and nothing is open over the scene.
  active: boolean;
  onSelect: (work: Artwork) => void;
  onVideoFocus: (work: Artwork, focused: boolean) => void;
  onOpenBook: (book: Book) => void;
}) {
  const onSelect = active ? select : undefined;
  const onOpen = active ? onOpenBook : undefined;
  const opener = useContext(ArtistOpener);
  const openArtist = active ? opener : undefined;
  // Theory has the library; here, first what is about archives and art.
  const shown = useMemo(
    () =>
      [...books].sort(
        (a, b) =>
          Number(themeOf(a) === "theory") - Number(themeOf(b) === "theory"),
      ),
    [books],
  );
  const lying = shown.slice(0, LYING.length);
  const standing = shown.slice(LYING.length);
  // Works with their technical details first, then posters of the others.
  const pictured = works
    .filter((w) => w.image)
    .sort(
      (a, b) => Number(!!b.technicalDetails) - Number(!!a.technicalDetails),
    );
  const film = works.find((w) => w.id === TRANS_FORMA_ACAO && w.videoUrl);
  return (
    <>
      <group position={[space.x, 0, space.z]}>
        <mesh
          position={[1.9, MEMORY_HEIGHT + 0.76, 1.2]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[8.8, 3.6]} />
          <meshBasicMaterial color="#fffefa" toneMapped={false} />
        </mesh>
        {ready && (
          <>
            <PhraseWall artists={artists} onOpen={openArtist} />
            <mesh position={[SHOWCASE.x, SHOWCASE.top + 0.14, SHOWCASE.z]}>
              <boxGeometry args={[SHOWCASE.width, 0.28, SHOWCASE.depth]} />
              <meshBasicMaterial
                color="#ffffff"
                transparent
                opacity={0.13}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            {lying.map((book, i) => (
              <group
                key={book.id}
                position={[
                  SHOWCASE.x + LYING[i],
                  SHOWCASE.top + 0.045,
                  SHOWCASE.z + 0.24,
                ]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <BookCover
                  book={book}
                  position={[0, 0, 0]}
                  scale={0.8}
                  onOpen={onOpen}
                />
              </group>
            ))}
            <group position={[0, 0, MEMORY_BACK + 0.06]}>
              <Words position={[-9.48, 2.98, 0]} size={0.16}>
                ARQUIVO DISSIDENTE
              </Words>
              {FRAMES.map(({ x, y, width, height }, i) => {
                const work = pictured[i];
                return (
                  work && (
                    <Touchable
                      key={x}
                      position={[x, y, 0.02]}
                      onOpen={onSelect && (() => onSelect(work))}
                    >
                      <SafePicture
                        image={work.image!}
                        width={width - 0.12}
                        height={height - 0.12}
                      />
                      <Words
                        position={[-width / 2, -height / 2 - 0.07, 0]}
                        size={0.052}
                        lineHeight={1.3}
                        maxWidth={width}
                        color={SOFT}
                      >
                        {`${work.title}\n${work.author}${work.year ? `, ${work.year}` : ""}`}
                      </Words>
                    </Touchable>
                  )
                );
              })}
              {RACK.rows.map((y, row) =>
                standing
                  .slice(row * PER_SHELF, (row + 1) * PER_SHELF)
                  .map((book, n) => (
                    <BookCover
                      key={book.id}
                      book={book}
                      position={[RACK.x + (n - 1) * 0.6, y + 0.005, 0.09]}
                      scale={0.88}
                      onOpen={onOpen}
                    />
                  )),
              )}
              <Words position={[3.74, 3.18, 0]} size={0.16} lineHeight={1.25}>
                {"NARRATIVAS E MEMÓRIA\nEM MATO GROSSO"}
              </Words>
              <Words
                position={[3.74, 2.32, 0]}
                size={0.06}
                lineHeight={1.6}
                maxWidth={1.05}
                color={SOFT}
              >
                {`NO ACERVO\n\n${works
                  .slice(0, 8)
                  .map((w) => w.title)
                  .join("\n")}`}
              </Words>
              <Touchable
                position={[SCREEN.x, SCREEN.y, 0.04]}
                onOpen={onSelect && film && (() => onSelect(film))}
              >
                <mesh>
                  <planeGeometry args={[SCREEN.width, SCREEN.height]} />
                  <meshBasicMaterial color="#141312" toneMapped={false} />
                </mesh>
                {film && (
                  <group position={[0, 0, 0.012]}>
                    <NearVideo
                      art={film}
                      width={SCREEN.width}
                      enabled={active}
                      onVideoFocus={onVideoFocus}
                    >
                      {film.image && (
                        <SafePicture
                          image={film.image}
                          width={SCREEN.width}
                          height={SCREEN.height}
                        />
                      )}
                    </NearVideo>
                  </group>
                )}
              </Touchable>
              <Words
                position={[
                  SCREEN.x - SCREEN.width / 2,
                  SCREEN.y - SCREEN.height / 2 - 0.08,
                  0,
                ]}
                size={0.045}
                lineHeight={1.4}
                color={SOFT}
              >
                {film ? `“${film.title}”, ${film.year}\n${film.author}` : ""}
              </Words>
              <Words position={[7.3, 3.18, 0]} size={0.16} lineHeight={1.25}>
                {"DIÁLOGOS &\nEXPERIMENTAÇÃO"}
              </Words>
              {BOARDS.map(({ x, y, width, height }, i) => {
                const [title, text] = RESIDENCY[i];
                const left = x - width / 2 + 0.09;
                return (
                  <group key={title}>
                    <Words
                      position={[left, y + height / 2 - 0.1, 0.02]}
                      size={0.088}
                      lineHeight={1.2}
                      maxWidth={width - 0.18}
                      color={RED}
                    >
                      {title}
                    </Words>
                    <Words
                      position={[left, y + height / 2 - 0.36, 0.02]}
                      size={0.07}
                      lineHeight={1.4}
                      maxWidth={width - 0.18}
                    >
                      {text}
                    </Words>
                  </group>
                );
              })}
            </group>
          </>
        )}
      </group>
      <BakedSpace plan={plan} id={MEMORY} height={MEMORY_HEIGHT} ready={ready}>
        <group position={[space.x, 0, space.z]}>
          <MemoryModel />
        </group>
      </BakedSpace>
    </>
  );
}

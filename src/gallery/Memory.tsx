import { Suspense, useMemo, useState, type ReactNode } from "react";
import { Line, Text, useCursor } from "@react-three/drei";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import MAP from "../assets/mato-grosso.json?url";
import FULL_MODEL from "../assets/memoria.glb?url";
import LIGHT_MODEL from "../assets/memoria.leve.glb?url";
import { citiesIn, type StateMap } from "../domain/cities";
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
import BakedSpace, {
  ModelBoundary,
  forDevice,
  useBakedModel,
} from "./BakedSpace";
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
// Where the drawing of the state goes on the wall.
const STATE = { left: -1.05, bottom: 0.52, width: 1.9 };
const CARDS = { left: 1.3, top: 2.24, pitch: 0.57, size: 0.5, columns: 3 };
const BLOCK = 1.74; // height shared by the artists beside the map
const MOST_ARTISTS = 3;
// Mato Grosso with the cities of the artists, each tied to their works.
function StateOfArt({
  artists,
  works,
  onSelect,
}: {
  artists: Artist[];
  works: Artwork[];
  onSelect?: (work: Artwork) => void;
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
  // Only who has something in the museum now.
  const placed = artists
    .map((artist) => ({
      artist,
      cities: citiesIn(artist.location, map.cities),
      own: works.filter((w) => w.artistIds.includes(artist.id)),
    }))
    .filter(({ own }) => own.length);
  // From north to south, with the names of neighbours one under the other.
  let above = Infinity;
  const dots = [...new Set(placed.flatMap(({ cities }) => cities))]
    .map((city) => ({ city, at: drawing.at(...map.cities[city], 0.008) }))
    .sort((a, b) => b.at[1] - a.at[1])
    .map((dot) => {
      above = Math.min(dot.at[1], above - 0.085);
      return { ...dot, label: above - dot.at[1] };
    });
  const beside = placed.slice(0, MOST_ARTISTS);
  const block = BLOCK / Math.max(1, beside.length);
  const rows = Math.max(1, Math.floor((block - 0.2) / CARDS.pitch));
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
      {dots.map(({ city, at, label }) => (
        <group key={city} position={at}>
          <mesh>
            <circleGeometry args={[0.026, 24]} />
            <meshBasicMaterial color={RED} toneMapped={false} />
          </mesh>
          <Text
            position={[-0.05, label, 0]}
            anchorX="right"
            fontSize={0.06}
            color={INK}
            outlineWidth={0.012}
            outlineColor="#f7f1e8"
          >
            {city}
          </Text>
        </group>
      ))}
      {beside.map(({ artist, cities, own }, i) => {
        const top = CARDS.top - i * block;
        return (
          <group key={artist.id}>
            {cities.map((city) => (
              <Line
                key={city}
                points={[
                  drawing.at(...map.cities[city], 0.006),
                  [CARDS.left - 0.06, top - 0.05, 0.006],
                ]}
                color={RED}
                lineWidth={1}
              />
            ))}
            <Words
              position={[CARDS.left, top, 0.006]}
              size={0.088}
              color={RED}
              maxWidth={1.7}
            >
              {artist.name}
            </Words>
            {own
              .filter((work) => work.image)
              .slice(0, rows * CARDS.columns)
              .map((work, n) => (
                <Touchable
                  key={work.id}
                  position={[
                    CARDS.left +
                      CARDS.size / 2 +
                      (n % CARDS.columns) * CARDS.pitch,
                    top -
                      0.17 -
                      CARDS.size / 2 -
                      Math.floor(n / CARDS.columns) * CARDS.pitch,
                    0.012,
                  ]}
                  onOpen={onSelect && (() => onSelect(work))}
                >
                  <SafePicture
                    image={work.image!}
                    width={CARDS.size}
                    height={CARDS.size}
                  />
                </Touchable>
              ))}
          </group>
        );
      })}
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
        Mapa: IBGE. Os pontos são as cidades de artistas do acervo.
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
            <PhraseWall artists={artists} works={works} onSelect={onSelect} />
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

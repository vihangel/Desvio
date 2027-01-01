import { Suspense, useEffect, useMemo, useState } from "react";
import { Line, Text, useCursor } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Artwork, ExhibitionRoom, Vector3 } from "../../domain/entities";
import type { FloorPoint } from "../../domain/floorPlan";
import { roomAmbience, roomFloor } from "../../domain/lighting";
import {
  placeOf,
  PLINTH,
  SCREEN,
  type ScenePlace,
  type Scenography,
} from "../../domain/scenography";
import { ENTRE_FIOS_TEXTS } from "../../shared/entreFiosTexts";
import Wall from "../Wall";
import { PILE } from "./carpetPile";
import {
  cord,
  curtain,
  curtainTie,
  fall,
  gable,
  hangingThreads,
  hungCloth,
  ROOF,
  roofAt,
  roofPitch,
  roofSlope,
  swag,
  thrownCloth,
  timberFrame,
} from "./geometry";
import { paintedBricks } from "./textures";
import { twistedYarn, yarnLetters, type YarnLine } from "./yarnLetters";
import Surface from "../Surface";
import ScreenClip from "../ScreenClip";
import { usePictures } from "../usePicture";
import { filmOf } from "../../domain/setWorks";
import { EMARANHADOS } from "../../domain/workIds";
import { prefersReducedMotion } from "../../shared/motion";
const INK = "#2a1a1d";
const RED = "#9b1c31";
const FLOWER = "#e0527f";
const TULLE = "#e4589a";
// The threads, a warmer pink that stands out from the tulle and from the roof.
const THREADS = "#ff7fa3";
const WOOD = "#a9603a";
const PINK_PAINT = "#e79ab5";
const CURTAIN_TOP = 3.04;
const CURTAIN_Z = 5.76;
// Frees the graphics memory of what a component builds.
function useBuilt<T extends { dispose: () => void }>(build: () => T): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const built = useMemo(build, []);
  useEffect(() => () => built.dispose(), [built]);
  return built;
}
function Tulle({
  build,
  opacity = 0.72,
}: {
  build: () => THREE.BufferGeometry;
  opacity?: number;
}) {
  return (
    <mesh geometry={useBuilt(build)}>
      <Surface
        color={TULLE}
        side={THREE.DoubleSide}
        // Nobody can tell the back of so thin a cloth from its front.
        forceSinglePass
        transparent
        opacity={opacity}
        depthWrite={false}
        roughness={0.85}
      />
    </mesh>
  );
}
function Bow({ position }: { position: Vector3 }) {
  return (
    <group position={position}>
      {[-1, 1].map((wing) => (
        <group key={wing}>
          <mesh
            position={[wing * 0.12, 0.03, 0]}
            rotation={[0, 0, wing * 0.35]}
            scale={[0.12, 0.07, 0.035]}
          >
            <sphereGeometry args={[1, 14, 10]} />
            <Surface color={TULLE} roughness={0.8} />
          </mesh>
          <mesh
            position={[wing * 0.06, -0.19, 0]}
            rotation={[0, 0, wing * 0.25]}
          >
            <boxGeometry args={[0.045, 0.34, 0.012]} />
            <Surface color={TULLE} roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh>
        <sphereGeometry args={[0.045, 12, 10]} />
        <Surface color={TULLE} roughness={0.8} />
      </mesh>
    </group>
  );
}
// The way in: tulle gathered on both sides and crossing over the door.
function Entrance() {
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          <group position={[0, 0, CURTAIN_Z]}>
            <Tulle build={() => curtain(side, CURTAIN_TOP, 1.86)} />
          </group>
          <Bow
            position={[side * 1.7, curtainTie(CURTAIN_TOP), CURTAIN_Z - 0.09]}
          />
        </group>
      ))}
      <Tulle
        build={() =>
          swag(
            [-1.86, CURTAIN_TOP + 0.02, CURTAIN_Z - 0.05],
            [0.35, CURTAIN_TOP + 0.02, CURTAIN_Z - 0.05],
            0.12,
            0.34,
          )
        }
      />
      <Tulle
        build={() =>
          swag(
            [-0.35, CURTAIN_TOP + 0.02, CURTAIN_Z - 0.09],
            [1.86, CURTAIN_TOP + 0.02, CURTAIN_Z - 0.09],
            0.12,
            0.34,
          )
        }
      />
    </>
  );
}
// Open roof with its timber, the threads and the cloths that hang from it. The
// editor looks from above, so it only exists inside the museum.
function Roof({ wallColor }: { wallColor: string }) {
  const timber = useBuilt(timberFrame);
  const triangle = useBuilt(gable);
  const threads = useBuilt(hangingThreads);
  return (
    <>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[
            (side * ROOF.half) / 2,
            (ROOF.eaves + ROOF.ridge) / 2 + 0.02,
            0,
          ]}
          rotation={[0, 0, -side * roofPitch]}
        >
          <boxGeometry args={[roofSlope + 0.1, 0.04, 11.95]} />
          <Surface color="#4a3430" roughness={1} />
        </mesh>
      ))}
      {[-5.9, 5.9].map((z) => (
        <mesh key={z} geometry={triangle} position={[0, 0, z]}>
          <Surface color={wallColor} roughness={0.93} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh geometry={timber}>
        <Surface color={WOOD} roughness={0.8} />
      </mesh>
      <mesh geometry={threads}>
        <meshBasicMaterial color={THREADS} side={THREE.DoubleSide} />
      </mesh>
      <Tulle
        opacity={0.6}
        build={() => swag([-4.8, 3.98, 1.4], [0, 4, 1.4], 0.45, 0.4)}
      />
      <Tulle
        opacity={0.6}
        build={() => swag([0, 4, -1.4], [4.8, 3.98, -1.4], 0.45, 0.4)}
      />
      <Tulle
        opacity={0.6}
        build={() => swag([-4.8, 3.98, -4.2], [0, 4, -4.2], 0.4, 0.4)}
      />
      <Tulle
        opacity={0.6}
        build={() => swag([0, 4, -4.2], [4.8, 3.98, -4.2], 0.4, 0.4)}
      />
      {/* Lengths of tulle that come down over the corners. */}
      {FALLS.map(([x, z, width, end]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <Tulle opacity={0.42} build={() => fall(width, 4, end)} />
        </group>
      ))}
    </>
  );
}
// x, z, width and how low each one reaches.
const FALLS: [number, number, number, number][] = [
  [-4.45, -5.35, 0.7, 0.35],
  [4.45, -4.6, 0.8, 0.35],
  [-2.4, 1.4, 0.9, 2.35],
  [2.6, 1.4, 0.9, 2.35],
  [-2.4, -1.4, 0.8, 2.6],
  [3.3, -1.4, 0.8, 2.6],
];
// The orange thread that ties the works together, looping around the room.
// Stops are where it passes behind a work: metres along the wall, and height.
type Stop = [along: number, y: number];
const LOOP: Stop[] = [
  [0.16, 1.4],
  [0.24, 1],
  [0.38, 0.98],
  [0.42, 1.4],
  [0.42, 1.95],
  [0.54, 2.2],
  [0.66, 1.95],
  [0.68, 1.4],
  [0.82, 1.22],
];
const looping = (stops: Stop[], at: (along: number, y: number) => Vector3) =>
  stops.flatMap(([from, y], i) => {
    const to = stops[i + 1]?.[0];
    return [
      at(from, y),
      ...(to === undefined
        ? []
        : LOOP.map(([t, height]) => at(from + (to - from) * t, height))),
    ];
  });
const FAR = -5.76; // on the wall at the end
const THREAD: Vector3[] = [
  // From the title, over the passage and into the room.
  [1.8, 0.98, SCREEN.z + 0.08],
  [0.9, 0.78, SCREEN.z + 0.08],
  [-0.4, 0.92, SCREEN.z + 0.08],
  [-1.7, 0.8, SCREEN.z + 0.08],
  [-2.25, 1.6, SCREEN.z + 0.08],
  [-2.36, 2.6, SCREEN.z + 0.08],
  [-3.6, 3.12, SCREEN.z + 0.05],
  [-4.75, 2.7, SCREEN.z - 0.1],
  ...looping(
    [
      [2.4, 1.8],
      [0.9, 1.7],
      [-0.6, 1.7],
      [-2.1, 1.7],
      [-3.6, 1.7],
      [-5, 1.8],
    ],
    (z, y) => [-4.845, y, z],
  ),
  [-4.78, 1.4, -5.55],
  ...looping(
    [
      [-4.4, 1.6],
      [-3, 1.7],
      [-1.75, 1.7],
      [-0.5, 1.7],
      [0.9, 2.3],
    ],
    (x, y) => [x, y, FAR],
  ),
  [1.7, 2.75, FAR],
  [3, 2.55, FAR],
  [4.3, 2.75, FAR],
  [4.8, 2.3, -5.5],
  ...looping(
    [
      [-4.6, 1.8],
      [-2.6, 1.7],
      [-0.3, 1.7],
      [1, 1.9],
    ],
    (z, y) => [4.88, y, z],
  ),
  // Up over the cloth, to the video.
  [4.88, 2.8, 1.7],
  [4.88, 2.95, 2.6],
  [4.88, 2.7, 3.6],
  [4.8, 2.95, 5],
  [4.4, 2.8, 5.84],
  [3.4, 2.9, 5.86],
];
function WallThread() {
  return (
    <mesh geometry={useBuilt(() => cord(THREAD, 0.011))}>
      <Surface color="#cf5a34" roughness={0.9} />
    </mesh>
  );
}
// The wall in front of the way in, and the one that joins it to the entrance.
function Screen({ color }: { color: string }) {
  const { left, right, z, thick } = SCREEN;
  const height = 3.7;
  return (
    <>
      <Wall
        x={(left + right) / 2}
        y={height / 2}
        z={z}
        w={right - left}
        h={height}
        d={thick}
        color={color}
      />
      <Wall
        x={right - thick / 2}
        y={height / 2}
        z={(z + 5.9) / 2}
        w={thick}
        h={height}
        d={5.9 - z}
        color={color}
      />
    </>
  );
}
// The passage beside it, under tulle like the entrance.
function Passage() {
  const middle = (SCREEN.left - 4.9) / 2;
  const half = (SCREEN.left + 4.9) / 2;
  return (
    <group position={[middle, 0, SCREEN.z]}>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Tulle build={() => curtain(side, 3.5, half)} />
          <Bow position={[side * (half - 0.14), curtainTie(3.5), 0.09]} />
        </group>
      ))}
      <Tulle
        build={() => swag([-half, 3.52, 0.05], [half, 3.52, 0.05], 0.1, 0.4)}
      />
    </group>
  );
}
// Phones held upright see less of the wall from the doorway.
const useNarrow = () => useThree(({ size }) => size.width < size.height * 0.75);
// The title in yarn, facing whoever comes in: "TRANS" in a pink of its own, the
// one of the flowers embroidered at the opening of the catalogue.
const TITLE: YarnLine[] = [
  { text: "ENTRE", height: 0.24, y: -0.24 },
  { text: "FIOS & TRAMAS", height: 0.24, y: -0.56, width: 2.1 },
  { text: "TRANSGRESSÕES", height: 0.22, y: -0.91, width: 2.1, other: [0, 5] },
  { text: "DE", height: 0.22, y: -1.21 },
  { text: "GÊNERO", height: 0.24, y: -1.58 },
];
function Title() {
  const narrow = useNarrow();
  const { yarn, shadow, map } = useBuilt(() => {
    const letters = yarnLetters(TITLE, { main: RED, other: FLOWER });
    const map = twistedYarn();
    return {
      ...letters,
      map,
      dispose: () =>
        [letters.yarn, letters.shadow, map].forEach((built) => built.dispose()),
    };
  });
  return (
    <group
      position={[
        narrow ? -0.12 : 0.02,
        narrow ? 2.42 : 2.68,
        SCREEN.z + SCREEN.thick / 2,
      ]}
      scale={narrow ? 0.64 : 0.95}
    >
      <mesh geometry={shadow}>
        <meshBasicMaterial vertexColors transparent depthWrite={false} />
      </mesh>
      <mesh geometry={yarn}>
        <Surface
          vertexColors
          map={map}
          bumpMap={map}
          bumpScale={2}
          roughness={0.95}
        />
      </mesh>
    </group>
  );
}
// In capitals, but for the word the artist spells her own way.
const lettered = (title: string) =>
  title.toUpperCase().replace("BONECA", "boNECA");
// As many paragraphs as a board holds; the rest is read in full on tapping.
const excerpt = (paragraphs: string[]) => {
  let room = 1450;
  return paragraphs
    .filter((p, i) => (room -= p.length) >= 0 || i === 0)
    .join("\n\n");
};
const PAPER = "#fbe4e4";
const BOARD = { width: 0.86, height: 1.36 };
// One for each text, in the same order: the presentation by the title, two on
// the wall at the end, the installation's behind the title, in front of the
// doll, and the video's on the way to the projection.
const BOARDS: { position: Vector3; yaw: number; scale: number }[] = [
  { position: [SCREEN.right - 0.14, 1.62, 4.5], yaw: -Math.PI / 2, scale: 1 },
  { position: [2.75, 1.62, -5.78], yaw: 0, scale: 1 },
  { position: [3.7, 1.62, -5.78], yaw: 0, scale: 1 },
  { position: [-0.4, 1.62, SCREEN.z - 0.08], yaw: Math.PI, scale: 1 },
  { position: [4.86, 1.62, 3.6], yaw: -Math.PI / 2, scale: 0.8 },
];
function WallTexts({ onOpen }: { onOpen?: () => void }) {
  return (
    <>
      {ENTRE_FIOS_TEXTS.map(({ title, paragraphs }, i) => (
        <group
          key={title}
          position={BOARDS[i].position}
          rotation={[0, BOARDS[i].yaw, 0]}
          scale={BOARDS[i].scale}
          onClick={(e) => {
            if (!onOpen || e.delta > 4) return;
            e.stopPropagation();
            onOpen();
          }}
        >
          <mesh>
            <boxGeometry args={[BOARD.width, BOARD.height, 0.02]} />
            <Surface
              color={PAPER}
              emissive={PAPER}
              emissiveIntensity={0.18}
              roughness={0.7}
            />
          </mesh>
          <Text
            position={[-BOARD.width / 2 + 0.06, BOARD.height / 2 - 0.07, 0.012]}
            anchorX="left"
            anchorY="top"
            fontSize={title.length > 24 ? 0.036 : 0.052}
            color={RED}
          >
            {lettered(title)}
          </Text>
          <Text
            position={[-BOARD.width / 2 + 0.06, BOARD.height / 2 - 0.17, 0.012]}
            anchorX="left"
            anchorY="top"
            fontSize={0.027}
            lineHeight={1.4}
            maxWidth={BOARD.width - 0.12}
            color={INK}
          >
            {excerpt(paragraphs)}
          </Text>
          <Text
            position={[
              -BOARD.width / 2 + 0.06,
              -BOARD.height / 2 + 0.05,
              0.012,
            ]}
            anchorX="left"
            anchorY="bottom"
            fontSize={0.027}
            color={RED}
          >
            Toque para ler o texto completo
          </Text>
        </group>
      ))}
    </>
  );
}
// The exhibition's catalogue, open on a shelf under its title.
const LEAF = { width: 0.36, height: 0.254 };
const SPREAD = ["02", "03"].map(
  (page) => `/art/linscker/catalogo/aberto-${page}.webp`,
);
function OpenCatalogue({ onOpen }: { onOpen?: () => void }) {
  const pages = usePictures(SPREAD);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered && !!onOpen);
  const narrow = useNarrow();
  return (
    <group
      position={[narrow ? -0.12 : 0.98, 0.78, SCREEN.z + SCREEN.thick / 2]}
    >
      <mesh position={[0, 0, 0.13]} castShadow>
        <boxGeometry args={[0.9, 0.035, 0.26]} />
        <Surface color={PINK_PAINT} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.03, 0.265]}>
        <boxGeometry args={[0.9, 0.095, 0.015]} />
        <Surface color={PINK_PAINT} roughness={0.7} />
      </mesh>
      <group
        // Leaning back on the wall.
        position={[0, 0.03, 0.2]}
        rotation={[-0.55, 0, 0]}
        scale={hovered && onOpen ? 1.04 : 1}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
        onClick={(e) => {
          if (!onOpen || e.delta > 4) return;
          e.stopPropagation();
          onOpen();
        }}
      >
        {[-1, 1].map((side, i) => (
          <group key={side} rotation={[0, -side * 0.16, 0]}>
            <mesh position={[(side * LEAF.width) / 2, LEAF.height / 2, 0]}>
              <boxGeometry args={[LEAF.width, LEAF.height, 0.014]} />
              <Surface color={PAPER} roughness={0.8} />
            </mesh>
            <mesh position={[(side * LEAF.width) / 2, LEAF.height / 2, 0.008]}>
              <planeGeometry args={[LEAF.width - 0.008, LEAF.height - 0.008]} />
              <meshBasicMaterial map={pages[i]} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
      <Text
        position={[0, -0.03, 0.275]}
        fontSize={0.052}
        color={INK}
        anchorY="middle"
      >
        Folheie o catálogo
      </Text>
    </group>
  );
}
const LABEL = { width: 0.44, height: 0.31 };
// The A4 label of a work, with what its record says: the title up the side, as
// in the exhibition. The photographs' had only the title.
function Label({
  art,
  question,
  titleOnly,
}: {
  art: Artwork;
  question?: string;
  titleOnly: boolean;
}) {
  const { technique, dimensions, materials } = art.technicalDetails ?? {};
  const details = [
    technique && `Técnica ${technique.toLowerCase()}`,
    materials,
    dimensions,
    art.year,
  ]
    .filter(Boolean)
    .join("\n");
  const left = -LABEL.width / 2 + 0.1;
  const text = {
    anchorX: "left",
    maxWidth: LABEL.width - 0.13,
    color: INK,
  } as const;
  return (
    <>
      <mesh>
        <boxGeometry args={[LABEL.width, LABEL.height, 0.012]} />
        <Surface
          color={PAPER}
          emissive={PAPER}
          emissiveIntensity={0.18}
          roughness={0.7}
        />
      </mesh>
      <Text
        position={titleOnly ? [0, 0, 0.008] : [left - 0.05, 0, 0.008]}
        rotation={[0, 0, titleOnly ? 0 : Math.PI / 2]}
        maxWidth={titleOnly ? LABEL.width - 0.06 : LABEL.height - 0.03}
        fontSize={titleOnly ? 0.05 : 0.023}
        textAlign="center"
        color={RED}
      >
        {lettered(art.title)}
      </Text>
      {!titleOnly && (
        <Text
          {...text}
          position={[left, LABEL.height / 2 - 0.03, 0.008]}
          anchorY="top"
          fontSize={0.016}
          lineHeight={1.35}
        >
          {details}
        </Text>
      )}
      {!titleOnly && question && (
        <Text
          {...text}
          position={[left, -LABEL.height / 2 + 0.025, 0.008]}
          anchorY="bottom"
          fontSize={0.017}
          lineHeight={1.3}
        >
          {question}
        </Text>
      )}
    </>
  );
}
// Where a label sits, from the middle of the wall behind the work.
function labelPosition(place: ScenePlace, model: boolean): [number, number] {
  const width = place.width * place.enlarged;
  const height = place.height * place.enlarged;
  const y = place.position[1];
  if (place.label?.at === "above" && (model || !place.rest))
    return [0, place.rest ? place.rest[1] + 1.2 : y + place.height / 2 + 0.24];
  // Pictures come in any proportion; beside them there is always room.
  if (!model)
    return [
      (place.label?.side ?? 1) * (1.02 * place.frameScale + 0.3),
      y - 0.25,
    ];
  if (place.label?.at === "beside") return [width / 2 + 0.34, y];
  return [0.06, y - height / 2 - 0.24];
}
function Stool({
  position,
  height = 0.445,
  children,
}: {
  position: Vector3;
  height?: number;
  children?: React.ReactNode;
}) {
  return (
    <group position={position}>
      <mesh position={[0, height - 0.025, 0]}>
        <boxGeometry args={[0.36, 0.05, 0.36]} />
        <Surface color={PINK_PAINT} roughness={0.7} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh
            key={`${x}${z}`}
            position={[x * 0.14, height / 2 - 0.02, z * 0.14]}
          >
            <boxGeometry args={[0.04, height - 0.04, 0.04]} />
            <Surface color={PINK_PAINT} roughness={0.7} />
          </mesh>
        )),
      )}
      {children}
    </group>
  );
}
// Low, for the figure in the corset to stand on.
function Plinth() {
  const { x, z, size, height } = PLINTH;
  const foot = size / 2 - 0.09;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, height - 0.04, 0]} castShadow receiveShadow>
        <boxGeometry args={[size, 0.08, size]} />
        <Surface color={PINK_PAINT} roughness={0.7} />
      </mesh>
      {[-foot, foot].flatMap((dx) =>
        [-foot, foot].map((dz) => (
          <mesh key={`${dx}${dz}`} position={[dx, height / 2 - 0.04, dz]}>
            <boxGeometry args={[0.09, height - 0.08, 0.09]} />
            <Surface color={PINK_PAINT} roughness={0.7} />
          </mesh>
        )),
      )}
    </group>
  );
}
// As in the exhibition: the work stood on a little round table, under satin.
function ClothedTable({ position: [x, y, z] }: { position: Vector3 }) {
  const cloth = useBuilt(() => thrownCloth(0.2, y - 0.012));
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={cloth} castShadow>
        <Surface
          color="#f6a083"
          side={THREE.DoubleSide}
          roughness={0.38}
          metalness={0.08}
        />
      </mesh>
      {[0.6, 2.7, 4.8].map((turn) => (
        <mesh
          key={turn}
          position={[
            Math.cos(turn) * 0.15,
            y / 2 - 0.03,
            Math.sin(turn) * 0.15,
          ]}
        >
          <cylinderGeometry args={[0.018, 0.018, y - 0.06, 8]} />
          <Surface color={PINK_PAINT} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}
// The projector on its stool, facing the video.
function Projector({ place }: { place: ScenePlace }) {
  const [x, , z] = place.position;
  return (
    <group position={[x, 0, z]} rotation={[0, place.yaw, 0]}>
      <Stool position={[0, 0, 2.3]} height={0.75}>
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[0.28, 0.1, 0.24]} />
          <Surface color="#2b2a2e" roughness={0.5} />
        </mesh>
        <mesh position={[0.07, 0.8, -0.125]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
          <meshBasicMaterial color="#dff1ff" />
        </mesh>
      </Stool>
    </group>
  );
}
// The cloth with a face and the little table: they are in the video, so they
// come just before it. What each thing is like comes from the photographs.
const TABLE = { top: 0.8, side: 0.33, paint: "#f2c3cc" };
function Bootie({ x }: { x: number }) {
  return (
    <group position={[x, TABLE.top + 0.016, 0.25]}>
      <mesh position={[0, 0.03, 0.025]} scale={[0.046, 0.034, 0.07]}>
        <sphereGeometry args={[1, 16, 12]} />
        <Surface color="#c01226" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.06, -0.01]}>
        <cylinderGeometry args={[0.046, 0.042, 0.06, 16]} />
        <Surface color="#c01226" roughness={0.9} />
      </mesh>
      {/* The frill around the ankle. */}
      {Array.from({ length: 9 }, (_, i) => {
        const turn = (i * Math.PI * 2) / 9;
        return (
          <mesh
            key={i}
            position={[
              Math.cos(turn) * 0.04,
              0.098,
              Math.sin(turn) * 0.04 - 0.01,
            ]}
            scale={[1, 1.15, 1]}
          >
            <sphereGeometry args={[0.018, 10, 8]} />
            <Surface color="#ee8fa6" roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
}
function Basket() {
  const [width, depth, height] = [0.34, 0.22, 0.065];
  const sides: [Vector3, Vector3][] = [
    [
      [width, height, 0.008],
      [0, 0, depth / 2],
    ],
    [
      [width, height, 0.008],
      [0, 0, -depth / 2],
    ],
    [
      [0.008, height, depth],
      [width / 2, 0, 0],
    ],
    [
      [0.008, height, depth],
      [-width / 2, 0, 0],
    ],
    [
      [width, 0.008, depth],
      [0, -height / 2, 0],
    ],
  ];
  return (
    <group position={[-0.15, TABLE.top + 0.05, 0.24]}>
      {sides.map(([size, position]) => (
        <mesh key={position.join()} position={position}>
          <boxGeometry args={size} />
          <Surface color="#eda494" roughness={0.8} />
        </mesh>
      ))}
      {/* Openwork, on the side people see. */}
      {Array.from({ length: 26 }, (_, i) => (
        <mesh
          key={i}
          position={[
            -0.145 + Math.floor(i / 2) * 0.024,
            i % 2 ? 0.012 : -0.012,
            depth / 2 + 0.005,
          ]}
        >
          <circleGeometry args={[0.0055, 8]} />
          <meshBasicMaterial color="#8d4a45" />
        </mesh>
      ))}
      <mesh position={[-0.06, 0.03, 0.02]}>
        <sphereGeometry args={[0.055, 20, 14]} />
        <Surface color="#e5179a" roughness={0.6} />
      </mesh>
    </group>
  );
}
function DressingTable() {
  const cloth = useBuilt(() => hungCloth(0.68, 1.26));
  const { top, side: half, paint } = TABLE;
  // Top, two shelves and, on each side, two posts, a tie and a long foot.
  const boards: [Vector3, Vector3][] = [
    [
      [0.84, 0.03, 0.34],
      [0, top, 0.24],
    ],
    [
      [half * 2, 0.025, 0.16],
      [0, 0.47, 0.24],
    ],
    [
      [half * 2, 0.025, 0.16],
      [0, 0.16, 0.24],
    ],
    ...[-half, half].flatMap((x): [Vector3, Vector3][] => [
      [
        [0.03, top - 0.06, 0.05],
        [x, top / 2 + 0.02, 0.16],
      ],
      [
        [0.03, top - 0.06, 0.05],
        [x, top / 2 + 0.02, 0.32],
      ],
      [
        [0.032, 0.09, 0.2],
        [x, 0.43, 0.24],
      ],
      [
        [0.04, 0.1, 0.42],
        [x, 0.05, 0.25],
      ],
    ]),
  ];
  return (
    <group position={[4.86, 0, 1.9]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh geometry={cloth} position={[0, 1.95, 0.04]}>
        <Surface color="#f09a86" side={THREE.DoubleSide} roughness={0.9} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.13, 2.3, 0.075]}
          rotation={[0, 0, side * -0.08]}
          scale={[0.05, 0.02, 0.008]}
        >
          <sphereGeometry args={[1, 16, 10]} />
          <Surface color="#fff4f0" roughness={0.8} />
        </mesh>
      ))}
      {boards.map(([size, position]) => (
        <mesh key={position.join()} position={position}>
          <boxGeometry args={size} />
          <Surface color={paint} roughness={0.7} />
        </mesh>
      ))}
      <Basket />
      <Bootie x={0.17} />
      <Bootie x={0.3} />
      <group position={[0.68, 1.5, 0.03]}>
        <mesh>
          <boxGeometry args={[LABEL.width, 0.26, 0.012]} />
          <Surface
            color={PAPER}
            emissive={PAPER}
            emissiveIntensity={0.18}
            roughness={0.7}
          />
        </mesh>
        <Text
          position={[-LABEL.width / 2 + 0.03, 0.095, 0.008]}
          anchorX="left"
          anchorY="top"
          fontSize={0.03}
          color={RED}
        >
          OBJETOS DE CENA
        </Text>
        <Text
          position={[-LABEL.width / 2 + 0.03, 0.045, 0.008]}
          anchorX="left"
          anchorY="top"
          fontSize={0.021}
          lineHeight={1.35}
          maxWidth={LABEL.width - 0.06}
          color={INK}
        >
          {
            "O tecido com rosto, a mesinha, a cesta e os sapatinhos aparecem no vídeo ao lado e ficaram assim na exposição de 2024."
          }
        </Text>
      </group>
    </group>
  );
}
// Threads that hold the doll in the air and the square of rope under it.
function Suspended({
  place,
  model,
  inMuseum,
  ground,
  children,
}: {
  place: ScenePlace;
  model: boolean;
  inMuseum: boolean;
  // How high the carpet comes: the rope and the label rest on it.
  ground: number;
  children?: React.ReactNode;
}) {
  const [x, y, z] = place.position;
  // From the work up to the roof, opening a little on the way.
  const threads = useMemo(() => {
    const up = ([px, py, pz]: Vector3, out: number): Vector3[] => [
      [px, py, pz],
      [x + out, roofAt(out) - 0.1, pz],
    ];
    if (!model)
      return [-0.7, -0.35, 0, 0.35, 0.7].map((dx) =>
        up([x + dx, y + 1.26 * place.frameScale, z], dx * 1.3),
      );
    const [rx, ry, rz] = place.rest ?? place.position;
    return (place.ties ?? []).map(([dx, dy, dz]) =>
      up([rx + dx, ry + dy, rz + dz], dx * 1.1),
    );
  }, [place, model, x, y, z]);
  const rope = useBuilt(() => {
    const half = 0.85;
    return cord(
      [
        [-half, 0, -half],
        [0, 0.01, -half - 0.02],
        [half, 0, -half],
        [half + 0.02, 0.01, 0],
        [half, 0, half],
        [0, 0.01, half + 0.02],
        [-half, 0, half],
        [-half - 0.02, 0.01, 0],
      ],
      0.02,
      true,
    );
  });
  return (
    <>
      {inMuseum &&
        threads.map((points, i) => (
          <Line key={i} points={points} color={THREADS} lineWidth={1.5} />
        ))}
      <mesh geometry={rope} position={[x, ground * 0.7 + 0.03, z]}>
        <Surface color="#d8b48c" roughness={1} />
      </mesh>
      <group
        position={[x, ground + 0.02, z + 0.35]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        {children}
      </group>
    </>
  );
}
// The place kept for a work still to come, stitched on the wall. Only the
// editor shows it.
function Waiting({ place }: { place: ScenePlace }) {
  const w = (place.width * place.enlarged) / 2;
  const h = (place.height * place.enlarged) / 2;
  return (
    <group position={place.position} rotation={[0, place.yaw, 0]}>
      <Line
        points={[
          [-w, -h, 0],
          [w, -h, 0],
          [w, h, 0],
          [-w, h, 0],
          [-w, -h, 0],
        ]}
        color={RED}
        lineWidth={2}
        dashed
        dashSize={0.06}
        gapSize={0.04}
      />
      <Text
        position={[0, h + 0.09, 0]}
        fontSize={0.11}
        maxWidth={1.5}
        textAlign="center"
        anchorY="bottom"
        color={RED}
      >
        {place.work}
      </Text>
    </group>
  );
}
// Everything that goes with one place: what holds the work, and its label.
function Place({
  place,
  art,
  inMuseum,
  active,
  origin,
  ground,
}: {
  place: ScenePlace;
  art: Artwork;
  inMuseum: boolean;
  active: boolean;
  origin: FloorPoint;
  ground: number;
}) {
  const model = art.type === "model";
  const [still] = useState(prefersReducedMotion);
  const label = place.label && (
    <Label
      art={art}
      question={place.label.question}
      titleOnly={place.label.at === "above" && !place.rest}
    />
  );
  if (place.support === "suspended")
    return (
      <Suspended
        place={place}
        model={model}
        inMuseum={inMuseum}
        ground={ground}
      >
        {label}
      </Suspended>
    );
  const [x, , z] = place.position;
  if (place.support === "plinth")
    return (
      <group
        position={[x, ground + 0.13, z + PLINTH.size / 2 + 0.22]}
        rotation={[-1, 0, 0]}
        scale={1.25}
      >
        {label}
      </group>
    );
  const [along, height] = labelPosition(place, model);
  return (
    <>
      {place.support === "table" && model && place.rest && (
        <ClothedTable position={place.rest} />
      )}
      {place.support === "projector" && filmOf(art) && (
        <Projector place={place} />
      )}
      {art.id === EMARANHADOS && art.type === "image" && (
        // An excerpt, over the still image; the whole film opens on a click.
        <group
          position={[
            art.placement.position[0] - origin.x,
            art.placement.position[1],
            art.placement.position[2] - origin.z,
          ]}
          rotation={art.placement.rotation}
          scale={Math.min(...art.placement.scale)}
        >
          <group position={[0, 0, 0.02]}>
            <ScreenClip
              width={1.88}
              height={(1.88 * 9) / 16}
              playing={active && !still}
            />
          </group>
        </group>
      )}
      {label && (
        <group
          // Against the wall the work faces away from.
          position={[
            x - Math.sin(place.yaw) * 0.02,
            height,
            z - Math.cos(place.yaw) * 0.02,
          ]}
          rotation={[0, place.yaw, 0]}
        >
          <group position={[along, 0, 0]}>{label}</group>
        </group>
      )}
    </>
  );
}
const BRICKS = { depth: 4.15, height: 4 };
export default function EntreFios({
  room,
  scenography,
  works,
  origin,
  inMuseum,
  active,
  onReadTexts,
  onCatalogue,
}: {
  room: ExhibitionRoom;
  scenography: Scenography;
  works: Artwork[];
  origin: FloorPoint;
  inMuseum: boolean;
  active: boolean;
  onReadTexts?: () => void;
  onCatalogue?: () => void;
}) {
  const { wallColor } = roomAmbience(room);
  const bricks = useMemo(() => paintedBricks(BRICKS.depth, BRICKS.height), []);
  useEffect(
    () => () => {
      bricks.map.dispose();
      bricks.bumpMap.dispose();
    },
    [bricks],
  );
  // What goes with a work appears while the work is at its place.
  const settled = (place: ScenePlace) =>
    works.find((w) => {
      if (placeOf(scenography, w.title) !== place) return false;
      const [x, , z] = w.placement.position;
      return (
        Math.hypot(
          x - origin.x - place.position[0],
          z - origin.z - place.position[2],
        ) < 0.7
      );
    });
  const expected = (place: ScenePlace) =>
    !place.spare && !works.some((w) => placeOf(scenography, w.title) === place);
  return (
    <>
      <mesh
        position={[-4.885, BRICKS.height / 2, 5.9 - BRICKS.depth / 2]}
        rotation={[0, Math.PI / 2, 0]}
        receiveShadow
      >
        <boxGeometry args={[BRICKS.depth, BRICKS.height, 0.05]} />
        <Surface
          color={wallColor}
          roughness={0.85}
          map={bricks.map}
          bumpMap={bricks.bumpMap}
          bumpScale={4}
        />
      </mesh>
      <Screen color={wallColor} />
      <WallThread />
      <Title />
      <WallTexts onOpen={onReadTexts} />
      <Suspense fallback={null}>
        <OpenCatalogue onOpen={onCatalogue} />
      </Suspense>
      <DressingTable />
      <Plinth />
      {inMuseum && (
        <>
          <Entrance />
          <Passage />
          <Roof wallColor={wallColor} />
        </>
      )}
      {scenography.places.map((place) => {
        const art = settled(place);
        if (art)
          return (
            <Place
              key={place.frame}
              place={place}
              art={art}
              inMuseum={inMuseum}
              active={active}
              origin={origin}
              ground={roomFloor(room) === "plush" ? PILE : 0}
            />
          );
        return !inMuseum && expected(place) ? (
          <Waiting key={place.frame} place={place} />
        ) : null;
      })}
    </>
  );
}

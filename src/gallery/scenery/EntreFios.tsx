import { useEffect, useMemo } from "react";
import { Line, Text } from "@react-three/drei";
import * as THREE from "three";
import type { Artwork, ExhibitionRoom, Vector3 } from "../../domain/entities";
import type { FloorPoint } from "../../domain/floorPlan";
import { roomAmbience } from "../../domain/lighting";
import {
  placeOf,
  type ScenePlace,
  type Scenography,
} from "../../domain/scenography";
import { ENTRE_FIOS_TEXTS } from "../../shared/entreFiosTexts";
import {
  cord,
  curtain,
  curtainTie,
  gable,
  hangingThreads,
  ROOF,
  roofAt,
  roofPitch,
  roofSlope,
  swag,
  thrownCloth,
  timberFrame,
} from "./geometry";
import { paintedBricks } from "./textures";
const INK = "#2a1a1d";
const RED = "#9b1c31";
const TULLE = "#e4589a";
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
      <meshStandardMaterial
        color={TULLE}
        side={THREE.DoubleSide}
        transparent
        opacity={opacity}
        depthWrite={false}
        roughness={0.85}
      />
    </mesh>
  );
}
function Bow({ side }: { side: number }) {
  const y = curtainTie(CURTAIN_TOP);
  return (
    <group position={[side * 1.7, y, CURTAIN_Z - 0.09]}>
      {[-1, 1].map((wing) => (
        <group key={wing}>
          <mesh
            position={[wing * 0.12, 0.03, 0]}
            rotation={[0, 0, wing * 0.35]}
            scale={[0.12, 0.07, 0.035]}
          >
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color={TULLE} roughness={0.8} />
          </mesh>
          <mesh
            position={[wing * 0.06, -0.19, 0]}
            rotation={[0, 0, wing * 0.25]}
          >
            <boxGeometry args={[0.045, 0.34, 0.012]} />
            <meshStandardMaterial color={TULLE} roughness={0.8} />
          </mesh>
        </group>
      ))}
      <mesh>
        <sphereGeometry args={[0.045, 12, 10]} />
        <meshStandardMaterial color={TULLE} roughness={0.8} />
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
          <Bow side={side} />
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
          <meshStandardMaterial color="#4a3430" roughness={1} />
        </mesh>
      ))}
      {[-5.9, 5.9].map((z) => (
        <mesh key={z} geometry={triangle} position={[0, 0, z]}>
          <meshStandardMaterial
            color={wallColor}
            roughness={0.93}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      <mesh geometry={timber}>
        <meshStandardMaterial color={WOOD} roughness={0.8} />
      </mesh>
      <lineSegments geometry={threads}>
        <lineBasicMaterial
          color="#fff3f5"
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </lineSegments>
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
    </>
  );
}
// The orange thread that ties the works together, around the whole room.
const THREAD: Vector3[] = [
  [-4.845, 2.6, 5.7],
  [-4.845, 1.75, 4.5],
  [-4.845, 1.1, 3.7],
  [-4.845, 1.7, 2.9],
  [-4.845, 2.5, 1.9],
  [-4.845, 1.7, 0.8],
  [-4.845, 1.05, -0.2],
  [-4.845, 1.7, -1.1],
  [-4.845, 2.45, -2],
  [-4.845, 1.6, -2.9],
  [-4.845, 1.15, -3.8],
  [-4.845, 1.8, -4.6],
  [-4.82, 1.5, -5.6],
  [-4.4, 1.15, -5.86],
  [-3.1, 0.9, -5.86],
  [-2.05, 1.6, -5.86],
  [-1.95, 3.2, -5.86],
  [-1.3, 3.72, -5.86],
  [0, 3.6, -5.86],
  [1.3, 3.72, -5.86],
  [2, 3.1, -5.86],
  [3.2, 2.65, -5.86],
  [4.4, 2.95, -5.86],
  [4.82, 2.6, -5.6],
  [4.88, 1.8, -4],
  [4.88, 1.05, -2.8],
  [4.88, 1.7, -1.7],
  [4.88, 2.45, -0.6],
  [4.88, 1.7, 0.4],
  [4.88, 1.1, 1.5],
  [4.88, 1.8, 3],
  [4.88, 2.7, 4.6],
  [4.88, 2.3, 5.7],
];
function WallThread() {
  return (
    <mesh geometry={useBuilt(() => cord(THREAD, 0.011))}>
      <meshStandardMaterial color="#cf5a34" roughness={0.9} />
    </mesh>
  );
}
// Painted on the wall, facing whoever comes in.
function Title() {
  const line = {
    anchorX: "left",
    anchorY: "top",
    lineHeight: 1.05,
  } as const;
  return (
    <group position={[-4.3, 2.95, -5.89]}>
      <Text {...line} fontSize={0.4} color={RED}>
        {"ENTRE FIOS\n& TRAMAS"}
      </Text>
      <Text {...line} position={[0, -0.98, 0]} fontSize={0.27} color={INK}>
        TRANS
      </Text>
      <Text {...line} position={[0.875, -0.98, 0]} fontSize={0.27} color={RED}>
        GRESSÕES
      </Text>
      <Text {...line} position={[0, -1.29, 0]} fontSize={0.27} color={RED}>
        DE GÊNERO
      </Text>
    </group>
  );
}
const BOARD = { width: 0.86, height: 1.36 };
function WallTexts({ onOpen }: { onOpen?: () => void }) {
  return (
    <>
      {ENTRE_FIOS_TEXTS.map(({ title, paragraphs }, i) => (
        <group
          key={title}
          position={[2.36 + i * 0.99, 1.62, -5.88]}
          onClick={(e) => {
            if (!onOpen || e.delta > 4) return;
            e.stopPropagation();
            onOpen();
          }}
        >
          <mesh>
            <boxGeometry args={[BOARD.width, BOARD.height, 0.02]} />
            <meshStandardMaterial
              color="#fdf6f5"
              emissive="#fdf6f5"
              emissiveIntensity={0.18}
              roughness={0.7}
            />
          </mesh>
          <Text
            position={[-BOARD.width / 2 + 0.06, BOARD.height / 2 - 0.07, 0.012]}
            anchorX="left"
            anchorY="top"
            fontSize={0.052}
            color={RED}
          >
            {title.toUpperCase()}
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
            {paragraphs[0]}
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
const LABEL = { width: 0.34, height: 0.48 };
// The A4 label beside a work, with what its record says.
function Label({ art, question }: { art: Artwork; question?: string }) {
  const { technique, dimensions, materials } = art.technicalDetails ?? {};
  const details = [
    technique && `Técnica ${technique.toLowerCase()}`,
    materials,
    dimensions,
    art.year,
  ]
    .filter(Boolean)
    .join("\n");
  const left = -LABEL.width / 2 + 0.025;
  const text = {
    anchorX: "left",
    maxWidth: LABEL.width - 0.05,
    color: INK,
  } as const;
  return (
    <>
      <mesh>
        <boxGeometry args={[LABEL.width, LABEL.height, 0.012]} />
        <meshStandardMaterial
          color="#fdf6f5"
          emissive="#fdf6f5"
          emissiveIntensity={0.18}
          roughness={0.7}
        />
      </mesh>
      <Text
        {...text}
        position={[left, LABEL.height / 2 - 0.03, 0.008]}
        anchorY="top"
        fontSize={0.024}
        color={RED}
      >
        {`${art.title.toUpperCase()}\n`}
      </Text>
      <Text
        {...text}
        position={[left, LABEL.height / 2 - 0.13, 0.008]}
        anchorY="top"
        fontSize={0.017}
        lineHeight={1.35}
      >
        {details}
      </Text>
      {question && (
        <Text
          {...text}
          position={[left, -LABEL.height / 2 + 0.03, 0.008]}
          anchorY="bottom"
          fontSize={0.018}
          lineHeight={1.3}
        >
          {question}
        </Text>
      )}
    </>
  );
}
function Stool({
  position,
  children,
}: {
  position: Vector3;
  children?: React.ReactNode;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[0.36, 0.05, 0.36]} />
        <meshStandardMaterial color={PINK_PAINT} roughness={0.7} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh key={`${x}${z}`} position={[x * 0.14, 0.2, z * 0.14]}>
            <boxGeometry args={[0.04, 0.4, 0.04]} />
            <meshStandardMaterial color={PINK_PAINT} roughness={0.7} />
          </mesh>
        )),
      )}
      {children}
    </group>
  );
}
function ClothedStool({ position: [x, , z] }: { position: Vector3 }) {
  return (
    <Stool position={[x, 0, z]}>
      <mesh geometry={useBuilt(() => thrownCloth(0.27, 0.45))}>
        <meshStandardMaterial
          color="#e07fa8"
          side={THREE.DoubleSide}
          roughness={0.9}
        />
      </mesh>
    </Stool>
  );
}
// The projector on its stool, facing the video.
function Projector({ place }: { place: ScenePlace }) {
  const [x, , z] = place.position;
  const from = x - Math.sign(x) * 2.3;
  return (
    <Stool position={[from, 0, z]}>
      <mesh position={[0, 0.51, 0]}>
        <boxGeometry args={[0.24, 0.1, 0.28]} />
        <meshStandardMaterial color="#e9e6e6" roughness={0.5} />
      </mesh>
      <mesh position={[0.125, 0.51, 0.05]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
        <meshBasicMaterial color="#dff1ff" />
      </mesh>
    </Stool>
  );
}
// Threads that hold the doll in the air and the square of rope under it.
function Suspended({
  place,
  model,
  inMuseum,
  children,
}: {
  place: ScenePlace;
  model: boolean;
  inMuseum: boolean;
  children?: React.ReactNode;
}) {
  const [x, y, z] = place.position;
  const top = model ? y - 0.1 : y + 1.26 * place.frameScale;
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
        [-0.7, -0.35, 0, 0.35, 0.7].map((dx) => (
          <Line
            key={dx}
            points={[
              [x + dx, top, z],
              [x + dx * 1.3, roofAt(dx * 1.3) - 0.1, z],
            ]}
            color="#fff3f5"
            lineWidth={1}
          />
        ))}
      <mesh geometry={rope} position={[x, 0.03, z]}>
        <meshStandardMaterial color="#d8b48c" roughness={1} />
      </mesh>
      <group position={[x, 0.02, z + 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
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
}: {
  place: ScenePlace;
  art: Artwork;
  inMuseum: boolean;
}) {
  const label = place.label && (
    <Label art={art} question={place.label.question} />
  );
  if (place.support === "suspended")
    return (
      <Suspended place={place} model={art.type === "model"} inMuseum={inMuseum}>
        {label}
      </Suspended>
    );
  const [x, , z] = place.position;
  return (
    <>
      {place.support === "stool" && art.type === "model" && place.rest && (
        <ClothedStool position={place.rest} />
      )}
      {place.support === "projector" && art.type === "video" && (
        <Projector place={place} />
      )}
      {label && (
        <group
          position={[x + Math.sign(x) * 0.06, 1.5, z]}
          rotation={[0, place.yaw, 0]}
        >
          <group position={[place.label!.along, 0, 0]}>{label}</group>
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
  onReadTexts,
}: {
  room: ExhibitionRoom;
  scenography: Scenography;
  works: Artwork[];
  origin: FloorPoint;
  inMuseum: boolean;
  onReadTexts?: () => void;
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
    !works.some((w) => placeOf(scenography, w.title) === place);
  return (
    <>
      <mesh
        position={[-4.885, BRICKS.height / 2, 5.9 - BRICKS.depth / 2]}
        rotation={[0, Math.PI / 2, 0]}
        receiveShadow
      >
        <boxGeometry args={[BRICKS.depth, BRICKS.height, 0.05]} />
        <meshStandardMaterial
          color={wallColor}
          roughness={0.85}
          map={bricks.map}
          bumpMap={bricks.bumpMap}
          bumpScale={4}
        />
      </mesh>
      <WallThread />
      <Title />
      <WallTexts onOpen={onReadTexts} />
      {inMuseum && (
        <>
          <Entrance />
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
            />
          );
        return !inMuseum && expected(place) ? (
          <Waiting key={place.frame} place={place} />
        ) : null;
      })}
    </>
  );
}

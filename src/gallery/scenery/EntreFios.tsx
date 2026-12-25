import { useEffect, useMemo } from "react";
import { Line, Text } from "@react-three/drei";
import * as THREE from "three";
import type { Artwork, ExhibitionRoom, Vector3 } from "../../domain/entities";
import type { FloorPoint } from "../../domain/floorPlan";
import { roomAmbience, roomFloor } from "../../domain/lighting";
import {
  placeOf,
  type ScenePlace,
  type Scenography,
} from "../../domain/scenography";
import { ENTRE_FIOS_TEXTS } from "../../shared/entreFiosTexts";
import { PILE } from "./carpetPile";
import {
  cord,
  curtain,
  curtainTie,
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
const THREAD: Vector3[] = [
  ...looping(
    [
      [5.7, 2.5],
      [4.5, 1.7],
      [2.9, 1.7],
      [0.8, 1.7],
      [-1.1, 1.7],
      [-2.9, 1.7],
      [-4.6, 1.8],
    ],
    (z, y) => [-4.845, y, z],
  ),
  [-4.82, 1.3, -5.6],
  [-4.4, 0.95, -5.86],
  [-3.1, 0.8, -5.86],
  [-2.05, 1.3, -5.86],
  [-1.92, 3.2, -5.86],
  [-1.3, 3.72, -5.86],
  [0, 3.6, -5.86],
  [1.3, 3.72, -5.86],
  [2, 3.1, -5.86],
  [3.2, 2.65, -5.86],
  [4.4, 2.95, -5.86],
  [4.82, 2.6, -5.6],
  ...looping(
    [
      [-3.9, 1.8],
      [-1.5, 1.7],
      [0.8, 1.7],
      [2.8, 1.7],
      [4.6, 1.7],
    ],
    (z, y) => [4.88, y, z],
  ),
  [4.88, 2.6, 5.7],
];
function WallThread() {
  return (
    <mesh geometry={useBuilt(() => cord(THREAD, 0.011))}>
      <meshStandardMaterial color="#cf5a34" roughness={0.9} />
    </mesh>
  );
}
// Lettered by hand on the wall, facing whoever comes in.
function Title() {
  const line = { anchorY: "top", fontSize: 0.33 } as const;
  const seam = -0.2;
  return (
    <group position={[-3.36, 3.02, -5.89]}>
      <Text {...line} position={[0.62, 0, 0]} color={RED}>
        ENTRE
      </Text>
      <Text {...line} position={[0, -0.37, 0]} color={RED}>
        {"FIOS & TRAMAS"}
      </Text>
      <Text
        {...line}
        position={[seam, -0.76, 0]}
        fontSize={0.29}
        anchorX="right"
        color={INK}
      >
        TRANS
      </Text>
      <Text
        {...line}
        position={[seam, -0.76, 0]}
        fontSize={0.29}
        anchorX="left"
        color={RED}
      >
        GRESSÕES
      </Text>
      <Text {...line} position={[0.2, -1.11, 0]} color={INK}>
        DE
      </Text>
      <Text {...line} position={[0.2, -1.48, 0]} color={INK}>
        GÊNERO
      </Text>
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
// One for each text, in the same order: three facing the way in, the
// installation's by the entrance and the video's beside the projection.
const BOARDS: { position: Vector3; yaw: number; scale: number }[] = [
  { position: [2.36, 1.62, -5.88], yaw: 0, scale: 1 },
  { position: [3.35, 1.62, -5.88], yaw: 0, scale: 1 },
  { position: [4.34, 1.62, -5.88], yaw: 0, scale: 1 },
  { position: [-2.5, 1.62, 5.86], yaw: Math.PI, scale: 0.8 },
  { position: [4.84, 1.62, 4.6], yaw: -Math.PI / 2, scale: 0.8 },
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
            <meshStandardMaterial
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
        <meshStandardMaterial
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
    return [0, place.rest ? 1.68 : y + place.height / 2 + 0.24];
  // Pictures come in any proportion; beside them there is always room.
  if (!model) return [1.02 * place.frameScale + 0.3, y - 0.25];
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
        <meshStandardMaterial color={PINK_PAINT} roughness={0.7} />
      </mesh>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <mesh
            key={`${x}${z}`}
            position={[x * 0.14, height / 2 - 0.02, z * 0.14]}
          >
            <boxGeometry args={[0.04, height - 0.04, 0.04]} />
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
          color="#efb3a4"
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
  return (
    <group position={[x, 0, z]} rotation={[0, place.yaw, 0]}>
      <Stool position={[0, 0, 2.3]} height={0.75}>
        <mesh position={[0, 0.8, 0]}>
          <boxGeometry args={[0.28, 0.1, 0.24]} />
          <meshStandardMaterial color="#2b2a2e" roughness={0.5} />
        </mesh>
        <mesh position={[0.07, 0.8, -0.125]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.03, 16]} />
          <meshBasicMaterial color="#dff1ff" />
        </mesh>
      </Stool>
    </group>
  );
}
// The cloth with a face and the little table, by the far corner.
function DressingTable() {
  const cloth = useBuilt(() => hungCloth(0.68, 1.26));
  const shoe = "#b3182f";
  return (
    <group position={[-4.86, 0, -4.6]} rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={cloth} position={[0, 1.95, 0.04]}>
        <meshStandardMaterial
          color="#f09a86"
          side={THREE.DoubleSide}
          roughness={0.9}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[side * 0.13, 2.3, 0.075]}
          rotation={[0, 0, side * -0.08]}
          scale={[0.05, 0.02, 0.008]}
        >
          <sphereGeometry args={[1, 16, 10]} />
          <meshStandardMaterial color="#fff4f0" roughness={0.8} />
        </mesh>
      ))}
      {[0.8, 0.46, 0.14].map((y, i) => (
        <mesh key={y} position={[0, y, 0.24]}>
          <boxGeometry args={[i ? 0.6 : 0.78, 0.03, i ? 0.24 : 0.34]} />
          <meshStandardMaterial color={PINK_PAINT} roughness={0.7} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.31, 0.4, 0.24]}>
          <boxGeometry args={[0.04, 0.8, 0.12]} />
          <meshStandardMaterial color={PINK_PAINT} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[-0.12, 0.845, 0.24]}>
        <boxGeometry args={[0.34, 0.06, 0.2]} />
        <meshStandardMaterial color="#f3b6ab" roughness={0.9} />
      </mesh>
      <mesh position={[-0.18, 0.875, 0.24]} scale={[0.06, 0.045, 0.05]}>
        <sphereGeometry args={[1, 16, 10]} />
        <meshStandardMaterial color="#e8318f" roughness={0.6} />
      </mesh>
      {[0.16, 0.29].map((x) => (
        <group key={x} position={[x, 0.815, 0.25]}>
          <mesh position={[0, 0.03, 0.02]} scale={[0.045, 0.035, 0.075]}>
            <sphereGeometry args={[1, 14, 10]} />
            <meshStandardMaterial color={shoe} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.07, -0.02]}>
            <cylinderGeometry args={[0.04, 0.035, 0.08, 14, 1, true]} />
            <meshStandardMaterial
              color={shoe}
              side={THREE.DoubleSide}
              roughness={0.6}
            />
          </mesh>
        </group>
      ))}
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
          <Line key={i} points={points} color="#fff3f5" lineWidth={1} />
        ))}
      <mesh geometry={rope} position={[x, ground * 0.7 + 0.03, z]}>
        <meshStandardMaterial color="#d8b48c" roughness={1} />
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
  ground,
}: {
  place: ScenePlace;
  art: Artwork;
  inMuseum: boolean;
  ground: number;
}) {
  const model = art.type === "model";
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
  const [along, height] = labelPosition(place, model);
  return (
    <>
      {place.support === "stool" && model && place.rest && (
        <ClothedStool position={place.rest} />
      )}
      {place.support === "projector" && art.type === "video" && (
        <Projector place={place} />
      )}
      {label && (
        <group
          position={[x + Math.sign(x) * 0.02, height, z]}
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
    !place.spare && !works.some((w) => placeOf(scenography, w.title) === place);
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
      <DressingTable />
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

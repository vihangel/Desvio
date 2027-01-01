import type {
  ExhibitionRoom,
  RoomAmbience,
  RoomLight,
  Vector3,
} from "./entities";
import type { Presentation } from "./constants";
// The set of a room that recreates a real exhibition: where each work hung,
// the light, and the colours. What is built around them (bricks, curtains,
// threads) is drawn in src/gallery/scenery. Everything is in metres from the
// room's centre: z = 6 is the entrance, x = -5 the wall on the left.
export interface ScenePlace {
  // The work's title, or enough of it to recognise it.
  work: string;
  // Suggested positions this place answers for: pictures and 3D models.
  frame: string;
  object?: string;
  // Centre of the work, and where it faces (0 looks at the entrance).
  position: Vector3;
  yaw: number;
  // Real measures, and how much larger the work is shown: the smallest ones
  // would be hard to see from where people stand.
  width: number;
  height: number;
  enlarged: number;
  // How far a relief comes out of the wall, so that its back rests on it.
  depth?: number;
  // Size of a picture there, compared with the museum's standard frame.
  frameScale: number;
  // What stands with the work.
  support?: "stool" | "suspended" | "projector" | "plinth";
  // Where a 3D model rests; without it, the model hangs at `position`.
  rest?: Vector3;
  // Where threads hold a model from above, from where it rests.
  ties?: Vector3[];
  // Where its label goes, as photographed; under or beside the work if not said.
  // Beside a picture, on its right unless `side` is -1.
  label?: { at?: "beside" | "above"; side?: 1 | -1; question?: string };
  // Not a work of the exhibition: room for one more.
  spare?: boolean;
}
// A rectangle of floor, by its middle.
export interface FloorArea {
  x: number;
  z: number;
  width: number;
  depth: number;
}
// A part of the room behind a partition, and the points that lead out of it.
export interface Nook extends FloorArea {
  way: { x: number; z: number }[];
}
export interface Scenography {
  name: string;
  // In the order they are meant to be seen, which the guided visit follows.
  places: ScenePlace[];
  // The doorway at the far end is walled up: people leave where they came in.
  closedEnd?: boolean;
  // Walls built inside the room, and the corners they make.
  partitions: FloorArea[];
  nooks: Nook[];
  // Furniture people walk around.
  stands: FloorArea[];
  lights: RoomLight[];
  ambience: RoomAmbience;
}
const LEFT = Math.PI / 2;
const RIGHT = -Math.PI / 2;
const WALL = 4.8;
const BACK = -5.7;
const deg = (d: number) => (d * Math.PI) / 180;
const spot = (
  id: string,
  position: Vector3,
  target: Vector3,
  intensity: number,
  angle: number,
): RoomLight => ({
  id: `entre-fios-${id}`,
  kind: "spot",
  position,
  target,
  color: "#ffeef0",
  intensity,
  distance: 9,
  angle: deg(angle),
  penumbra: 0.7,
});
const glow = (id: string, z: number, intensity: number): RoomLight => ({
  id: `entre-fios-${id}`,
  kind: "point",
  position: [0, 3.4, z],
  color: "#ff7d9f",
  intensity,
  distance: 8,
});
// The wall in front of the way in, with the title of the exhibition: whoever is
// outside does not see the works. It leaves a passage on the left and, behind
// its other end, a dark corner for the video.
export const SCREEN = { left: -2.46, right: 1.96, z: 3.1, thick: 0.12 };
const RETURN = SCREEN.right - SCREEN.thick / 2;
// Low pink furniture where the figure with the corset stands.
export const PLINTH = { x: 1.4, z: -2.3, size: 1, height: 0.26 };
// "Entre Fios & Tramas: TRANSgressões de Gênero", by Linscker Marim, after the
// photographs of the 2024 exhibition. The artist drew this route for the
// museum: the title, a turn to the left and the works clockwise to the video.
const ENTRE_FIOS: Scenography = {
  name: "Entre Fios & Tramas",
  closedEnd: true,
  partitions: [
    {
      x: (SCREEN.left + SCREEN.right) / 2,
      z: SCREEN.z,
      width: SCREEN.right - SCREEN.left,
      depth: SCREEN.thick,
    },
    {
      x: RETURN,
      z: (SCREEN.z + 5.9) / 2,
      width: SCREEN.thick,
      depth: 5.9 - SCREEN.z,
    },
  ],
  nooks: [
    {
      x: (RETURN - 5) / 2,
      z: (SCREEN.z + 6) / 2,
      width: RETURN + 5,
      depth: 6 - SCREEN.z,
      way: [
        { x: -3.68, z: 4.2 },
        { x: -3.68, z: 2 },
      ],
    },
    {
      x: (RETURN + 5) / 2,
      z: (SCREEN.z + 6) / 2,
      width: 5 - RETURN,
      depth: 6 - SCREEN.z,
      way: [{ x: 3.4, z: 2.3 }],
    },
  ],
  stands: [
    { x: PLINTH.x, z: PLINTH.z, width: PLINTH.size, depth: PLINTH.size },
  ],
  places: [
    {
      // The museum's own panel about the exhibition, by the way in.
      work: "Entre Fios & Tramas",
      frame: "wall-left-2",
      position: [-WALL, 1.75, 4.6],
      yaw: LEFT,
      width: 1.02,
      height: 1.26,
      enlarged: 1,
      frameScale: 0.5,
    },
    {
      work: "A Neca da Boneca",
      frame: "wall-left-1",
      object: "pedestal-front",
      position: [0, 2.35, -0.35],
      yaw: 0,
      width: 1.82,
      height: 1.75,
      enlarged: 1,
      frameScale: 0.58,
      support: "suspended",
      // The doll lies in the air, two metres up, with its head on the left and
      // one hand reaching down. The threads hold its back: head, shoulders,
      // hips and knees, as tools/doll/build.py lists them.
      rest: [0, 1.7, -0.35],
      ties: [
        [-0.75, 1.07, 0.04],
        [-0.475, 1.04, 0.18],
        [-0.475, 1.04, -0.1],
        [-0.06, 0.79, 0.13],
        [-0.06, 0.79, -0.05],
        [0.523, 0.705, 0.13],
        [0.523, 0.75, -0.03],
      ],
      label: {
        question:
          "Ao reviver suas memórias, na sua infância, quais foram suas válvulas de escape para ser quem você realmente é?",
      },
    },
    {
      work: "Brincando de boNECA",
      frame: "wall-left-5",
      position: [-WALL, 1.7, 0.9],
      yaw: LEFT,
      width: 1,
      height: 0.6,
      enlarged: 1,
      // The standard frame shows a picture lying down 1.88 m wide.
      frameScale: 0.532,
      label: { at: "above" },
    },
    {
      work: "Olhar de Retorno",
      frame: "wall-left-4",
      object: "pedestal-5",
      position: [-WALL, 1.7, -2.1],
      yaw: LEFT,
      width: 0.33,
      height: 0.37,
      enlarged: 2,
      depth: 0.08,
      frameScale: 0.42,
      label: {
        question: "O que você vê, quando retorna o olhar para si?",
      },
    },
    {
      work: "Aquendada",
      frame: "wall-right-4",
      object: "pedestal-back",
      position: [-WALL, 1.7, -4.5],
      yaw: LEFT,
      width: 0.22,
      height: 0.6,
      enlarged: 1.5,
      frameScale: 0.42,
      support: "stool",
      rest: [-4.3, 0.46, -4.5],
      // On the lace, as tools/veil/build.py lists them, at the size shown here.
      ties: [
        [0.05, 0.85, 0.19],
        [-0.06, 0.87, 0.11],
        [0.02, 0.85, -0.14],
      ],
      label: {
        at: "above",
        // Away from the threads in the corner.
        side: -1,
        question: "Quem esconde, esconde de quem?",
      },
    },
    {
      work: "Retificada",
      frame: "wall-left-0",
      object: "pedestal-3",
      position: [-3, 1.7, BACK],
      yaw: 0,
      width: 0.24,
      height: 0.33,
      enlarged: 2,
      depth: 0.014,
      frameScale: 0.42,
      label: {
        question:
          "A sua existência é validada pela sociedade ao qual você está inserida?",
      },
    },
    {
      work: "TODAFEITAELAÉPERFEITA",
      frame: "wall-left-3",
      object: "pedestal-4",
      position: [-0.5, 1.7, BACK],
      yaw: 0,
      width: 0.2,
      height: 0.4,
      enlarged: 2,
      depth: 0.047,
      frameScale: 0.42,
      label: {
        question:
          "O desejo de mudança sobre o meu corpo parte de mim, ou de uma imposição do outro?",
      },
    },
    {
      // The artist, in the corset, standing on the pink furniture.
      work: "Além das Amarras",
      frame: "wall-right-1",
      object: "pedestal-2",
      position: [PLINTH.x, 1.35, PLINTH.z],
      yaw: 0,
      width: 0.96,
      height: 1.74,
      enlarged: 1,
      frameScale: 0.55,
      support: "plinth",
      rest: [PLINTH.x, PLINTH.height, PLINTH.z],
      label: {
        question:
          "Você é aquilo que você veste, ou o que você veste é aquilo que você é?",
      },
    },
    {
      work: "Anatomicamente Estigmatizada",
      frame: "wall-right-2",
      object: "pedestal-6",
      position: [WALL, 1.7, -2.6],
      yaw: RIGHT,
      width: 0.56,
      height: 0.52,
      enlarged: 1.5,
      depth: 0.128,
      frameScale: 0.45,
      label: {
        question: "Quais estigmas recaem sobre o seu corpo?",
      },
    },
    {
      work: "Balaio de Bubu",
      frame: "wall-right-3",
      object: "pedestal-7",
      position: [WALL, 1.7, -0.3],
      yaw: RIGHT,
      width: 0.3,
      height: 0.3,
      enlarged: 2,
      depth: 0.031,
      frameScale: 0.42,
      label: { question: "A quem se deve a redesignação?" },
    },
    {
      work: "Lugar livre",
      frame: "wall-right-5",
      object: "pedestal-8",
      position: [WALL, 1.7, -4.7],
      yaw: RIGHT,
      width: 0.5,
      height: 0.5,
      enlarged: 1,
      frameScale: 0.42,
      label: {},
      spare: true,
    },
    {
      // Projected behind the wall of the entrance, where the visit ends.
      work: "Emaranhados Psíquicos",
      frame: "wall-right-0",
      position: [3.4, 1.85, 5.7],
      yaw: Math.PI,
      width: 1.9,
      height: 1.36,
      enlarged: 1,
      frameScale: 0.9,
      support: "projector",
    },
  ],
  lights: [
    glow("fundo", -3.2, 14),
    spot("titulo", [-0.25, 3.7, 5.4], [-0.25, 1.9, 3.1], 24, 40),
    spot("esquerda", [-1.5, 3.6, -0.6], [-4.9, 1.5, -0.6], 34, 40),
    spot("parede-do-fundo", [-1.6, 3.6, -2.6], [-1.6, 1.6, -5.8], 32, 38),
    spot("direita", [1.7, 3.6, -1.2], [4.9, 1.5, -1.2], 32, 38),
    spot("neca", [0, 3.7, 2.6], [0, 1.9, -0.35], 24, 24),
    spot("espartilho", [1.4, 3.8, 0.6], [1.4, 1.1, -2.3], 26, 20),
  ],
  // The real floor was herringbone brick. The carpet is what the artist wanted
  // for it, to be walked barefoot, and could not be made at the time.
  ambience: {
    wallColor: "#f7d0d6",
    floorColor: "#ffb8d6",
    floor: "plush",
    ambient: 0.75,
  },
};
const BY_ROOM: Record<string, Scenography> = {
  "00000000-0000-4000-8000-000000000010": ENTRE_FIOS,
};
export const scenographyFor = (
  room: Pick<ExhibitionRoom, never> & { id?: string },
): Scenography | undefined => BY_ROOM[room.id ?? ""];
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toLowerCase();
export const placeOf = (scenography: Scenography, title: string) =>
  scenography.places.find((p) => plain(title).includes(plain(p.work)));
export const placeOfSlot = (
  scenography: Scenography | undefined,
  slotId: string,
) => scenography?.places.find((p) => p.frame === slotId || p.object === slotId);
// How a picture or a 3D model sits at a place.
export function mountAt(place: ScenePlace, model: boolean) {
  const size = model
    ? // Models are brought to 1.5 m on their longest side before scaling.
      Math.max(place.width, place.height) * (place.enlarged / 1.5)
    : place.frameScale;
  const [x, y, z] = place.position;
  // A model's position is its middle. The thread along the walls passes behind.
  const out = place.depth
    ? Math.max(0, (place.depth * place.enlarged) / 2 - 0.03)
    : 0.08;
  // Off the wall, towards where it faces.
  const hanging: Vector3 = [
    x + Math.sin(place.yaw) * out,
    y - (place.height * place.enlarged) / 2,
    z + (Math.abs(place.yaw) === LEFT ? 0 : Math.cos(place.yaw) * out),
  ];
  return {
    position: model ? (place.rest ?? hanging) : place.position,
    rotation: [0, place.yaw, 0] as Vector3,
    scale: [size, size, size] as Vector3,
    presentation: (model ? "floor" : "frame") as Presentation,
  };
}

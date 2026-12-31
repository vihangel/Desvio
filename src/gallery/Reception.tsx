import { useEffect, useMemo } from "react";
import { Text } from "@react-three/drei";
import {
  CALLS_STAND,
  RECEPTION,
  RECEPTION_SPACE,
  spaceAt,
  type FloorPlan,
} from "../domain/floorPlan";
import type { Artwork } from "../domain/entities";
import type { Signature } from "../domain/mural";
import { ABOUT_INTRO } from "../shared/aboutMuseum";
import FULL_MODEL from "../assets/recepcao.glb?url";
import LIGHT_MODEL from "../assets/recepcao.leve.glb?url";
import BakedSpace, { Daylight, forDevice, useBakedModel } from "./BakedSpace";
import { InSpace } from "./Frames";
import CallsPoster from "./CallsPoster";
import FrontWall, { type DeskView } from "./FrontWall";
import MuseumMap from "./MuseumMap";
import NowShowing from "./NowShowing";
import type { VisitorState } from "./types";
const MODEL = forDevice(FULL_MODEL, LIGHT_MODEL);
const FURNITURE = ["bench", "planter", "plants"];
const { left, right, front, back, corner, height } = RECEPTION_SPACE;
function ReceptionModel({
  plan,
  onShown,
}: {
  plan: FloorPlan;
  onShown?: () => void;
}) {
  const scene = useBakedModel(MODEL);
  const { hall, furniture } = useMemo(() => {
    const parts = (furnished: boolean) =>
      scene.children.filter((c) => FURNITURE.includes(c.name) === furnished);
    return { hall: parts(false), furniture: parts(true) };
  }, [scene]);
  useEffect(() => onShown?.(), [onShown]);
  return (
    <>
      <InSpace ids={[RECEPTION]}>
        {hall.map((part) => (
          <primitive key={part.name} object={part.clone()} />
        ))}
      </InSpace>
      {plan.furniture.map(({ x, z, shift }) => (
        // The same set also furnishes the places to rest.
        <InSpace
          key={`${shift.x}:${shift.z}`}
          ids={[spaceAt(plan, { x, z }).id]}
        >
          <group position={[shift.x, 0, shift.z]}>
            {furniture.map((part) => (
              <primitive key={part.name} object={part.clone()} />
            ))}
          </group>
        </InSpace>
      ))}
    </>
  );
}
useBakedModel.preload(MODEL);
// Daylight and a hint of garden outside the glass.
function Outside() {
  return (
    <>
      <Daylight
        position={[left - 1.6, 3, 13.3]}
        rotation={[0, Math.PI / 2, 0]}
        scale={[15, 7, 1]}
      />
      <Daylight position={[left - 1, 3, back + 0.05]} scale={[2, 7, 1]} />
      <Daylight
        // Close to the doors: the shop's room is right beside them.
        position={[0, 2, front + 0.05]}
        rotation={[0, Math.PI, 0]}
        scale={[5.3, 6, 1]}
      />
      <mesh
        position={[0, height + 0.88, back + 0.85]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[6.8, 1.7]} />
        <meshBasicMaterial color="#fffefa" toneMapped={false} />
      </mesh>
    </>
  );
}
// The plaque under the museum's name, with the opening of the "Sobre" page.
function AboutPlaque({ onOpen }: { onOpen?: () => void }) {
  return (
    <group
      position={[0, 1.635, back + 0.218]}
      onClick={(e) => {
        if (!onOpen || e.delta > 4) return;
        e.stopPropagation();
        onOpen();
      }}
    >
      <mesh visible={false}>
        <planeGeometry args={[4.7, 1.83]} />
      </mesh>
      <Text
        position={[-2.05, 0.6, 0]}
        anchorX="left"
        anchorY="top"
        fontSize={0.13}
        letterSpacing={0.12}
        color="#b3260f"
      >
        SOBRE O MUSEU
      </Text>
      <Text
        position={[-2.05, 0.28, 0]}
        anchorX="left"
        anchorY="top"
        fontSize={0.2}
        lineHeight={1.4}
        maxWidth={4.15}
        color="#1c1a18"
      >
        {ABOUT_INTRO}
      </Text>
    </group>
  );
}
// The museum's fixed entrance hall: name, "Sobre" and map. Artists and
// curators do not edit it; the map follows the rooms they create.
export default function Reception({
  plan,
  works,
  here,
  visitor,
  onGoTo,
  onAbout,
  signatures,
  onOpenDesk,
  settled,
  onShown,
}: {
  plan: FloorPlan;
  works: Artwork[];
  // The visitor is in this space.
  here: boolean;
  visitor: React.RefObject<VisitorState>;
  onGoTo: (space: string) => void;
  onAbout?: () => void;
  signatures: Signature[] | null;
  onOpenDesk?: (view: DeskView) => void;
  // Whatever is not the hall itself may come.
  settled: boolean;
  // The hall is on screen.
  onShown?: () => void;
}) {
  const wall = (corner + right) / 2;
  const first = plan.spaces
    .filter(({ id, room }) => room && works.some((w) => w.roomId === id))
    .sort((a, b) => a.room!.order - b.room!.order)
    .at(0);
  return (
    <>
      <BakedSpace plan={plan} id={RECEPTION} height={height}>
        <ReceptionModel plan={plan} onShown={onShown} />
      </BakedSpace>
      <InSpace ids={[RECEPTION]}>
        <Outside />
        <AboutPlaque onOpen={onAbout} />
        <FrontWall signatures={signatures} onOpen={onOpenDesk} />
        <group
          position={[wall, 0, back + wall - corner]}
          rotation={[0, -Math.PI / 4, 0]}
        >
          <MuseumMap plan={plan} visitor={visitor} onGoTo={onGoTo} />
        </group>
        <group position={[CALLS_STAND.x, 0, CALLS_STAND.z]}>
          <CallsPoster
            onOpen={onOpenDesk && (() => onOpenDesk({ kind: "calls" }))}
          />
        </group>
        {first && (
          // Facing the benches.
          <group
            position={[right - 0.04, 0, 14.6]}
            rotation={[0, -Math.PI / 2, 0]}
            scale={1.15}
          >
            <NowShowing
              space={first}
              works={works.filter((w) => w.roomId === first.id)}
              here={here}
              ready={settled}
              onGoTo={onGoTo}
            />
          </group>
        )}
      </InSpace>
    </>
  );
}

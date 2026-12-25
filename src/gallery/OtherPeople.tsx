import { useRef, useState } from "react";
import { Billboard, Html, Text } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  animalName,
  GESTURE_TIME,
  personColor,
  type Other,
  type Person,
} from "../domain/company";
import { seatAt, type FloorPlan } from "../domain/floorPlan";
import { prefersReducedMotion } from "../shared/motion";
import Figure, { SITTING_DROP, type Stride } from "./Figure";
import { turnTowards } from "./Walk";
const INK = "#2b2724";
const WALKING_SPEED = 3.2; // metres a second, as in Player
// Beyond this between two steps, they went somewhere through the menu.
const JUMP = 7;
export interface Company {
  // Who is in this space; the list only changes as they come and go.
  here: Person[];
  // Where each one is, read on every frame.
  others: React.RefObject<ReadonlyMap<string, Other>>;
  // What each one has just said, by person.
  speech?: ReadonlyMap<string, string>;
  // Those the visitor silenced: they are not seen waving either.
  muted?: ReadonlySet<string>;
}
function OtherPerson({
  person,
  others,
  said,
  muted,
  plan,
}: {
  person: Person;
  plan: FloorPlan;
  said?: string;
  muted: boolean;
  others: Company["others"];
}) {
  const { camera } = useThree();
  const body = useRef<THREE.Group>(null);
  const figure = useRef<THREE.Group>(null);
  const caption = useRef<THREE.Group>(null);
  const placed = useRef(false);
  const bubble = useRef<HTMLParagraphElement>(null);
  const stride = useRef<Stride>({
    travelled: 0,
    effort: 0,
    sitting: 0,
    waving: 0,
  });
  const [still] = useState(prefersReducedMotion);
  useFrame((_, frame) => {
    const target = others.current.get(person.id);
    if (!body.current || !figure.current || !target) return;
    const delta = Math.min(frame, 0.1);
    const { position } = body.current;
    const away = Math.hypot(target.x - position.x, target.z - position.z);
    const seat = seatAt(plan, target);
    // Sitting, only the head would follow the eyes.
    const heading = (seat?.yaw ?? target.yaw) + Math.PI;
    let walked = 0;
    if (!placed.current || away > JUMP) {
      position.set(target.x, 0, target.z);
      figure.current.rotation.y = heading;
      placed.current = true;
    } else {
      // Gets there about when the next step is due.
      const left = Math.max((target.until - Date.now()) / 1000, delta);
      const share = Math.min(1, delta / left);
      walked = away * share;
      position.x += (target.x - position.x) * share;
      position.z += (target.z - position.z) * share;
      figure.current.rotation.y = turnTowards(
        figure.current.rotation.y,
        heading,
        delta * 2,
      );
    }
    const { current } = stride;
    current.travelled += walked;
    current.effort = THREE.MathUtils.damp(
      current.effort,
      Math.min(1, walked / delta / WALKING_SPEED),
      8,
      delta,
    );
    current.sitting = THREE.MathUtils.damp(
      current.sitting ?? 0,
      seat && away < 0.3 ? 1 : 0,
      6,
      delta,
    );
    const waving =
      !muted && Date.now() - (target.wavedAt ?? -Infinity) < GESTURE_TIME;
    // With less animation, the hand is just up and then down again.
    current.waving = still
      ? Number(waving)
      : THREE.MathUtils.damp(current.waving ?? 0, Number(waving), 9, delta);
    current.beat = still ? 0 : (current.beat ?? 0) + delta * 10;
    if (caption.current)
      caption.current.position.y = -SITTING_DROP * current.sitting;
    // Never fills the visitor's view when they cross paths.
    body.current.visible =
      Math.hypot(
        camera.position.x - position.x,
        camera.position.z - position.z,
      ) > 0.9;
    if (bubble.current)
      bubble.current.style.visibility = body.current.visible
        ? "visible"
        : "hidden";
  });
  return (
    <group ref={body} visible={false}>
      <group ref={figure}>
        <Figure
          stride={stride}
          color={personColor(person)}
          scarf={INK}
          shadow={false}
        />
      </group>
      <group ref={caption}>
        <Billboard position={[0, 1.84, 0]}>
          <Text
            fontSize={0.13}
            color={INK}
            outlineWidth={0.03}
            outlineColor="#fffaf3"
          >
            {animalName(person)}
          </Text>
        </Billboard>
        {said && (
          <Html
            position={[0, 2, 0]}
            zIndexRange={[4, 0]}
            style={{ pointerEvents: "none" }}
          >
            <p ref={bubble} className="speech">
              {said}
            </p>
          </Html>
        )}
      </group>
    </group>
  );
}
// The other visitors in the same space.
export default function OtherPeople({
  here,
  others,
  speech,
  muted,
  plan,
}: Company & { plan: FloorPlan }) {
  return here.map((person) => (
    <OtherPerson
      key={person.id}
      person={person}
      others={others}
      plan={plan}
      said={speech?.get(person.id)}
      muted={!!muted?.has(person.id)}
    />
  ));
}

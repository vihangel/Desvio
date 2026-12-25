import { useState, type ReactNode } from "react";
import { Billboard, Text, useCursor } from "@react-three/drei";
import {
  FRONT_WALL,
  POSTCARD_DESK,
  SIGNATURE_BOARD,
  type WallSpot,
} from "../domain/frontWall";
import { boardSpots, signatureDate, type Signature } from "../domain/mural";
import { DONATION_BOX, SHOP_ITEMS, type ShopItem } from "../domain/shop";
const INK = "#1c1a18";
const RED = "#b3260f";
const PENS = ["#1c1a18", "#b3260f", "#14606a", "#8d1f52"];
// What to open from the front wall of the reception.
export type DeskView =
  | { kind: "shop"; item?: ShopItem }
  | { kind: "donate" }
  | { kind: "mural" }
  | { kind: "postcard" };
// Something of the model that opens a dialog, named when pointed at.
function Target({
  spot: { x, y, width, height, depth },
  name,
  onOpen,
}: {
  spot: WallSpot;
  name: string;
  onOpen?: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const active = hovered && !!onOpen;
  useCursor(active);
  return (
    <group
      position={[x, y, depth / 2]}
      onPointerOver={(e) => {
        e.stopPropagation();
        // Fingers do not hover: the label would stay after the touch.
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        // Dragging to look around is not a click.
        if (!onOpen || e.delta > 4) return;
        e.stopPropagation();
        onOpen();
      }}
    >
      <mesh visible={false}>
        <boxGeometry args={[width, height, depth]} />
      </mesh>
      {active && (
        <Billboard position={[0, height / 2 + 0.09, depth / 2 + 0.1]}>
          {/* Turned to the visitor, half of it would be inside the wall. */}
          <Text
            fontSize={0.1}
            renderOrder={1}
            material-depthTest={false}
            color={INK}
            outlineWidth={0.028}
            outlineColor="#fffaf3"
          >
            {name}
          </Text>
        </Billboard>
      )}
    </group>
  );
}
const Side = ({ x, children }: { x: number; children: ReactNode }) => (
  <group position={[x, 0, FRONT_WALL.z]} rotation={[0, Math.PI, 0]}>
    {children}
  </group>
);
const Heading = ({
  x,
  y,
  title,
  text,
}: {
  x: number;
  y: number;
  title: string;
  text: string;
}) => (
  <group position={[x, y, 0.01]}>
    <Text anchorX="left" anchorY="bottom" fontSize={0.34} color={INK}>
      {title}
    </Text>
    <Text
      position={[0.01, -0.08, 0]}
      anchorX="left"
      anchorY="top"
      fontSize={0.13}
      color="#4c453e"
    >
      {text}
    </Text>
  </group>
);
// The shop at one side of the glass doors; at the other, the names of who
// passed by and the desk where postcards are stamped.
export default function FrontWall({
  signatures,
  onOpen,
}: {
  // Null while the wall of names is not available.
  signatures: Signature[] | null;
  onOpen?: (view: DeskView) => void;
}) {
  const open = onOpen && ((view: DeskView) => () => onOpen(view));
  const { x, y, width, height } = SIGNATURE_BOARD;
  return (
    <>
      <Side x={FRONT_WALL.shop}>
        <Heading
          x={-3.28}
          y={3.45}
          title="Lojinha"
          text="Peças do museu e de artistas"
        />
        {SHOP_ITEMS.map((item) => (
          <Target
            key={item.id}
            spot={item.spot}
            name={item.name}
            onOpen={open?.({ kind: "shop", item })}
          />
        ))}
        <Target
          spot={DONATION_BOX}
          name="Apoie o museu"
          onOpen={open?.({ kind: "donate" })}
        />
        <Text
          position={[DONATION_BOX.x, 1.13, 0.463]}
          fontSize={0.055}
          color="#fff4e4"
        >
          DOAÇÕES
        </Text>
        <Text
          position={[2.22, 2.01, 0.066]}
          fontSize={0.062}
          lineHeight={1.4}
          maxWidth={0.6}
          textAlign="center"
          color="#4c453e"
        >
          Lugar reservado para uma obra original
        </Text>
      </Side>
      <Side x={FRONT_WALL.signatures}>
        <Heading
          x={-0.95}
          y={3.14}
          title="Quem passou por aqui"
          text="Deixe seu nome e o dia da visita"
        />
        <Target
          spot={SIGNATURE_BOARD}
          name="Assinar o mural"
          onOpen={signatures ? open?.({ kind: "mural" }) : undefined}
        />
        <group position={[x, y, 0.054]}>
          {boardSpots(signatures ?? [], {
            width: width - 0.2,
            height: height - 0.2,
          }).map((s) => (
            <group
              key={s.id}
              position={[s.x, s.y, 0]}
              rotation={[0, 0, s.turn]}
            >
              <Text
                anchorY="bottom"
                fontSize={s.name.length > 18 ? 0.055 : 0.085}
                maxWidth={0.72}
                textAlign="center"
                color={PENS[s.ink]}
              >
                {s.name}
              </Text>
              <Text
                position={[0, -0.02, 0]}
                anchorY="top"
                fontSize={0.042}
                color="#6b635a"
              >
                {signatureDate(s.at)}
              </Text>
            </group>
          ))}
          {!signatures?.length && (
            <Text fontSize={0.12} color="#6b635a">
              {signatures
                ? "O primeiro nome pode ser o seu."
                : "O mural abre em breve."}
            </Text>
          )}
        </group>
        <Target
          spot={POSTCARD_DESK}
          name="Mandar um cartão-postal"
          onOpen={open?.({ kind: "postcard" })}
        />
        <Text
          position={[POSTCARD_DESK.x, 2.2, 0.01]}
          fontSize={0.09}
          color={RED}
        >
          CARTÃO-POSTAL
        </Text>
      </Side>
    </>
  );
}

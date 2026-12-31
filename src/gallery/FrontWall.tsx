import { useCallback, useState, type ReactNode } from "react";
import { Billboard, Text, useCursor } from "@react-three/drei";
import {
  POSTCARD_DESK,
  SHOP_WALL,
  SIGNATURE_FIELD,
  SIGNATURE_NAMES,
  SIGNATURE_WALL,
  type WallSide,
  type WallSpot,
} from "../domain/frontWall";
import {
  boardGrid,
  boardSpots,
  signatureDate,
  type Signature,
} from "../domain/mural";
import { DONATION_PIX, pixCode } from "../domain/pix";
import { qrCode } from "../domain/qrCode";
import { DONATION_BOX, SHOP_ITEMS, type ShopItem } from "../domain/shop";
import { useWallCanvas } from "./wallCanvas";

const INK = "#1c1a18";
const PENS = ["#1c1a18", "#8f1d0b", "#0d4650", "#7a1445"];
// The handwriting each device already has.
const HAND =
  '"Bradley Hand", "Segoe Script", "Ink Free", "Dancing Script", cursive';

// What to open from the front wall of the reception.
export type DeskView =
  | { kind: "shop"; item?: ShopItem }
  | { kind: "donate" }
  | { kind: "mural" }
  | { kind: "postcard" }
  | { kind: "calls" };
// Something of the model that opens a dialog, named when pointed at.
function Target({
  spot: { x, y, width, height, depth, from = 0 },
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
      position={[x, y, from + depth / 2]}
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
const Side = ({
  wall: { x, z },
  children,
}: {
  wall: WallSide;
  children: ReactNode;
}) => (
  <group position={[x, 0, z]} rotation={[0, Math.PI, 0]}>
    {children}
  </group>
);

// The names, written straight on the wall.
function Names({ signatures }: { signatures: Signature[] | null }) {
  const { x, y, width, height } = SIGNATURE_NAMES;
  const draw = useCallback(
    (context: CanvasRenderingContext2D) => {
      context.textAlign = "center";
      const write = (text: string, size: number, room: number) => {
        // Letters are drawn at a size browsers handle well, and then reduced.
        context.save();
        context.font = `700 100px ${HAND}`;
        const fits = Math.min(
          size / 100,
          room / context.measureText(text).width,
        );
        context.scale(fits, fits);
        context.fillText(text, 0, 0);
        context.restore();
      };
      context.translate(width / 2, height / 2);
      if (!signatures?.length) {
        context.fillStyle = INK;
        write(
          signatures
            ? "O primeiro nome pode ser o seu."
            : "O mural abre em breve.",
          0.15,
          width * 0.9,
        );
        return;
      }
      const [columns, rows] = boardGrid(signatures.length);
      const size = Math.min(0.2, (height / rows) * 0.5);
      for (const s of boardSpots(signatures, { width, height })) {
        context.save();
        context.translate(s.x, -s.y);
        context.rotate(-s.turn);
        context.fillStyle = PENS[s.ink];
        write(s.name, size, (width / columns) * 0.88);
        context.translate(0, size * 0.62);
        context.scale(size / 100, size / 100);
        context.font = "500 42px Arial, sans-serif";
        context.fillText(signatureDate(s.at), 0, 0);
        context.restore();
      }
    },
    [signatures, width, height],
  );
  const texture = useWallCanvas(width, height, draw);
  return (
    <mesh position={[x, y, 0.006]}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

// The Pix code on the counter, beside the box.
const SIGN = { width: 0.24, height: 0.3 };
function drawPix(context: CanvasRenderingContext2D) {
  const { width, height } = SIGN;
  context.fillStyle = "#fffaf3";
  context.fillRect(0, 0, width, height);
  context.fillStyle = INK;
  const rows = qrCode(pixCode(DONATION_PIX));
  const side = 0.2 / rows.length;
  rows.forEach((row, y) =>
    row.forEach((dark, x) => {
      // A hair larger, so that no light shows between them.
      if (dark)
        context.fillRect(
          0.02 + x * side,
          0.02 + y * side,
          side * 1.04,
          side * 1.04,
        );
    }),
  );
  context.textAlign = "center";
  context.translate(width / 2, 0.268);
  context.scale(0.0003, 0.0003);
  context.font = "700 100px Arial, sans-serif";
  context.fillText("Apoie com Pix", 0, 0);
}
function PixSign() {
  const texture = useWallCanvas(SIGN.width, SIGN.height, drawPix, 2000);
  return (
    <group position={[2.36, 1.142, 0.36]} rotation={[-0.12, 0, 0]}>
      <mesh position={[0, 0, -0.006]}>
        <boxGeometry args={[SIGN.width + 0.012, SIGN.height + 0.012, 0.01]} />
        <meshBasicMaterial color="#c9bfb2" toneMapped={false} />
      </mesh>
      <mesh>
        <planeGeometry args={[SIGN.width, SIGN.height]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

// The shop, in a small room at one side of the glass doors; at the other, the
// names of who passed by and the desk where postcards are stamped. Their
// titles are part of the model.
export default function FrontWall({
  signatures,
  onOpen,
}: {
  // Null while the wall of names is not available.
  signatures: Signature[] | null;
  onOpen?: (view: DeskView) => void;
}) {
  const open = onOpen && ((view: DeskView) => () => onOpen(view));
  return (
    <>
      <Side wall={SHOP_WALL}>
        {SHOP_ITEMS.map((item) => (
          <Target
            key={item.id}
            spot={item.spot}
            name={item.name}
            onOpen={open?.({ kind: "shop", item })}
          />
        ))}
        <Target
          spot={{ ...DONATION_BOX, x: 2.64, width: 0.9 }}
          name="Apoie o museu"
          onOpen={open?.({ kind: "donate" })}
        />
        <PixSign />
        <Text
          position={[DONATION_BOX.x, 1.13, 0.463]}
          fontSize={0.055}
          color="#fff4e4"
        >
          DOAÇÕES
        </Text>
        <Text
          position={[2.22, 2.01, 0.016]}
          fontSize={0.055}
          lineHeight={1.4}
          maxWidth={0.6}
          textAlign="center"
          color="#4c453e"
        >
          Lugar reservado para uma obra original
        </Text>
      </Side>
      <Side wall={SIGNATURE_WALL}>
        <Target
          spot={SIGNATURE_FIELD}
          name="Deixar meu nome"
          onOpen={signatures ? open?.({ kind: "mural" }) : undefined}
        />
        <Names signatures={signatures} />
        <Target
          spot={POSTCARD_DESK}
          name="Mandar um cartão-postal"
          onOpen={open?.({ kind: "postcard" })}
        />
      </Side>
    </>
  );
}

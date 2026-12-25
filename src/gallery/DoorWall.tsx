import { DOOR_HEIGHT, DOOR_WIDTH } from "../domain/floorPlan";
import Wall from "./Wall";
// A wall along x with a doorway in the middle.
export default function DoorWall({
  x = 0,
  z,
  width = 10,
  height = 4,
  color,
}: {
  x?: number;
  z: number;
  width?: number;
  height?: number;
  color?: string;
}) {
  const side = (width - DOOR_WIDTH) / 2;
  const offset = (DOOR_WIDTH + side) / 2;
  const over = height - DOOR_HEIGHT;
  return (
    <>
      {[-offset, offset].map((dx) => (
        <Wall
          key={dx}
          x={x + dx}
          y={height / 2}
          z={z}
          w={side}
          h={height}
          d={0.08}
          color={color}
        />
      ))}
      <Wall
        x={x}
        y={DOOR_HEIGHT + over / 2}
        z={z}
        w={DOOR_WIDTH}
        h={over}
        d={0.08}
        color={color}
      />
    </>
  );
}

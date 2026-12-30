import Surface from "./Surface";
export default function Wall({
  x,
  y,
  z,
  w,
  h,
  d,
  color = "#ebe7df",
}: {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color?: string;
}) {
  return (
    <mesh position={[x, y, z]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <Surface color={color} roughness={0.93} />
    </mesh>
  );
}

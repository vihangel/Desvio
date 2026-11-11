import Wall from "./Wall";
// Doorways between rooms and the two end walls.
export default function Corridor({ roomCount }: { roomCount: number }) {
  return (
    <>
      {Array.from(
        { length: Math.max(0, roomCount - 1) },
        (_, i) => -6 - i * 12,
      ).map((z) => (
        <group key={z}>
          <Wall x={-3.35} y={2} z={z} w={3.3} h={4} d={0.22} />
          <Wall x={3.35} y={2} z={z} w={3.3} h={4} d={0.22} />
          <Wall x={0} y={3.55} z={z} w={3.4} h={0.9} d={0.22} />
        </group>
      ))}
      <Wall x={0} y={2} z={6} w={10} h={4} d={0.2} />
      <Wall x={0} y={2} z={6 - roomCount * 12} w={10} h={4} d={0.2} />
    </>
  );
}

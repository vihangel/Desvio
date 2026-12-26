import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  yarnLetters,
  yarnStrokes,
  type YarnLine,
} from "../src/gallery/scenery/yarnLetters";
const LINES: YarnLine[] = [
  { text: "ENTRE", height: 0.24, y: -0.24 },
  { text: "TRANSGRESSÕES", height: 0.22, y: -0.6, width: 2.1, other: [0, 5] },
];
describe("the title in yarn", () => {
  it("centres each line and spreads it to the width asked for", () => {
    for (const line of LINES) {
      const xs = yarnStrokes([line]).flatMap((s) => s.points.map(([x]) => x));
      const [left, right] = [Math.min(...xs), Math.max(...xs)];
      expect(left + right).toBeCloseTo(0, 1);
      if (line.width) expect(right - left).toBeCloseTo(line.width, 1);
    }
  });
  it("gives only the letters of TRANS the other pink", () => {
    const strokes = yarnStrokes(LINES);
    // T 2, R 3, A 3, N 3, S 1.
    expect(strokes.filter((s) => s.other)).toHaveLength(12);
    expect(yarnStrokes([LINES[0]]).some((s) => s.other)).toBe(false);
  });
  it("builds strands that rise from the wall, light enough for phones", () => {
    const { yarn, shadow } = yarnLetters(LINES, {
      main: "#9b1c31",
      other: "#e0527f",
    });
    for (const geometry of [yarn, shadow]) {
      const values = geometry.attributes.position.array;
      expect([...values].every(Number.isFinite)).toBe(true);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox!.min.z).toBeGreaterThan(0);
      expect(geometry.boundingBox!.max.z).toBeLessThan(0.02);
      expect(geometry.index!.count / 3).toBeLessThan(40000);
    }
    // Facing whoever looks at the wall.
    const [a, b, c] = [0, 1, 2].map((i) =>
      new THREE.Vector3().fromBufferAttribute(
        shadow.attributes.position,
        shadow.index!.getX(i),
      ),
    );
    expect(b.sub(a).cross(c.sub(a)).z).toBeGreaterThan(0);
  });
});

import { expect, it } from "vitest";
import { slideOpacity } from "../src/gallery/NowShowing";
it("shows every image of the reception's screen in turn", () => {
  const at = (t: number) => [0, 1, 2].map((i) => slideOpacity(t, i, 3));
  expect(at(3)).toEqual([1, 0, 0]);
  expect(at(9)).toEqual([0, 1, 0]);
  expect(at(15)).toEqual([0, 0, 1]);
  // Around again, passing from one to the next.
  expect(at(21)).toEqual([1, 0, 0]);
  const [first, , last] = at(18);
  expect(first).toBeCloseTo(0.5);
  expect(last).toBeCloseTo(0.5);
  // A single one never fades.
  expect(slideOpacity(5.9, 0, 1)).toBe(1);
});

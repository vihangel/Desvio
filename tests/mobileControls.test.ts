import { describe, expect, it } from "vitest";
import {
  readStick,
  settle,
  slowSpin,
  spinAfter,
} from "../src/gallery/mobileControls";
describe("the on-screen stick", () => {
  it("walks ahead without turning when the thumb is a little off", () => {
    const { forward, turn } = readStick(8, -40, 43);
    expect(forward).toBeGreaterThan(0.85);
    expect(Math.abs(turn)).toBe(0);
  });
  it("rests while the thumb is about the middle", () => {
    expect(readStick(4, 5, 43)).toMatchObject({ forward: 0 });
    expect(Math.abs(readStick(4, 5, 43).turn)).toBe(0);
  });
  it("turns on the spot when pushed to a side, the same both ways", () => {
    const right = readStick(43, 0, 43);
    expect(right.turn).toBeCloseTo(1);
    expect(right.forward).toBe(0);
    expect(readStick(-43, 0, 43).turn).toBeCloseTo(-1);
    expect(readStick(22, 0, 43).turn).toBeLessThan(0.2);
  });
  it("goes slower when pushed less", () => {
    const slow = readStick(0, -20, 43).forward;
    expect(slow).toBeGreaterThan(0.2);
    expect(slow).toBeLessThan(0.5);
    expect(readStick(0, -43, 43).forward).toBeCloseTo(1);
    expect(readStick(0, 43, 43).forward).toBeCloseTo(-1);
  });
  it("keeps the direction when the thumb goes past the edge", () => {
    const inside = readStick(12, -36, 43);
    const outside = readStick(60, -180, 43);
    expect(outside.x / outside.y).toBeCloseTo(inside.x / inside.y);
    expect(Math.hypot(outside.x, outside.y)).toBeCloseTo(1);
  });
});
describe("what goes on after the finger", () => {
  it("starts and stops softly, the same at any frame rate", () => {
    const run = (frames: number) => {
      let value = 0;
      for (let i = 0; i < frames; i++) value = settle(value, 1, 0.2 / frames);
      return value;
    };
    expect(run(4)).toBeCloseTo(run(12));
    expect(run(12)).toBeGreaterThan(0.85);
    expect(settle(0.001, 0, 0.016)).toBe(0);
  });
  it("glides only after a swipe, and soon rests", () => {
    expect(spinAfter(2, 200)).toBe(0);
    expect(spinAfter(2, 10)).toBe(2);
    expect(spinAfter(-50, 10)).toBeGreaterThan(-4);
    let speed = spinAfter(3, 10);
    let turned = 0;
    let time = 0;
    while (speed && time < 5) {
      turned += speed / 60;
      speed = slowSpin(speed, 1 / 60);
      time += 1 / 60;
    }
    expect(time).toBeLessThan(1.2);
    // Not even forty degrees.
    expect(turned).toBeLessThan(0.7);
  });
});

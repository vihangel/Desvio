// What the thumb asks for on the on-screen stick: walking ahead, back or to the
// sides. It never turns the view, which belongs to the other hand.
export const mobileInput = { forward: 0, side: 0 };
export const releaseStick = () => {
  mobileInput.forward = 0;
  mobileInput.side = 0;
};
// A thumb is never exactly still, nor exactly on an axis.
const SLACK = 0.14;
const SIDE_SLACK = 0.24;
const beyond = (value: number, slack: number) =>
  (Math.sign(value) * Math.max(0, Math.abs(value) - slack)) / (1 - slack);
// Reads a thumb `dx`, `dy` pixels away from the centre of a stick that moves
// `radius` pixels. `x` and `y` say where to draw the stick, from -1 to 1.
export function readStick(dx: number, dy: number, radius: number) {
  const reach = Math.max(1, Math.hypot(dx, dy) / radius);
  const x = dx / radius / reach;
  const y = dy / radius / reach;
  return {
    x,
    y,
    // Halfway there walks slowly.
    forward: -beyond(y, SLACK) || 0,
    side: beyond(x, SIDE_SLACK) || 0,
  };
}
// Follows what is asked in about a tenth of a second, at any frame rate.
export const settle = (from: number, to: number, delta: number) => {
  const next = to + (from - to) * Math.exp(-delta * 11);
  return Math.abs(next - to) < 0.002 ? to : next;
};
// Looking around with a finger: radians for each pixel, faster sideways, where
// there is a whole turn to make. The view keeps going a little when let go.
export const TOUCH_LOOK = { yaw: 0.0056, pitch: 0.004 };
const FASTEST_SPIN = 3.2; // radians per second
const STILL = 90; // milliseconds without moving, and the finger had stopped
export const spinAfter = (speed: number, sinceMoved: number) =>
  sinceMoved > STILL
    ? 0
    : Math.max(-FASTEST_SPIN, Math.min(FASTEST_SPIN, speed));
export const slowSpin = (speed: number, delta: number) => {
  const next = speed * Math.exp(-delta * 5);
  return Math.abs(next) < 0.02 ? 0 : next;
};

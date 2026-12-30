// Watches how fast the museum is drawn while the visitor moves, and says when to
// ask less of the device: first fewer pixels, then the light museum.
const WINDOW = 45; // frames
const SLOW = 1 / 27;
export const LOWEST = 0.7;
export type Relief = "pixels" | "light";
export class Pace {
  private frames = 0;
  private time = 0;
  private slowWindows = 0;
  // Returns what to give up, if anything, after one more frame.
  frame(delta: number, sharpness: number, light: boolean): Relief | null {
    // The page was away, or something was being loaded: not the drawing.
    if (delta > 0.4) return null;
    this.frames++;
    this.time += delta;
    if (this.frames < WINDOW) return null;
    const slow = this.time / this.frames > SLOW;
    this.frames = this.time = 0;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    // Once may be chance.
    if (this.slowWindows < 2) return null;
    this.slowWindows = 0;
    if (sharpness > 1) return "pixels";
    if (!light) return "light";
    return sharpness > LOWEST ? "pixels" : null;
  }
}
export const fewerPixels = (sharpness: number) =>
  Math.max(sharpness > 1 ? 1 : LOWEST, sharpness * 0.8);

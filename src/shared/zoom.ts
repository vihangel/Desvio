// How a picture is seen inside its frame: how much larger, and how far its
// middle is from the frame's, in pixels.
export interface ZoomView {
  scale: number;
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}
export const WHOLE: ZoomView = { scale: 1, x: 0, y: 0 };
export const MAX_ZOOM = 6;
const within = (n: number, limit: number) =>
  Math.min(limit, Math.max(-limit, n)) || 0;
// The picture never leaves its frame.
export function pan(view: ZoomView, dx: number, dy: number, frame: Size) {
  const room = (view.scale - 1) / 2;
  return {
    scale: view.scale,
    x: within(view.x + dx, frame.width * room),
    y: within(view.y + dy, frame.height * room),
  };
}
// Zooms keeping still what is under `x`, `y`, measured from the frame's middle.
export function zoomAt(
  view: ZoomView,
  factor: number,
  frame: Size,
  x = 0,
  y = 0,
): ZoomView {
  const scale = Math.min(MAX_ZOOM, Math.max(1, view.scale * factor));
  const ratio = scale / view.scale;
  return pan(
    { scale, x: x - (x - view.x) * ratio, y: y - (y - view.y) * ratio },
    0,
    0,
    frame,
  );
}
// How much each turn of the wheel zooms. Pinching a trackpad arrives as a wheel
// with ctrl, in much smaller steps.
export const wheelFactor = (e: { deltaY: number; ctrlKey: boolean }) =>
  Math.exp(-within(e.deltaY, 120) * (e.ctrlKey ? 0.01 : 0.002));
// What the buttons and the keyboard ask of whatever is on show.
export interface ViewerHandle {
  zoom(factor: number): void;
  // One step to a side: turns a model, slides a picture.
  move(right: number, down: number): void;
}

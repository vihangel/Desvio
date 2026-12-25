import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Artwork } from "../src/domain/entities";
import { mountAt, scenographyFor } from "../src/domain/scenography";
import { facing, wholeDistance } from "../src/gallery/ModelViewer";
import ArtworkVisual from "../src/shared/ArtworkVisual";
import {
  MAX_ZOOM,
  pan,
  wheelFactor,
  WHOLE,
  zoomAt,
  type ZoomView,
} from "../src/shared/zoom";
const frame = { width: 400, height: 300 };
describe("a picture seen up close", () => {
  it("keeps still what is under the finger", () => {
    const under = (v: ZoomView, x: number, y: number) => [
      (x - v.x) / v.scale,
      (y - v.y) / v.scale,
    ];
    const once = zoomAt(WHOLE, 2, frame, 80, -40);
    expect(under(once, 80, -40)).toEqual([80, -40]);
    const twice = zoomAt(once, 1.5, frame, -30, 20);
    const before = under(once, -30, 20);
    under(twice, -30, 20).forEach((n, i) => expect(n).toBeCloseTo(before[i]));
  });
  it("never leaves its frame, and comes back whole", () => {
    const near = zoomAt(WHOLE, 2, frame);
    expect(pan(near, 9999, -9999, frame)).toEqual({
      scale: 2,
      x: 200,
      y: -150,
    });
    expect(zoomAt(WHOLE, 100, frame).scale).toBe(MAX_ZOOM);
    const back = zoomAt(pan(near, 9999, 9999, frame), 0.1, frame, 50, 50);
    expect(back).toEqual(WHOLE);
    expect(pan(WHOLE, 50, 50, frame)).toEqual(WHOLE);
  });
  it("zooms in as the wheel goes up", () => {
    const turn = (deltaY: number, ctrlKey = false) =>
      wheelFactor({ deltaY, ctrlKey });
    expect(turn(-100)).toBeGreaterThan(1);
    expect(turn(100)).toBeLessThan(1);
    expect(turn(-10, true)).toBeGreaterThan(turn(-10));
    expect(turn(-9999)).toBe(turn(-120));
  });
});
describe("a model by itself", () => {
  it("is first seen from the front, wherever it hangs", () => {
    const { places } = scenographyFor({
      id: "00000000-0000-4000-8000-000000000010",
    })!;
    for (const place of places) {
      const { rotation } = mountAt(place, true);
      const turned = facing(rotation) - rotation[1];
      expect(Math.cos(turned)).toBeCloseTo(1);
    }
    // Stood up from lying down: there is no wall to tell its front.
    expect(facing([-Math.PI / 2, 0, 0])).toBe(0);
  });
  it("fits narrow views too", () => {
    expect(wholeDistance(0.5)).toBeCloseTo(wholeDistance(1) * 2);
    expect(wholeDistance(3)).toBe(wholeDistance(1));
  });
});
it("offers the same tools for pictures and models", () => {
  const work = {
    title: "Obra",
    alt: "Relevo rosa.",
    placement: { rotation: [0, 0, 0] },
  } as unknown as Artwork;
  const show = (more: Partial<Artwork>) =>
    renderToStaticMarkup(
      <ArtworkVisual
        work={{ ...work, ...more }}
        expanded={false}
        onExpand={() => {}}
      />,
    );
  const model = show({ modelUrl: "/obra.glb" });
  const picture = show({ image: "/obra.png" });
  for (const html of [model, picture])
    for (const label of ["Afastar", "Aproximar", "Ver a obra grande"])
      expect(html).toContain(label);
  expect(model).toContain("Arraste para girar");
  expect(model).toContain("Relevo rosa.");
  expect(picture).toContain('alt="Relevo rosa."');
  expect(show({})).not.toContain("Aproximar");
});

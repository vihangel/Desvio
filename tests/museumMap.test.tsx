import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { floorPlan, RECEPTION } from "../src/domain/floorPlan";
import MapPanel from "../src/features/visit/MapPanel";
import { createSeed } from "../src/infrastructure/local/seed";
const { rooms } = createSeed().published;
const render = (here: string, list = rooms) =>
  renderToStaticMarkup(
    <MapPanel
      plan={floorPlan(list)}
      here={here}
      visitor={{ current: { x: 0, z: 0, yaw: 0 } }}
      open
      onToggle={() => {}}
      onGoTo={() => {}}
    >
      Mapa
    </MapPanel>,
  );
it("lists every place and says where the visitor is", () => {
  const html = render(rooms[1].id);
  expect(html).toContain(`Você está aqui: <b>${rooms[1].name}</b>`);
  for (const room of rooms)
    expect(html).toContain(`${room.order + 1} · ${room.name}`);
  expect(html.match(/aria-current="location"/g)).toHaveLength(1);
  // The drawing repeats the list, so screen readers skip it.
  expect(html).toMatch(/<svg aria-hidden="true"/);
});
it("follows the rooms created in the admin", () => {
  const created = { ...rooms[0], id: "new-room", name: "Sala nova", order: 3 };
  const before = render(RECEPTION);
  const after = render(RECEPTION, [...rooms, created]);
  expect(before).not.toContain("Sala nova");
  expect(after).toContain("4 · Sala nova");
  // An odd number of rooms leaves a lounge too.
  expect(before.match(/<text/g)).toHaveLength(rooms.length + 2);
  expect(before).toContain("B · Biblioteca");
  expect(before).toContain("M · Memória");
  expect(before).not.toContain("Convívio");
  expect(after.match(/<text/g)).toHaveLength(rooms.length + 4);
  expect(after).toContain("C · Convívio");
  expect(after).toContain("B · Biblioteca");
});

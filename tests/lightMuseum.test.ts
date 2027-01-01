import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  arrivalSpot,
  canStand,
  DOOR_WIDTH,
  floorPlan,
  LIBRARY,
  MEMORY,
  RECEPTION,
  spaceAt,
  spaceById,
} from "../src/domain/floorPlan";
import {
  distanceToSpace,
  halfView,
  spacesInSight,
} from "../src/domain/sightlines";
import { lightAddress } from "../src/gallery/ImportedGLB";
import { fewerPixels, LOWEST, Pace } from "../src/gallery/pace";
import { takeTurn } from "../src/gallery/turns";
import { createSeed } from "../src/infrastructure/local/seed";
import { seemsWeak } from "../src/shared/quality";
const plan = floorPlan(createSeed().published.rooms);
const [first, second] = plan.spaces.filter((s) => s.room);
const half = Math.PI / 6;
const from = (id: string) => arrivalSpot(spaceById(plan, id));
describe("what is in sight", () => {
  it("shows the rooms through the reception's doors, and not behind one's back", () => {
    const ahead = spacesInSight(plan, { ...from(RECEPTION), yaw: 0, half });
    expect(ahead).toContain(first.id);
    expect(ahead).toContain(second.id);
    const back = { ...from(RECEPTION), yaw: Math.PI, half };
    expect([...spacesInSight(plan, back)]).toEqual([RECEPTION]);
  });
  it("tells left from right", () => {
    const { z } = from(RECEPTION);
    const door = plan.doors.find((d) => d.between.includes(first.id))!;
    const yaw = Math.atan2(0 - door.x, z - door.z);
    const narrow = { x: 0, z, half: 0.05 };
    expect(spacesInSight(plan, { ...narrow, yaw })).toContain(first.id);
    expect(spacesInSight(plan, { ...narrow, yaw: -yaw })).not.toContain(
      first.id,
    );
  });
  it("sees through one doorway after the other only when they line up", () => {
    const open = plan.spaces.find(
      (s) =>
        plan.doors.some(
          (d) => d.between.includes(s.id) && d.between.includes(LIBRARY),
        ) && s.kind !== "memory",
    )!;
    const view = { x: open.x, z: open.z + 5, yaw: 0, half };
    const seen = spacesInSight(plan, view);
    expect(seen).toContain(LIBRARY);
    expect(seen).toContain(MEMORY);
    // Along the wall, the door shows the library but not what is past it.
    const aside = {
      x: open.x - Math.sign(open.x) * 4.4,
      z: open.z - 5,
      yaw: (-Math.PI / 2) * Math.sign(open.x) * -1,
      half,
    };
    expect(spacesInSight(plan, aside)).not.toContain(MEMORY);
  });
  it("hides nothing from someone in a doorway or seeing all around", () => {
    for (const door of plan.doors) {
      const seen = spacesInSight(plan, {
        x: door.x,
        z: door.z,
        yaw: Math.PI / 2,
        half,
      });
      for (const id of door.between) expect(seen).toContain(id);
      const all = spacesInSight(plan, {
        x: door.x,
        z: door.z + 3,
        yaw: 2,
        half: Math.PI,
      });
      for (const id of door.between) expect(all).toContain(id);
    }
  });
  it("shuts the doorways of walled up rooms on the side that sees them", () => {
    const at = (d: { x: number; z: number }) => `${d.x}:${d.z}`;
    expect(plan.closedDoors.length).toBeGreaterThan(0);
    for (const door of plan.closedDoors) {
      const [room, next] = door.between;
      expect(spaceById(plan, room).room).toBeTruthy();
      expect(plan.doors.map(at)).not.toContain(at(door));
      // Right in front of it, from the other side.
      const view = { x: door.x, z: door.z - 3, yaw: Math.PI, half };
      const seen = spacesInSight(plan, view);
      expect(seen).toContain(next);
      expect(seen).not.toContain(room);
    }
  });
  it("never hides a space that a straight look reaches", () => {
    // Follows many looks until a wall, whatever the point and the direction.
    const through = (
      a: { x: number; z: number },
      b: { x: number; z: number },
    ) => {
      const [was, is] = [spaceAt(plan, a).id, spaceAt(plan, b).id];
      return (
        was === is ||
        plan.doors.some(
          (d) =>
            d.between.includes(was) &&
            d.between.includes(is) &&
            Math.abs(d.x - b.x) < DOOR_WIDTH / 2,
        )
      );
    };
    let random = 7;
    const next = () => (random = (random * 16807) % 2147483647) / 2147483647;
    let beyond = 0;
    const hidden: string[] = [];
    for (let n = 0; n < 400; n++) {
      const space = plan.spaces[Math.floor(next() * plan.spaces.length)];
      const eye = {
        x: space.x + (next() - 0.5) * (space.width - 1),
        z: space.z + (next() - 0.5) * (space.depth - 1),
      };
      if (!canStand(plan, eye)) continue;
      const yaw = (next() - 0.5) * 9;
      const seen = spacesInSight(plan, { ...eye, yaw, half });
      for (const turn of [-0.95, -0.5, 0, 0.5, 0.95]) {
        const angle = yaw + turn * half;
        let at = eye;
        for (let step = 0; step < 450; step++) {
          const to = {
            x: at.x - Math.sin(angle) * 0.1,
            z: at.z - Math.cos(angle) * 0.1,
          };
          if (!through(at, to)) break;
          at = to;
          const { id } = spaceAt(plan, at);
          if (id !== spaceAt(plan, eye).id) beyond++;
          if (!seen.has(id))
            hidden.push(`${id} from ${eye.x},${eye.z} at ${angle}`);
        }
      }
    }
    expect(hidden).toEqual([]);
    expect(beyond).toBeGreaterThan(500);
    // Thousands of looks: a busy computer needs more than the usual 5 s.
  }, 30_000);
  it("widens the view of whoever looks up or down", () => {
    const fov = Math.PI / 3;
    expect(halfView(fov, 0.5, 0)).toBeCloseTo(
      Math.atan(Math.tan(fov / 2) * 0.5),
    );
    expect(halfView(fov, 0.5, 0.6)).toBeGreaterThan(halfView(fov, 0.5, 0));
    expect(halfView(fov, 0.5, 1.2)).toBe(Math.PI);
  });
  it("measures how far a room is from its door", () => {
    const door = plan.doors.find((d) => d.between.includes(first.id))!;
    expect(distanceToSpace(plan, first.id, first)).toBe(0);
    expect(
      distanceToSpace(plan, first.id, { x: door.x, z: door.z + 4 }),
    ).toBeCloseTo(4);
  });
});
describe("asking less of the device", () => {
  it("guesses only from phones that tell what they have", () => {
    expect(seemsWeak({ touch: true, memory: 2, cores: 8 })).toBe(true);
    expect(seemsWeak({ touch: true, memory: 4, cores: 4 })).toBe(true);
    expect(seemsWeak({ touch: true, memory: 8, cores: 8 })).toBe(false);
    expect(seemsWeak({ touch: true, cores: 2 })).toBe(false);
    expect(seemsWeak({ touch: true, savesData: true })).toBe(true);
    expect(seemsWeak({ touch: false, memory: 2, cores: 2 })).toBe(false);
  });
  const run = (pace: Pace, delta: number, sharpness: number, light: boolean) =>
    Array.from({ length: 90 }, () => pace.frame(delta, sharpness, light)).find(
      Boolean,
    ) ?? null;
  it("gives up pixels first, then details, and never below a limit", () => {
    const slow = 1 / 15;
    expect(run(new Pace(), slow, 1.5, false)).toBe("pixels");
    expect(run(new Pace(), slow, 1, false)).toBe("light");
    expect(run(new Pace(), slow, 1, true)).toBe("pixels");
    expect(run(new Pace(), slow, LOWEST, true)).toBeNull();
    expect(fewerPixels(1.5)).toBeCloseTo(1.2);
    expect(fewerPixels(1.1)).toBe(1);
    expect(fewerPixels(0.75)).toBe(LOWEST);
  });
  it("leaves alone those that keep up, and forgives a hiccup", () => {
    expect(run(new Pace(), 1 / 40, 1.5, false)).toBeNull();
    const pace = new Pace();
    for (let i = 0; i < 45; i++) pace.frame(1 / 15, 1.5, false);
    expect(run(pace, 1 / 60, 1.5, false)).toBeNull();
    // Coming back from another tab.
    expect(run(new Pace(), 3, 1.5, false)).toBeNull();
  });
});
describe("loading in parts", () => {
  it("runs a job at a time, in order, even when one fails", async () => {
    const log: string[] = [];
    let finish = () => {};
    const first = new Promise<void>((_, reject) => {
      finish = () => reject(new Error("lost"));
    });
    takeTurn(() => (log.push("a"), first), 1);
    const giveUp = takeTurn(async () => log.push("b"), 1);
    takeTurn(async () => log.push("c"), 1);
    expect(log).toEqual(["a"]);
    giveUp();
    finish();
    await vi.waitFor(() => expect(log).toEqual(["a", "c"]));
  });
  it("has a lighter copy of every model of the site", () => {
    for (const folder of ["src/assets", "public/art/linscker"])
      for (const name of readdirSync(folder)) {
        if (!name.endsWith(".glb") || name.endsWith(".leve.glb")) continue;
        const light = `${folder}/${name.replace(".glb", ".leve.glb")}`;
        expect(existsSync(light), light).toBe(true);
        expect(statSync(light).size).toBeLessThan(
          statSync(`${folder}/${name}`).size * 0.65,
        );
      }
    expect(lightAddress("/art/linscker/retificada.glb")).toBe(
      "/art/linscker/retificada.leve.glb",
    );
    expect(lightAddress("https://example.test/a.glb")).toBeNull();
  });
});

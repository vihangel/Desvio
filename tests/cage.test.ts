import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cageIn } from "../src/domain/cage";
import type { CollectionSnapshot } from "../src/domain/entities";
import {
  arrivalSpot,
  arrivalYaw,
  canStand,
  cages,
  DOOR_WIDTH,
  floorPlan,
  roomSpace,
  scatteredArrival,
} from "../src/domain/floorPlan";
import { roomAmbience, roomLights } from "../src/domain/lighting";
import { scenographyFor } from "../src/domain/scenography";
import { roomSlots } from "../src/domain/slots";
import { validateRoomScene } from "../src/domain/validation";
import { loopFirst, standFigure } from "../src/gallery/scenery/AnimatedFigure";
import { cageGeometry } from "../src/gallery/scenery/cageGeometry";
import { fixedObstacles, planPath } from "../src/gallery/walkPath";
import { createSeed, seedId } from "../src/infrastructure/local/seed";
import { createTestDatabase } from "./helpers/postgres";
const ROOM = seedId(12);
const { rooms } = createSeed().draft;
const room = rooms.find((r) => r.id === ROOM)!;
const cage = cageIn(room)!;
const plan = floorPlan(rooms);
const space = roomSpace(plan, ROOM)!;
const middle = { x: space.x + cage.x, z: space.z + cage.z };
describe("the cage", () => {
  it("is only in its room, which does not get the set of the exhibition", () => {
    expect(scenographyFor(room)).toBeUndefined();
    expect(rooms.filter((r) => cageIn(r)).map((r) => r.id)).toEqual([ROOM]);
    expect(cages(plan.spaces)).toHaveLength(1);
  });
  it("starts with a light the room editor accepts, and gives way to a saved one", () => {
    expect(() =>
      validateRoomScene({
        ...room,
        lights: roomLights(room),
        ambience: roomAmbience(room),
      }),
    ).not.toThrow();
    expect(roomLights({ ...room, lights: [] })).toEqual([]);
  });
  it("keeps people out, and leaves the way between the doors free", () => {
    for (let angle = 0; angle < 6.3; angle += 0.2)
      for (const r of [0, 0.5, 1, 1.3])
        expect(
          canStand(plan, {
            x: middle.x + Math.cos(angle) * r,
            z: middle.z + Math.sin(angle) * r,
          }),
        ).toBe(false);
    for (const aside of [-0.7, 0, 0.7])
      for (let z = space.z - 6; z <= space.z + 6; z += 0.1)
        expect(canStand(plan, { x: space.x + aside, z }), `${aside} ${z}`).toBe(
          true,
        );
    expect(0.7).toBeLessThan(DOOR_WIDTH / 2);
    // All the way around it too.
    for (let angle = 0; angle < 6.3; angle += 0.1)
      expect(
        canStand(plan, {
          x: middle.x + Math.cos(angle) * 1.6,
          z: middle.z + Math.sin(angle) * 1.6,
        }),
      ).toBe(true);
  });
  it("is never where people arrive", () => {
    expect(canStand(plan, arrivalSpot(space))).toBe(true);
    for (const n of [0, 0.25, 0.5, 0.75, 1])
      expect(
        canStand(
          plan,
          scatteredArrival(plan, space, () => n),
        ),
      ).toBe(true);
  });
  it("is what people see on arriving, and only in its room", () => {
    for (const n of [0, 0.5, 1]) {
      const from = scatteredArrival(plan, space, () => n);
      const yaw = arrivalYaw(space, from);
      const away = Math.hypot(middle.x - from.x, middle.z - from.z);
      expect(from.x - Math.sin(yaw) * away).toBeCloseTo(middle.x);
      expect(from.z - Math.cos(yaw) * away).toBeCloseTo(middle.z);
    }
    for (const other of plan.spaces.filter((s) => s.id !== ROOM))
      expect(arrivalYaw(other, arrivalSpot(other))).toBe(0);
  });
  it("is walked around, not through", () => {
    const path = planPath(
      plan,
      { x: middle.x, z: middle.z + 3 },
      { x: middle.x, z: middle.z - 3 },
      fixedObstacles(plan),
    );
    expect(path).toHaveLength(3);
    for (let i = 1; i < path.length; i++)
      for (let t = 0; t <= 1; t += 0.05)
        expect(
          canStand(plan, {
            x: path[i - 1].x + (path[i].x - path[i - 1].x) * t,
            z: path[i - 1].z + (path[i].z - path[i - 1].z) * t,
          }),
        ).toBe(true);
  });
  it("leaves the places for 3D works of its room free", () => {
    for (const slot of roomSlots(room).filter((s) => s.type === "model")) {
      const [x, , z] = slot.position;
      const away = Math.hypot(x - cage.x, z + room.order * 12 - cage.z);
      expect(away, slot.id).toBeGreaterThan(cage.radius + 0.7);
    }
  });
  it("has room for a person, under the ceiling, in one light piece", () => {
    expect(cage.shoulder - cage.floor).toBeGreaterThan(1.8);
    const geometry = cageGeometry(cage);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(min.y).toBeCloseTo(0);
    expect(max.y).toBeLessThanOrEqual(4);
    expect(geometry.index!.count / 3).toBeLessThan(20_000);
  });
});
describe("the figure in the cage", () => {
  // A column with two bones, 3 m tall and off its centre, that bends.
  const model = () => {
    const geometry = new THREE.BoxGeometry(0.4, 3, 0.4, 1, 6, 1).translate(
      5,
      1.5,
      0,
    );
    const { count } = geometry.attributes.position;
    const bones: number[] = [];
    const weights: number[] = [];
    for (let i = 0; i < count; i++) {
      bones.push(geometry.attributes.position.getY(i) > 1.5 ? 1 : 0, 0, 0, 0);
      weights.push(1, 0, 0, 0);
    }
    geometry.setAttribute(
      "skinIndex",
      new THREE.Uint16BufferAttribute(bones, 4),
    );
    geometry.setAttribute(
      "skinWeight",
      new THREE.Float32BufferAttribute(weights, 4),
    );
    const root = new THREE.Bone();
    root.position.x = 5;
    const spine = new THREE.Bone();
    spine.name = "spine";
    spine.position.y = 1.5;
    root.add(spine);
    const mesh = new THREE.SkinnedMesh(
      geometry,
      new THREE.MeshStandardMaterial(),
    );
    mesh.add(root);
    const scene = new THREE.Group();
    scene.add(mesh);
    scene.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton([root, spine]));
    const clip = new THREE.AnimationClip("bend", 2, [
      new THREE.NumberKeyframeTrack("spine.rotation[z]", [0, 1, 2], [0, 1, 0]),
    ]);
    return { scene, clip };
  };
  it("stands on its feet, at the size of a person, with bones of its own", () => {
    const { scene } = model();
    const { standing } = standFigure(scene, 1.75);
    standing.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(standing);
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(1.75);
    expect(box.getCenter(new THREE.Vector3()).x).toBeCloseTo(0);
    expect(standing.getObjectByName("spine")).not.toBe(
      scene.getObjectByName("spine"),
    );
  });
  it("moves its bones over and over, and holds still without an animation", () => {
    const { scene, clip } = model();
    const { figure } = standFigure(scene, 1.75);
    const spine = figure.getObjectByName("spine")!;
    const mixer = loopFirst(figure, [clip]);
    expect(spine.rotation.z).toBeCloseTo(0);
    mixer.update(1);
    expect(spine.rotation.z).toBeCloseTo(1);
    mixer.update(2);
    expect(spine.rotation.z).toBeCloseTo(1);
    expect(() => loopFirst(figure, []).update(1)).not.toThrow();
  });
});
describe("the script that empties the room", () => {
  const curator = "10000000-0000-4000-8000-000000000001";
  const WORK = seedId(104);
  type State = {
    draft: CollectionSnapshot;
    published: CollectionSnapshot;
    revision: number;
  };
  let db: PGlite;
  const load = async () =>
    (
      await db.query<{ state: State }>(
        "select public.desvio_load_collection() state",
      )
    ).rows[0].state;
  const asCurator = async () => {
    await db.exec("reset role; set role authenticated;");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      curator,
    ]);
  };
  const run = async () => {
    await db.exec("reset role");
    await db.exec(
      readFileSync("supabase/scripts/desativar_transformacao.sql", "utf8"),
    );
    await asCurator();
    return load();
  };
  beforeAll(async () => {
    db = await createTestDatabase(true);
    await db.query(
      "insert into auth.users(id,email) values($1,'cur@example.com')",
      [curator],
    );
    await db.query(
      "insert into public.desvio_memberships values($1,'curator')",
      [curator],
    );
  }, 120000);
  afterAll(async () => {
    await db?.close();
  });
  it("takes only that work off the air, and the admin brings it back", async () => {
    await asCurator();
    const before = await load();
    const shown = before.published.records.map((r) => r.id);
    expect(shown).toContain(WORK);
    const after = await run();
    expect(after.revision).toBe(before.revision + 1);
    expect(after.draft).toEqual({
      ...before.draft,
      records: before.draft.records.map((r) =>
        r.id === WORK ? { ...r, status: "archived" } : r,
      ),
    });
    expect(after.published.rooms).toEqual(before.published.rooms);
    expect(after.published.records.map((r) => r.id)).toEqual(
      shown.filter((id) => id !== WORK),
    );
    // Running it again changes nothing.
    expect((await run()).revision).toBe(after.revision);
    await db.query("select public.desvio_edit_collection($1,$2::jsonb,$3)", [
      "set_record_status",
      JSON.stringify({ id: WORK, status: "published" }),
      after.revision,
    ]);
    const back = await load();
    expect(back.draft).toEqual(before.draft);
    expect(back.published.records.map((r) => r.id).sort()).toEqual(
      [...shown].sort(),
    );
  });
});

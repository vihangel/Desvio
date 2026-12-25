import { describe, expect, it } from "vitest";
import {
  LocalCollectionRepository,
  type StoragePort,
} from "../src/infrastructure/local/LocalCollectionRepository";
import {
  applyPreset,
  defaultLights,
  newLight,
  roomAmbience,
  roomLights,
  toCorridorSpace,
  toRoomSpace,
  unlitPlacements,
} from "../src/domain/lighting";
import type { RoomLayout } from "../src/domain/roomLayout";
import { stateSchema } from "../src/infrastructure/serialization/collectionSchema";
class MemoryStorage implements StoragePort {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}
async function setup() {
  const repo = new LocalCollectionRepository(new MemoryStorage());
  const state = await repo.load();
  const room = state.draft.rooms.find((r) =>
    state.draft.placements.some((p) => p.roomId === r.id),
  )!;
  const placements = state.draft.placements.filter((p) => p.roomId === room.id);
  return { repo, state, room, placements };
}
const layoutOf = (
  room: { id: string },
  lights: RoomLayout["lights"],
  ambience: RoomLayout["ambience"],
  placements: RoomLayout["placements"],
): RoomLayout => ({ roomId: room.id, lights, ambience, placements });
describe("room lighting", () => {
  it("keeps the original look for rooms nobody configured", async () => {
    const { state } = await setup();
    // The rooms with something built in them start with a light of their own.
    const room = {
      ...state.draft.rooms.find((r) => r.order === 1)!,
      id: "another-room",
    };
    expect(roomLights(room)).toEqual(defaultLights());
    expect(roomAmbience(room).ambient).toBe(1);
  });
  it("converts between corridor and room coordinates", async () => {
    const { state } = await setup();
    const second = state.draft.rooms.find((r) => r.order === 1)!;
    expect(toRoomSpace(second, [1, 2, -14])).toEqual([1, 2, -2]);
    expect(toCorridorSpace(second, [1, 2, -2])).toEqual([1, 2, -14]);
  });
  it("aims a spot at each work and flags works left in the dark", async () => {
    const { room, placements } = await setup();
    const spotlit = applyPreset("spotlit", room, placements);
    expect(spotlit.lights).toHaveLength(placements.length);
    expect(spotlit.lights.every((l) => l.kind === "spot")).toBe(true);
    const lit = { ...room, ...spotlit };
    expect(unlitPlacements(lit, placements)).toEqual([]);
    const dark = { ...room, lights: [], ambience: spotlit.ambience };
    expect(unlitPlacements(dark, placements)).toHaveLength(placements.length);
  });
});
describe("room layout", () => {
  it("saves lights, colours and positions together, without touching statuses", async () => {
    const { repo, state, room, placements } = await setup();
    const statuses = state.draft.records.map((r) => r.status);
    const [first] = placements;
    const moved = {
      ...first,
      position: [
        first.position[0],
        2.4,
        first.position[2],
      ] as typeof first.position,
    };
    const next = await repo.saveRoomLayout(
      layoutOf(
        room,
        [newLight("spot")],
        { wallColor: "#223344", floorColor: "#112233", ambient: 0.5 },
        [moved],
      ),
      state.revision,
    );
    const saved = next.draft.rooms.find((r) => r.id === room.id)!;
    expect(saved.lights).toHaveLength(1);
    expect(saved.ambience?.wallColor).toBe("#223344");
    expect(
      next.draft.placements.find((p) => p.id === first.id)?.position[1],
    ).toBe(2.4);
    expect(next.draft.records.map((r) => r.status)).toEqual(statuses);
    expect(
      next.published.rooms.find((r) => r.id === room.id)?.lights,
    ).toHaveLength(1);
    expect(() => stateSchema.parse(next)).not.toThrow();
  });
  it("rejects too many lights, too many shadows and lights outside the room", async () => {
    const { repo, state, room } = await setup();
    const save = (lights: RoomLayout["lights"]) =>
      repo.saveRoomLayout(
        layoutOf(room, lights, roomAmbience(room), []),
        state.revision,
      );
    await expect(
      save(Array.from({ length: 9 }, () => newLight("point"))),
    ).rejects.toThrow("máximo 8");
    await expect(
      save(
        Array.from({ length: 3 }, () => ({
          ...newLight("spot"),
          castShadow: true,
        })),
      ),
    ).rejects.toThrow("sombra");
    await expect(
      save([{ ...newLight("point"), position: [0, 9, 0] }]),
    ).rejects.toThrow("dentro da sala");
    await expect(
      save([{ ...newLight("point"), color: "red" }]),
    ).rejects.toThrow("Cor");
  });
  it("only moves works of the room being edited, inside its walls", async () => {
    const { repo, state, room } = await setup();
    const other = state.draft.placements.find((p) => p.roomId !== room.id)!;
    await expect(
      repo.saveRoomLayout(
        layoutOf(room, [], roomAmbience(room), [other]),
        state.revision,
      ),
    ).rejects.toThrow("desta sala");
    const mine = state.draft.placements.find((p) => p.roomId === room.id)!;
    await expect(
      repo.saveRoomLayout(
        layoutOf(room, [], roomAmbience(room), [
          { ...mine, position: [9, 2, mine.position[2]] },
        ]),
        state.revision,
      ),
    ).rejects.toThrow("Lateral fora da sala");
  });
});
describe("review and profile", () => {
  it("returns a work with a reason and publishes it on approval", async () => {
    const { repo, state } = await setup();
    const record = state.draft.records.find((r) => r.status === "published")!;
    await expect(
      repo.reviewRecord(record.id, "return", " ", state.revision),
    ).rejects.toThrow("Explique");
    let next = await repo.reviewRecord(
      record.id,
      "return",
      "Faltam os créditos.",
      state.revision,
    );
    let saved = next.draft.records.find((r) => r.id === record.id)!;
    expect(saved.status).toBe("draft");
    expect(saved.reviewNote).toBe("Faltam os créditos.");
    expect(next.published.records.some((r) => r.id === record.id)).toBe(false);
    next = await repo.reviewRecord(record.id, "approve", "", next.revision);
    saved = next.draft.records.find((r) => r.id === record.id)!;
    expect(saved.status).toBe("published");
    expect(saved.reviewNote).toBeUndefined();
  });
  it("lets an artist change their bio but not their name", async () => {
    const { repo, state } = await setup();
    const artist = state.draft.artists[0];
    const next = await repo.saveArtistProfile(
      artist.id,
      { bio: "Nova bio", location: "Cuiabá, MT", source: "" },
      state.revision,
    );
    const saved = next.draft.artists.find((a) => a.id === artist.id)!;
    expect(saved).toMatchObject({ name: artist.name, bio: "Nova bio" });
  });
});

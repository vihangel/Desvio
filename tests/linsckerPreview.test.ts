import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSeed, seedId } from "../src/infrastructure/local/seed";
import { createLinsckerPreview } from "../src/infrastructure/local/linsckerPreview";
import { selectArtworks } from "../src/domain/selectors";
import { validatePublication, validateRecord } from "../src/domain/validation";
import { stateSchema } from "../src/infrastructure/local/schema";
import { pageForPath } from "../src/app/routes";
describe("local Linscker preview", () => {
  it("adds sourced works without mutating or replacing the collection", () => {
    const state = createSeed();
    const before = structuredClone(state);
    const preview = createLinsckerPreview(state.published);
    expect(state).toEqual(before);
    expect(preview.records).toHaveLength(13);
    const works = selectArtworks(preview).filter((w) => w.rights === "preview");
    expect(works.map((w) => w.title)).toEqual([
      "Entre Fios & Tramas: TRANSgressões de Gênero",
      "Emaranhados Psíquicos",
      "Além das Amarras",
      "A Neca da Boneca",
      "Retificada",
      "Olhar de Retorno",
      "TODAFEITAELAÉPERFEITA?",
      "Anatomicamente Estigmatizada",
      "Balaio de Bubu",
      "Aquendada",
      "Brincando de boNECA",
    ]);
    expect(works.map((w) => w.year)).toEqual([
      2024,
      2024,
      2024,
      2023,
      2023,
      2023,
      2023,
      2024,
      2023,
      2023,
      null,
    ]);
    expect(
      works.every(
        (w) =>
          w.artistIds.includes(seedId(1)) && w.attribution.includes("Linscker"),
      ),
    ).toBe(true);
    // The photographs, the exhibition itself and its video have no page there.
    expect(
      works
        .filter(
          (w) =>
            !w.source?.startsWith(
              "https://www.transgressoesdegenero.com/obras/",
            ),
        )
        .map((w) => w.title),
    ).toEqual([
      "Entre Fios & Tramas: TRANSgressões de Gênero",
      "Emaranhados Psíquicos",
      "Brincando de boNECA",
    ]);
    expect(
      stateSchema.parse({ ...state, draft: preview }).draft.records,
    ).toHaveLength(13);
  });
  it("does not duplicate works when the overlay is applied again", () => {
    const once = createLinsckerPreview(createSeed().published);
    expect(createLinsckerPreview(once)).toEqual(once);
  });
  it("leaves the room of the photographs to them", () => {
    const works = selectArtworks(createLinsckerPreview(createSeed().published));
    expect(works.filter((w) => w.roomId === seedId(12))).toEqual([]);
  });
  it("uses free slots and preserves existing placements", () => {
    const base = createSeed().published,
      preview = createLinsckerPreview(base);
    expect(preview.placements.slice(0, base.placements.length)).toEqual(
      base.placements,
    );
    const occupied = preview.placements.map((p) => `${p.roomId}:${p.slotId}`);
    expect(new Set(occupied).size).toBe(occupied.length);
    for (const placement of preview.placements) {
      const record = preview.records.find((r) => r.id === placement.recordId)!;
      const media = preview.media.find((m) => m.id === placement.mediaId)!;
      expect(() =>
        validateRecord({ record, media, placement }, preview),
      ).not.toThrow();
    }
  });
  it("keeps local preview works out of the public edition until published", () => {
    const preview = createLinsckerPreview(createSeed().published);
    expect(() => validatePublication(preview)).not.toThrow();
    expect(
      preview.records.filter((r) => r.status !== "published").length,
    ).toBeGreaterThan(0);
  });
  it("says the doll in 3D is the museum's reconstruction, not the artist's file", () => {
    const works = selectArtworks(createLinsckerPreview(createSeed().published));
    const doll = works.find((w) => w.title === "A Neca da Boneca")!;
    expect(doll.modelUrl).toBe("/art/linscker/a-neca-da-boneca.glb");
    expect(existsSync(`public${doll.modelUrl}`)).toBe(true);
    expect(doll.placement.slotId).toBe("pedestal-front");
    expect(doll.attribution).toContain("Reconstituição 3D aproximada");
    expect(doll.attribution).toContain("não é o arquivo da artista");
  });
  it("opens the preview route during local development", () => {
    expect(pageForPath("/previa/linscker")).toBe("preview");
  });
});

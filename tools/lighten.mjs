// Makes the copy of a model that phones download to walk around the museum:
//   node tools/lighten.mjs src/assets/recepcao.glb public/art/linscker/*.glb
// Writes `name.leve.glb` beside each file: smaller textures and, for the works,
// fewer triangles. Up close, a work always opens in its original file.
import { readFile, writeFile } from "node:fs/promises";
import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  meshopt,
  prune,
  simplify,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import {
  MeshoptDecoder,
  MeshoptEncoder,
  MeshoptSimplifier,
} from "meshoptimizer";
import sharp from "sharp";
const TRIANGLES = 20000;
await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
]);
const io = new WebIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});
const triangles = (model) =>
  model
    .getRoot()
    .listMeshes()
    .flatMap((mesh) => mesh.listPrimitives())
    .reduce(
      (sum, p) =>
        sum + (p.getIndices() ?? p.getAttribute("POSITION")).getCount() / 3,
      0,
    );
for (const file of process.argv.slice(2)) {
  if (file.endsWith(".leve.glb")) continue;
  const work = file.includes("/art/");
  const before = await readFile(file);
  const model = await io.readBinary(new Uint8Array(before));
  const from = triangles(model);
  await model.transform(dedup(), weld());
  if (work) {
    // How rough or metallic each spot is cannot be told from a few steps away.
    for (const material of model.getRoot().listMaterials())
      if (material.getMetallicRoughnessTexture())
        material
          .setMetallicRoughnessTexture(null)
          .setMetallicFactor(0)
          .setRoughnessFactor(0.8);
  }
  await model.transform(
    simplify({
      simplifier: MeshoptSimplifier,
      ratio: work ? Math.min(1, TRIANGLES / from) : 0.45,
      // Of the size of each piece: millimetres in a room, which is one piece.
      error: work ? 0.02 : 0.0005,
    }),
  );
  // Rooms have their light in the textures, one half the size of the original;
  // the small ones, with letters and drawings, lose less.
  for (const texture of model.getRoot().listTextures()) {
    const [size] = texture.getSize();
    const to = work ? 512 : size > 1024 ? 1024 : 512;
    texture.setName(`to-${to}`);
  }
  for (const to of [512, 1024])
    await model.transform(
      textureCompress({
        encoder: sharp,
        targetFormat: "webp",
        pattern: new RegExp(`^to-${to}$`),
        resize: [to, to],
        quality: 82,
      }),
    );
  await model.transform(
    prune(),
    meshopt({
      encoder: MeshoptEncoder,
      level: "medium",
      quantizePosition: work ? 14 : 15,
      quantizeTexcoord: 14,
      quantizeColor: 8,
    }),
  );
  const after = await io.writeBinary(model);
  await writeFile(file.replace(/\.glb$/, ".leve.glb"), after);
  const kb = (n) => `${Math.round(n / 1000)} KB`;
  console.log(
    `${file.split("/").pop()}: ${kb(before.length)} → ${kb(after.length)}, ${Math.round(from)} → ${Math.round(triangles(model))} triangles`,
  );
}

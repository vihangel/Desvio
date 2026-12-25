// Makes a model made in Blender lighter, with no visible change:
//   node tools/compact.mjs src/assets/biblioteca.glb
// The site opens the result with the decoder that comes with drei.
import { readFile, writeFile } from "node:fs/promises";
import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
const [file] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new WebIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
});
const before = await readFile(file);
const model = await io.readBinary(new Uint8Array(before));
// Printed pictures, seen over the cloth or paper behind them.
for (const material of model.getRoot().listMaterials())
  if (material.getName().endsWith("-ink")) material.setAlphaMode("BLEND");
await model.transform(
  dedup(),
  weld(),
  prune(),
  // Millimetres in a room of this size, and enough for the textures.
  meshopt({
    encoder: MeshoptEncoder,
    level: "medium",
    quantizePosition: 15,
    quantizeTexcoord: 14,
    quantizeColor: 8,
  }),
);
const after = await io.writeBinary(model);
await writeFile(file, after);
console.log(`${file}: ${before.length} → ${after.length} bytes`);

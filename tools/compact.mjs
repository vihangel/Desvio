// Makes a model made in Blender lighter, with no visible change:
//   node tools/compact.mjs public/models/biblioteca.glb
// three.js reads the result without any extra decoder.
import { readFile, writeFile } from "node:fs/promises";
import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, quantize, weld } from "@gltf-transform/functions";
const [file] = process.argv.slice(2);
const io = new WebIO().registerExtensions(ALL_EXTENSIONS);
const before = await readFile(file);
const model = await io.readBinary(new Uint8Array(before));
await model.transform(
  dedup(),
  weld(),
  // Millimetres in a room of this size, and enough for the textures.
  quantize({ quantizePosition: 15, quantizeTexcoord: 14, quantizeColor: 8 }),
  prune(),
);
const after = await io.writeBinary(model);
await writeFile(file, after);
console.log(`${file}: ${before.length} → ${after.length} bytes`);

// Second step of tools/reliefs/build.py: leaves the triangles that matter from
// where people stand, without moving the seams of the textures.
//   node tools/reliefs/lighten.mjs public/art/linscker/olhar-de-retorno.glb
import { readFile, writeFile } from "node:fs/promises";
import { WebIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
const [file, triangles = 80000] = process.argv.slice(2);
await MeshoptSimplifier.ready;
const io = new WebIO().registerExtensions(ALL_EXTENSIONS);
const model = await io.readBinary(new Uint8Array(await readFile(file)));
await model.transform(weld());
const [shape] = model.getRoot().listMeshes()[0].listPrimitives();
const points = shape.getAttribute("POSITION").getArray();
const texture = shape.getAttribute("TEXCOORD_0").getArray();
const corners = new Uint32Array(shape.getIndices().getArray());
const count = points.length / 3;

// Which way each point faces, taken from every triangle of the full model. Both
// sides of a seam are the same point.
const places = new Map();
const place = new Uint32Array(count);
for (let i = 0; i < count; i++) {
  const key = points.subarray(i * 3, i * 3 + 3).join();
  if (!places.has(key)) places.set(key, places.size);
  place[i] = places.get(key);
}
const facing = new Float32Array(places.size * 3);
for (let i = 0; i < corners.length; i += 3) {
  const [a, b, c] = corners.subarray(i, i + 3);
  const side = (from, to) =>
    [0, 1, 2].map((k) => points[to * 3 + k] - points[from * 3 + k]);
  const [u, v] = [side(a, b), side(a, c)];
  const normal = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];
  for (const corner of [a, b, c])
    normal.forEach((n, k) => (facing[place[corner] * 3 + k] += n));
}
const normals = new Float32Array(count * 3);
const looks = new Float32Array(count * 5);
for (let i = 0; i < count; i++) {
  const n = facing.subarray(place[i] * 3, place[i] * 3 + 3);
  const length = Math.hypot(...n) || 1;
  normals.set([n[0] / length, n[1] / length, n[2] / length], i * 3);
  looks.set(normals.subarray(i * 3, i * 3 + 3), i * 5);
  looks.set(texture.subarray(i * 2, i * 2 + 2), i * 5 + 3);
}
const [kept, error] = MeshoptSimplifier.simplifyWithAttributes(
  corners,
  points,
  3,
  looks,
  5,
  [0.5, 0.5, 0.5, 0.5, 0.5],
  null,
  triangles * 3,
  1,
);
shape.getIndices().setArray(kept);
shape.setAttribute(
  "NORMAL",
  model
    .createAccessor()
    .setType("VEC3")
    .setArray(normals)
    .setBuffer(model.getRoot().listBuffers()[0]),
);
await model.transform(prune());
await writeFile(file, await io.writeBinary(model));
console.log(
  `${file}: ${corners.length / 3} → ${kept.length / 3} triangles, ` +
    `off by ${(error * 100).toFixed(3)}% of its size`,
);

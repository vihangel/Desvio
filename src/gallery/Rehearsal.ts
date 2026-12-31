import * as THREE from "three";
import { texturesOf } from "./textures";
// The first time something is drawn, the graphics card takes a while to receive
// its pictures and shapes and to prepare its material. Left to the moment a
// visitor walks into a room, all of it at once holds their step. This does it
// beforehand, a little before each drawing, on one pixel nobody sees.
type Drawable = THREE.Mesh | THREE.Points | THREE.Line;
const LOOK = 400; // milliseconds between two searches for something new
const TOGETHER = 4; // materials prepared at the same time
const BUDGET = 2.5; // milliseconds of each frame
const LONGEST_WAIT = 4000;
const isDrawable = (node: THREE.Object3D): node is Drawable =>
  node instanceof THREE.Mesh ||
  node instanceof THREE.Points ||
  node instanceof THREE.Line;
const materialsOf = ({ material }: Drawable) => [material].flat();
// Nothing to send yet, or something new to send at every frame.
const isSendable = (texture: THREE.Texture) => {
  if (texture instanceof THREE.VideoTexture || !texture.version) return false;
  const image = texture.image as { complete?: boolean } | null | undefined;
  return !!image && image.complete !== false;
};
const nextFrame = () =>
  new Promise<void>((done) => {
    // A hidden page has no frames.
    const id = setTimeout(done, 100);
    requestAnimationFrame(() => {
      clearTimeout(id);
      done();
    });
  });
// Sends the pictures of a model to the graphics card, one for each frame.
export async function sendPictures(
  gl: THREE.WebGLRenderer,
  model: THREE.Object3D,
  wanted: () => boolean,
) {
  const textures = new Set<THREE.Texture>();
  model.traverse((node) => {
    if (isDrawable(node))
      materialsOf(node)
        .flatMap(texturesOf)
        .forEach((t) => textures.add(t));
  });
  for (const texture of textures) {
    await nextFrame();
    if (!wanted()) return;
    if (isSendable(texture)) gl.initTexture(texture);
  }
}
export class Rehearsal {
  private readonly known = new WeakSet<object>();
  private pictures: THREE.Texture[] = [];
  private shapes: Drawable[] = [];
  private lookedAt = 0;
  private preparing = false;
  // Something is waiting for the next frames.
  get busy() {
    return this.pictures.length + this.shapes.length > 0;
  }
  // Call right before drawing the scene, which then covers the pixel used here.
  step(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
    const start = performance.now();
    if (!this.busy && !this.preparing && start - this.lookedAt > LOOK) {
      this.lookedAt = start;
      this.look(gl, scene, camera);
    }
    while (this.pictures.length && performance.now() - start < BUDGET)
      gl.initTexture(this.pictures.shift()!);
    if (this.pictures.length || !this.shapes.length) return;
    const shapes: Drawable[] = [];
    // A large shape takes a frame of its own.
    let points = 0;
    while (this.shapes.length && points < 4000) {
      const shape = this.shapes.shift()!;
      points += shape.geometry.attributes.position?.count ?? 0;
      shapes.push(shape);
    }
    if (performance.now() - start < BUDGET * 2)
      this.draw(gl, scene, camera, shapes);
    else this.shapes.unshift(...shapes);
  }
  // Finds what was never drawn, and has its materials prepared.
  private look(
    gl: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
  ) {
    const found: Drawable[] = [];
    const materials = new Set<THREE.Material>();
    const pictures = new Set<THREE.Texture>();
    scene.traverse((node) => {
      if (!isDrawable(node) || materials.size >= TOGETHER) return;
      const own = materialsOf(node);
      const sent = own
        .flatMap(texturesOf)
        .filter((t) => !this.known.has(t) && isSendable(t));
      const fresh = own.filter((m) => !this.known.has(m));
      if (!sent.length && !fresh.length && this.known.has(node.geometry))
        return;
      found.push(node);
      fresh.forEach((m) => materials.add(m));
      sent.forEach((t) => pictures.add(t));
      [...own, ...sent, node.geometry].forEach((part) => this.known.add(part));
    });
    if (!found.length) return;
    // There may be more.
    this.lookedAt = 0;
    this.preparing = true;
    const holder = new THREE.Group();
    // Without moving them from where they are.
    holder.children = found;
    const prepared = materials.size
      ? gl.compileAsync(holder, camera, scene)
      : Promise.resolve();
    const tooLong = new Promise((done) => setTimeout(done, LONGEST_WAIT));
    void Promise.race([prepared, tooLong])
      .catch(() => {})
      .then(() => {
        this.preparing = false;
        this.pictures = [...pictures];
        this.shapes = found;
      });
  }
  private draw(
    gl: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    shapes: Drawable[],
  ) {
    const lights: THREE.Object3D[] = [];
    scene.traverseVisible((node) => {
      if (node instanceof THREE.Light) lights.push(node);
    });
    const { children, matrixWorldAutoUpdate } = scene;
    const were = shapes.map((s) => [s.visible, s.frustumCulled] as const);
    shapes.forEach((s) => {
      s.visible = true;
      s.frustumCulled = false;
    });
    // The same scene, with nothing else in it, so that the lights are the same.
    scene.children = [...lights, ...shapes];
    scene.matrixWorldAutoUpdate = false;
    gl.setScissorTest(true);
    gl.setScissor(0, 0, 1, 1);
    try {
      gl.render(scene, camera);
    } finally {
      gl.setScissorTest(false);
      scene.children = children;
      scene.matrixWorldAutoUpdate = matrixWorldAutoUpdate;
      shapes.forEach((s, i) => ([s.visible, s.frustumCulled] = were[i]));
    }
  }
}

import * as THREE from "three";
// Pictures larger than a phone can show only fill its memory. Call before the
// texture is first drawn.
export function shrinkTexture(texture: THREE.Texture, most: number) {
  const image = texture.image as
    HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  const longest = Math.max(image?.width ?? 0, image?.height ?? 0);
  if (!image || longest <= most) return;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((image.width * most) / longest));
  canvas.height = Math.max(1, Math.round((image.height * most) / longest));
  const context = canvas.getContext("2d");
  if (!context) return;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  texture.image = canvas;
  texture.needsUpdate = true;
  if ("close" in image) image.close();
}
export const texturesOf = (material: THREE.Material) =>
  Object.values(material).filter((v) => v instanceof THREE.Texture);

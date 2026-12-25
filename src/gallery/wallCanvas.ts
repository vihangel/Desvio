import { useEffect, useMemo } from "react";
import * as THREE from "three";
// Something drawn for a wall, as a texture: `draw` works in metres, from the top
// left corner. Draws again when `draw` changes.
export function useWallCanvas(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
  pixels = 640,
) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * pixels);
    canvas.height = Math.round(height * pixels);
    const context = canvas.getContext("2d");
    if (context) {
      context.scale(pixels, pixels);
      draw(context);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }, [width, height, draw, pixels]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
// Loads a picture and opens it away from the drawing. Unlike drei's
// useTexture, it does not send it to the graphics card at once: Rehearsal does,
// one at a time.
class PictureLoader extends THREE.Loader<THREE.Texture<HTMLImageElement>> {
  load(
    url: string,
    onLoad: (texture: THREE.Texture<HTMLImageElement>) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ) {
    new THREE.TextureLoader(this.manager).load(
      url,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        const done = () => onLoad(texture);
        // One that cannot be opened beforehand is opened when drawn.
        texture.image.decode().then(done, done);
      },
      onProgress,
      onError,
    );
  }
}
export const usePicture = (url: string) => useLoader(PictureLoader, url);
export const usePictures = (urls: string[]) => useLoader(PictureLoader, urls);

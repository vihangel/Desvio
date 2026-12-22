import type { Placement } from "../domain/entities";
// Where the guide is, updated every frame for the camera to follow.
export interface GuideState {
  x: number;
  z: number;
  walking: boolean;
}
export interface GalleryNavigation {
  room: number;
  version: number;
  focus?: Placement;
  // Walk to `focus` instead of appearing there.
  walk?: boolean;
}

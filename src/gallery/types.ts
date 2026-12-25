import type { Placement } from "../domain/entities";
// Where the guide is, updated every frame for the camera to follow.
export interface GuideState {
  x: number;
  z: number;
  walking: boolean;
  // Metres left to walk.
  remaining: number;
  // Has further to go than the visitor, who waits for the guide to pass.
  behind: boolean;
}
// Where the visitor is, updated every frame for the maps.
export interface VisitorState {
  x: number;
  z: number;
  yaw: number;
}
export interface GalleryNavigation {
  // Id of a space of the floor plan.
  space: string;
  version: number;
  focus?: Placement;
  // Walk to `focus` instead of appearing there.
  walk?: boolean;
}

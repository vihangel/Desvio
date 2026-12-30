import { usePreferences } from "./preferences";
// How much the 3D museum asks of the device: everything, what suits a phone, or
// as little as possible for those that cannot keep up.
export type Quality = "full" | "phone" | "light";
interface Device {
  touch: boolean;
  // In gigabytes. Safari does not tell.
  memory?: number;
  cores?: number;
  savesData?: boolean;
}
function thisDevice(): Device {
  if (typeof window === "undefined") return { touch: false };
  const { deviceMemory, hardwareConcurrency, connection } =
    navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
  return {
    touch: !!window.matchMedia?.("(pointer: coarse)").matches,
    memory: deviceMemory,
    cores: hardwareConcurrency,
    savesData: connection?.saveData === true,
  };
}
// Only a first guess: whoever turns out to be slow is found out on the way (see
// gallery/pace.ts). Safari's count of cores says nothing about the phone.
export const seemsWeak = ({ touch, memory, cores, savesData }: Device) =>
  touch &&
  (!!savesData || (memory !== undefined && (memory <= 2 || (cores ?? 8) <= 4)));
const device = thisDevice();
export const isPhone = device.touch;
const weak = seemsWeak(device);
// `chosen`: what the visitor picked, or the museum learned; null until then.
export const qualityFor = (chosen: boolean | null): Quality =>
  (chosen ?? weak) ? "light" : isPhone ? "phone" : "full";
export const useQuality = () => qualityFor(usePreferences().light);
export const DETAIL: Record<
  Quality,
  {
    // Most pixels drawn for each one of the page.
    sharpness: number;
    shadows: boolean;
    carpetLayers: number;
    // Largest side of the pictures sent to the graphics card.
    texture: number;
    anisotropy: number;
    // Models asked for at the same time.
    together: number;
  }
> = {
  full: {
    sharpness: 1.5,
    shadows: true,
    carpetLayers: 14,
    texture: 4096,
    anisotropy: 8,
    together: 3,
  },
  phone: {
    sharpness: 1.5,
    shadows: true,
    carpetLayers: 6,
    texture: 1024,
    anisotropy: 4,
    together: 1,
  },
  light: {
    sharpness: 1,
    shadows: false,
    carpetLayers: 3,
    texture: 512,
    anisotropy: 2,
    together: 1,
  },
};

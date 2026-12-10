import type { IniSection } from '../../../data/IniSection';
import type { Palette } from '../../../data/Palette';
import type { ShpFile } from '../../../data/ShpFile';

/** Shared smoke-animation data passed from renderable plugins to SPE effects. */
export interface SmokeAnimation {
  paletteType: unknown;
  art: IniSection;
  translucent: boolean;
  translucency: number;
}

export interface DamageSmokeGameObject {
  healthTrait: {
    health: number;
  };
  isDestroyed: boolean;
  position: {
    worldPosition: ThreeVector3Like;
  };
  rules: {
    damageSmokeOffset: ThreeVector3Like;
  };
}

export interface SmokeTheater {
  getPalette(paletteType: unknown): Palette;
}

export interface SmokeImageFinder {
  findByObjectArt(animation: SmokeAnimation): ShpFile;
}

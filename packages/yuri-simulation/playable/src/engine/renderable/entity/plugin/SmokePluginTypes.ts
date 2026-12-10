import type { SmokeAnimation, SmokeImageFinder, SmokeTheater } from '../../fx/SmokeFxTypes';

export type { SmokeAnimation, SmokeImageFinder, SmokeTheater } from '../../fx/SmokeFxTypes';

export interface SmokeArtProvider {
  getAnimation(name: string): SmokeAnimation | undefined;
}

export interface SmokeEffect {
  finishAndRemove(): void;
  removeAndDispose(): void;
}

export interface ToggleableSmokeEffect extends SmokeEffect {
  disable(): void;
  enable(): void;
}

export interface SmokeRenderableManager {
  addEffect(effect: SmokeEffect): void;
}

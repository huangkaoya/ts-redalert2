import type { CameraZoom } from '../../../engine/renderable/CameraZoom';
import type { Renderer } from '../../../engine/gfx/Renderer';

// The original page's initial-scale is 0.46875. Keep that world presentation
// size while portrait controls use an unscaled (initial-scale=1) viewport.
export const PORTRAIT_BATTLE_PRESENTATION_SCALE = 0.46875;

/** Keep battle detail and touch sizing independent, with a zoom per orientation. */
export class PortraitBattleRendering {
  private portrait = false;
  private portraitZoom = 1;
  private landscapeZoom: number;

  constructor(
    private readonly renderer: Pick<InstanceType<typeof Renderer>, 'setPixelRatio'>,
    private readonly cameraZoom: Pick<InstanceType<typeof CameraZoom>, 'getUserZoom' | 'setZoom' | 'setPresentationScale'>,
    private readonly memoryCompression = false,
  ) {
    this.landscapeZoom = cameraZoom.getUserZoom();
  }

  update(portrait: boolean, devicePixelRatio: number): void {
    // Keep logical world/input/HUD dimensions; only bound backing-store pixels.
    this.renderer.setPixelRatio(portrait && !this.memoryCompression ? devicePixelRatio : 1);
    if (portrait === this.portrait) return;
    if (this.portrait) this.portraitZoom = this.cameraZoom.getUserZoom();
    else this.landscapeZoom = this.cameraZoom.getUserZoom();
    this.portrait = portrait;
    const scale = portrait ? PORTRAIT_BATTLE_PRESENTATION_SCALE : 1;
    this.cameraZoom.setPresentationScale(scale);
    this.cameraZoom.setZoom((portrait ? this.portraitZoom : this.landscapeZoom) * scale);
  }

  dispose(): void {
    this.renderer.setPixelRatio(1);
  }
}

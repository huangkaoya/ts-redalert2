import * as CoordsModule from '../../../../game/Coords';
import * as HarvesterTraitModule from '../../../../game/gameobject/trait/HarvesterTrait';
import type { TransientAnim, TransientAnimRenderableManager } from '../TransientAnimTypes';

interface HarvesterGameObject {
  warpedOutTrait: {
    isActive(): boolean;
  };
  tile: {
    rx: number;
    ry: number;
    z: number;
  };
  direction: number;
}

interface HarvesterRuntimeTrait {
  status: number;
}

const Coords = CoordsModule.Coords as {
  tile3dToWorld(x: number, y: number, z: number): unknown;
};
const HarvesterStatus = HarvesterTraitModule.HarvesterStatus as {
  Harvesting: number;
};

let __export_HarvesterPlugin: typeof r;
class r {
  gameObject: HarvesterGameObject;
  harvesterTrait: HarvesterRuntimeTrait;
  renderableManager: TransientAnimRenderableManager | undefined;
  lastHarvesterStatus: number | undefined;
  harvestAnim: TransientAnim | undefined;

  constructor(gameObject: HarvesterGameObject, harvesterTrait: HarvesterRuntimeTrait) {
    ((this.gameObject = gameObject), (this.harvesterTrait = harvesterTrait));
  }

  onCreate(renderableManager: TransientAnimRenderableManager): void {
    this.renderableManager = renderableManager;
  }

  update(_time: number): void {
    if (this.gameObject.warpedOutTrait.isActive())
      return (this.disposeHarvAnim(), void (this.lastHarvesterStatus = void 0));
    let status: number;
    !this.renderableManager ||
      ((status = this.harvesterTrait.status) !== this.lastHarvesterStatus &&
        ((this.lastHarvesterStatus = status),
        this.disposeHarvAnim(),
        status === HarvesterStatus.Harvesting &&
          (this.harvestAnim = this.renderableManager.createTransientAnim('OREGATH', (anim) => {
            const tile = this.gameObject.tile;
            (anim.setPosition(Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z)), anim.create3DObject());
            anim.whenReady(() => {
              const animProps = anim.getAnimProps();
              const directionFrameCount = Math.floor(anim.getShpFile().numImages / 8);
              const direction = (this.gameObject.direction - 45 + 360) % 360;
              const startFrame = (Math.round((direction / 360) * 8) % 8) * directionFrameCount;
              animProps.loopStart = animProps.start = startFrame;
              animProps.loopEnd = startFrame + directionFrameCount - 1;
              animProps.loopCount = -1;
            });
          }))));
  }

  disposeHarvAnim(): void {
    (this.harvestAnim?.remove(), this.harvestAnim?.dispose(), (this.harvestAnim = void 0));
  }

  onRemove(): void {
    this.disposeHarvAnim();
  }

  dispose(): void {
    this.disposeHarvAnim();
  }
}
__export_HarvesterPlugin = r;
export { __export_HarvesterPlugin as HarvesterPlugin };

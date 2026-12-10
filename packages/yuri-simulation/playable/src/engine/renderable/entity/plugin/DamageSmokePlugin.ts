import * as DamageSmokeFxModule from '../../fx/DamageSmokeFx';
import type { DamageSmokeGameObject } from '../../fx/SmokeFxTypes';
import type { ValueRef } from '../../../../util/ValueRef';
import type {
  SmokeAnimation,
  SmokeArtProvider,
  SmokeEffect,
  SmokeImageFinder,
  SmokeRenderableManager,
  SmokeTheater,
} from './SmokePluginTypes';

type DamageSmokeEffectConstructor = new (
  gameObject: DamageSmokeGameObject,
  animation: SmokeAnimation,
  shpFile: unknown,
  palette: unknown,
  gameSpeed: ValueRef<number>,
  evictTextureWhenUnused?: boolean,
) => SmokeEffect;

const DamageSmokeFx = DamageSmokeFxModule.DamageSmokeFx as DamageSmokeEffectConstructor;

let __export_DamageSmokePlugin: typeof i;
class i {
  gameObject: DamageSmokeGameObject;
  art: SmokeArtProvider;
  theater: SmokeTheater;
  imageFinder: SmokeImageFinder;
  gameSpeed: ValueRef<number>;
  renderableManager: SmokeRenderableManager | undefined;
  lastDamaged: boolean | undefined;
  smokeFx: SmokeEffect | undefined;
  smokeStartTime: number | undefined;

  constructor(
    gameObject: DamageSmokeGameObject,
    art: SmokeArtProvider,
    theater: SmokeTheater,
    imageFinder: SmokeImageFinder,
    gameSpeed: ValueRef<number>,
    private readonly evictTextureWhenUnused = false,
  ) {
    ((this.gameObject = gameObject),
      (this.art = art),
      (this.theater = theater),
      (this.imageFinder = imageFinder),
      (this.gameSpeed = gameSpeed));
  }

  onCreate(renderableManager: SmokeRenderableManager): void {
    this.renderableManager = renderableManager;
  }

  update(time: number): void {
    let animation: SmokeAnimation | undefined;
    let shpFile: unknown;
    let palette: unknown;
    let isDamaged: boolean;
    this.renderableManager &&
      ((isDamaged = this.gameObject.healthTrait.health < 50) === this.lastDamaged ||
        this.gameObject.isDestroyed ||
        ((this.lastDamaged = isDamaged)
          ? this.smokeFx ||
            ((this.smokeStartTime = time),
            (animation = this.art.getAnimation('SGRYSMK1')) &&
              ((shpFile = this.imageFinder.findByObjectArt(animation)),
              (palette = this.theater.getPalette(animation.paletteType)),
              (this.smokeFx = new DamageSmokeFx(this.gameObject, animation, shpFile, palette, this.gameSpeed, this.evictTextureWhenUnused)),
              this.renderableManager.addEffect(this.smokeFx)))
          : this.disposeSmokeFx()),
      this.smokeFx &&
        this.smokeStartTime &&
        time - this.smokeStartTime >= 8e4 / this.gameSpeed.value &&
        this.disposeSmokeFx());
  }

  disposeSmokeFx(): void {
    this.smokeFx && (this.smokeFx.finishAndRemove(), (this.smokeFx = void 0));
  }

  onRemove(_event: unknown): void {
    ((this.renderableManager = void 0), this.disposeSmokeFx());
  }

  onViewportLeave(): void {
    this.renderableManager = undefined;
    this.smokeFx?.removeAndDispose();
    this.smokeFx = undefined;
  }

  dispose(): void {
    this.disposeSmokeFx();
  }
}
__export_DamageSmokePlugin = i;
export { __export_DamageSmokePlugin as DamageSmokePlugin };

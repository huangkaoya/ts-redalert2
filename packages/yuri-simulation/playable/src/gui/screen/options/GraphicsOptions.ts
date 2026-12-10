import { ModelQuality } from '../../../engine/renderable/entity/unit/ModelQuality';
import { ShadowQuality } from '../../../engine/renderable/entity/unit/ShadowQuality';
import { BoxedVar } from '../../../util/BoxedVar';
import { isDesktopShell } from '../../../util/userAgent';

export interface GraphicsResolution {
  width: number;
  height: number;
}

let __export_GraphicsOptions: typeof a;
class a {
  resolution: BoxedVar<GraphicsResolution | undefined>;
  models: BoxedVar<ModelQuality>;
  shadows: BoxedVar<ShadowQuality>;
  ultraLowResources: BoxedVar<boolean>;

  constructor() {
    ((this.resolution = new BoxedVar<GraphicsResolution | undefined>(void 0)),
      (this.models = new BoxedVar<ModelQuality>(ModelQuality.High)),
      (this.shadows = new BoxedVar<ShadowQuality>(ShadowQuality.High)),
      (this.ultraLowResources = new BoxedVar(!1)));
  }
  unserialize(e: string): this {
    let [t, i, r, a] = e.split(',');
    var s: number[] | undefined;
    return (
      (this.models.value = Number(t)),
      (this.shadows.value = Number(i)),
      (this.ultraLowResources.value = '1' === a || 'true' === a),
      void 0 !== r &&
        ((s = r.length ? r.split('x').map((e) => Number(e)) : void 0),
        (this.resolution.value =
          s && !isDesktopShell()
            ? {
                width: s[0],
                height: s[1],
              }
            : void 0)),
      this
    );
  }
  serialize(): string {
    return [
      this.models.value,
      this.shadows.value,
      this.resolution.value && !isDesktopShell()
        ? [this.resolution.value.width, this.resolution.value.height].join('x')
        : '',
      this.ultraLowResources.value ? '1' : '0',
    ].join(',');
  }
  applyLowPreset(): void {
    ((this.models.value = ModelQuality.Low), (this.shadows.value = ShadowQuality.Low));
  }
  applyHighPreset(): void {
    ((this.models.value = ModelQuality.High), (this.shadows.value = ShadowQuality.High));
  }
}
__export_GraphicsOptions = a;
export { __export_GraphicsOptions as GraphicsOptions };

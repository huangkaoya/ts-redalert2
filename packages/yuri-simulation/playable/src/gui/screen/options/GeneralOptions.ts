import { FlyerHelperMode } from '../../../engine/renderable/entity/unit/FlyerHelperMode';
import { Base64 } from '../../../util/Base64';
import { BoxedVar } from '../../../util/BoxedVar';
import { GraphicsOptions } from './GraphicsOptions';
import { isMobileDevice } from '../../../util/userAgent';
import { BATTLE_MEMORY_PREFERENCES_SCHEMA, readBattleMemoryPreferences, type BattleResourceMode } from './BattleResourceMode';

const __export_SCROLL_BASE_FACTOR = 3;

let __export_GeneralOptions: typeof a;
class a {
  scrollRate: BoxedVar<number>;
  flyerHelper: BoxedVar<FlyerHelperMode>;
  hiddenObjects: BoxedVar<boolean>;
  targetLines: BoxedVar<boolean>;
  rightClickMove: BoxedVar<boolean>;
  rightClickScroll: BoxedVar<boolean>;
  mouseAcceleration: BoxedVar<boolean>;
  memoryCompression: BoxedVar<boolean>;
  compactPathfinding: BoxedVar<boolean>;
  graphics: InstanceType<typeof GraphicsOptions>;

  constructor(private readonly mobileDevice: boolean = isMobileDevice()) {
    ((this.scrollRate = new BoxedVar<number>(12)),
      (this.flyerHelper = new BoxedVar<FlyerHelperMode>(FlyerHelperMode.Selected)),
      (this.hiddenObjects = new BoxedVar<boolean>(!0)),
      (this.targetLines = new BoxedVar<boolean>(!0)),
      (this.rightClickMove = new BoxedVar<boolean>(!1)),
      (this.rightClickScroll = new BoxedVar<boolean>(!0)),
      (this.mouseAcceleration = new BoxedVar<boolean>(!0)),
      (this.memoryCompression = new BoxedVar<boolean>(false)),
      (this.compactPathfinding = new BoxedVar<boolean>(mobileDevice)),
      (this.graphics = new GraphicsOptions()));
  }
  unserialize(e: string): this {
    const memory = readBattleMemoryPreferences(e, this.mobileDevice);
    var [t, i, r, s, a, n, o, l] = e.split(',');
    return (
      (this.scrollRate.value = Number(t)),
      void 0 !== i && (this.flyerHelper.value = Number(i)),
      void 0 !== r && this.graphics.unserialize(Base64.decode(r)),
      void 0 !== s && (this.hiddenObjects.value = Boolean(Number(s))),
      void 0 !== a && (this.rightClickMove.value = Boolean(Number(a))),
      void 0 !== n && (this.rightClickScroll.value = Boolean(Number(n))),
      void 0 !== o && (this.targetLines.value = Boolean(Number(o))),
      void 0 !== l && (this.mouseAcceleration.value = Boolean(Number(l))),
      (this.memoryCompression.value = memory.memoryCompression),
      (this.compactPathfinding.value = memory.compactPathfinding),
      this
    );
  }
  getResourceMode(): BattleResourceMode {
    if (this.graphics.ultraLowResources.value) return 'minimal';
    return this.memoryCompression.value ? 'streaming' : 'standard';
  }
  setResourceMode(mode: BattleResourceMode): void {
    switch (mode) {
      case 'standard':
        this.memoryCompression.value = false;
        this.graphics.ultraLowResources.value = false;
        return;
      case 'streaming':
        this.memoryCompression.value = true;
        this.graphics.ultraLowResources.value = false;
        return;
      case 'minimal':
        this.memoryCompression.value = true;
        this.graphics.ultraLowResources.value = true;
        return;
      default:
        throw new Error(`Unknown battle resource mode "${mode}"`);
    }
  }
  serialize(): string {
    return [
      this.scrollRate.value,
      this.flyerHelper.value,
      Base64.encode(this.graphics.serialize()),
      Number(this.hiddenObjects.value),
      Number(this.rightClickMove.value),
      Number(this.rightClickScroll.value),
      Number(this.targetLines.value),
      Number(this.mouseAcceleration.value),
      Number(this.memoryCompression.value),
      Number(this.compactPathfinding.value),
      BATTLE_MEMORY_PREFERENCES_SCHEMA,
    ].join(',');
  }
}
__export_GeneralOptions = a;
export { __export_SCROLL_BASE_FACTOR as SCROLL_BASE_FACTOR, __export_GeneralOptions as GeneralOptions };

export interface GeneralOptionsPrefs {
  getItem(key: string): string | undefined;
}

/** Runs after cloud preferences restore, before any battle resources are mounted. */
export function loadGeneralOptions(
  prefs: GeneralOptionsPrefs,
  key: string,
  mobileDevice: boolean = isMobileDevice(),
): a {
  const stored = prefs.getItem(key) || undefined;
  const options = new a(mobileDevice);
  return stored === undefined ? options : options.unserialize(stored);
}

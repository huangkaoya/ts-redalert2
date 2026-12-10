import { PointerType } from '../../../../engine/type/PointerType';
import { EventDispatcher, type EventLike } from '../../../../util/event';
import { SuperWeaponType } from '../../../../game/type/SuperWeaponType';
import type { MapTilePosition3d } from '../../../../game/map/TileTypes';
import type { SuperWeaponRules } from '../../../../game/rules/SuperWeaponRules';
import type { SuperWeaponRangePreview } from './SuperWeaponRangePreview';

type SuperWeaponRulesEntry = InstanceType<typeof SuperWeaponRules>;
type ActiveSuperWeaponRules = Omit<SuperWeaponRulesEntry, 'type'> & { type: SuperWeaponType };

export interface SpecialActionPointer {
  hasPointerType(type: PointerType): boolean;
  setPointerType(type: PointerType, frameNumber?: number, showUnlockedCursor?: boolean): void;
}

export interface SpecialActionEva {
  play(sound: string): void;
}

export interface SpecialActionFxHandler {
  createChronoSphereAnim(tile: MapTilePosition3d): void;
  disposeChronoSphereAnim(): void;
}

export interface SpecialActionTarget {
  tile: MapTilePosition3d;
  tile2: MapTilePosition3d | undefined;
}

// Stock tactical and radar cursor sets from the native mouse descriptor table.
const cursorsBySuperWeapon = new Map<SuperWeaponType, readonly [PointerType, PointerType?]>([
  [SuperWeaponType.MultiMissile, [PointerType.Nuke, PointerType.NukeMini]],
  [SuperWeaponType.LightningStorm, [PointerType.Storm, PointerType.StormMini]],
  [SuperWeaponType.IronCurtain, [PointerType.Iron]],
  [SuperWeaponType.ChronoSphere, [PointerType.Chrono]],
  [SuperWeaponType.ChronoWarp, [PointerType.Chrono]],
  [SuperWeaponType.AmerParaDrop, [PointerType.Para, PointerType.DominateMini]],
  [SuperWeaponType.ParaDrop, [PointerType.Para, PointerType.DominateMini]],
  [SuperWeaponType.ForceShield, [PointerType.ForceField]],
  [SuperWeaponType.PsychicDominator, [PointerType.Dominate, PointerType.DominateMini]],
  [SuperWeaponType.GeneticConverter, [PointerType.Mutate]],
  [SuperWeaponType.PsychicReveal, [PointerType.PsychicReveal, PointerType.PsychicRevealMini]],
  [SuperWeaponType.SpyPlane, [PointerType.SpyPlane, PointerType.SpyPlaneMini]],
]);

type SpecialActionHover = { tile: MapTilePosition3d; gameObject?: unknown };

let __export_SpecialActionMode: typeof i;
class i {
  allSuperWeaponRules: ReadonlyMap<unknown, SuperWeaponRulesEntry>;
  superWeaponRules: ActiveSuperWeaponRules;
  superWeaponFxHandler: SpecialActionFxHandler;
  pointer: SpecialActionPointer;
  eva: SpecialActionEva;
  _onExecute: EventDispatcher<SpecialActionTarget, i>;
  isPostClick: boolean;
  pointerSwType: SuperWeaponType;
  preTile: MapTilePosition3d | undefined;
  private targetingRules: SuperWeaponRulesEntry;

  get onExecute(): EventLike<SpecialActionTarget, i> {
    return this._onExecute.asEvent();
  }
  get superWeaponType(): SuperWeaponType {
    return this.superWeaponRules.type;
  }
  static factory(
    e: ReadonlyMap<unknown, SuperWeaponRulesEntry>,
    t: ActiveSuperWeaponRules,
    i: SpecialActionFxHandler,
    r: SpecialActionPointer,
    s: SpecialActionEva,
    isForceShieldTarget?: (gameObject: unknown) => boolean,
    rangePreview?: Pick<SuperWeaponRangePreview, 'setTarget' | 'clear'>,
  ): i {
    return new this(e, t, i, r, s, isForceShieldTarget, rangePreview);
  }
  constructor(
    e: ReadonlyMap<unknown, SuperWeaponRulesEntry>,
    t: ActiveSuperWeaponRules,
    i: SpecialActionFxHandler,
    r: SpecialActionPointer,
    s: SpecialActionEva,
    private readonly isForceShieldTarget?: (gameObject: unknown) => boolean,
    private readonly rangePreview?: Pick<SuperWeaponRangePreview, 'setTarget' | 'clear'>,
  ) {
    ((this.allSuperWeaponRules = e),
      (this.superWeaponRules = t),
      (this.superWeaponFxHandler = i),
      (this.pointer = r),
      (this.eva = s),
      (this._onExecute = new EventDispatcher()),
      (this.isPostClick = !1),
      (this.pointerSwType = this.superWeaponRules.type));
    this.targetingRules = t;
  }
  enter(): void {
    this.eva.play('EVA_SelectTarget');
    this.rangePreview?.setTarget(undefined, this.targetingRules);
  }
  hover(hover: SpecialActionHover | undefined, isMinimap = false): void {
    this.rangePreview?.setTarget(isMinimap ? undefined : hover?.tile, this.targetingRules);
    const fallback = isMinimap ? PointerType.Mini : PointerType.Default;
    const cursors = cursorsBySuperWeapon.get(this.pointerSwType);
    let cursor = hover?.tile ? cursors?.[isMinimap ? 1 : 0] : undefined;
    if (cursor === PointerType.ForceField && !this.canTargetForceShield(hover)) {
      cursor = PointerType.NoForceField;
    }
    if (cursor !== undefined && this.pointer.hasPointerType(cursor)) {
      this.pointer.setPointerType(cursor, 0, true);
    } else {
      this.pointer.setPointerType(fallback);
    }
  }
  execute(e: SpecialActionHover | undefined, isMinimap = false): false | undefined {
    const t = e?.tile;
    if (!t) return !1 as false;
    if (isMinimap && this.superWeaponRules.type === SuperWeaponType.GeneticConverter) return false;
    if (this.superWeaponRules.type === SuperWeaponType.ForceShield && (isMinimap || !this.canTargetForceShield(e))) {
      return false;
    }
    if (
      (this.superWeaponRules.type !== SuperWeaponType.ChronoSphere ||
        this.isPostClick ||
        this.superWeaponFxHandler.createChronoSphereAnim(t),
      this.superWeaponRules.preClick && !this.isPostClick)
    ) {
      this.isPostClick = !0;
      this.preTile = t;
      const nextRules = [...this.allSuperWeaponRules.values()].find(
        (e) => e.postClick && e.preDependent === this.superWeaponRules.type,
      );
      if (nextRules?.type === undefined)
        throw new Error(
          'No super weapon section found with PostClick=yes and PreDependent="' +
            SuperWeaponType[this.superWeaponRules.type],
        );
      this.pointerSwType = nextRules.type;
      this.targetingRules = nextRules;
      this.rangePreview?.setTarget(isMinimap ? undefined : t, nextRules);
      return false;
    }
    this.rangePreview?.clear();
    this._onExecute.dispatch(
      this,
      this.isPostClick
        ? {
            tile: this.preTile!,
            tile2: t,
          }
        : {
            tile: t,
            tile2: void 0,
          },
    );
  }
  cancel(): void {
    this.end();
  }
  end(): void {
    this.rangePreview?.clear();
    this.superWeaponRules.type === SuperWeaponType.ChronoSphere &&
      this.isPostClick &&
      this.superWeaponFxHandler.disposeChronoSphereAnim();
  }
  dispose(): void {
    this.end();
  }

  private canTargetForceShield(hover: SpecialActionHover | undefined): boolean {
    return this.isForceShieldTarget?.(hover?.gameObject) ?? true;
  }
}
__export_SpecialActionMode = i;
export { __export_SpecialActionMode as SpecialActionMode };

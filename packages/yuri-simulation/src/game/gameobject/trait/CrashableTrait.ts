import { ObjectCrashingEvent, type ObjectCrashingEventPayload } from '../../event/ObjectCrashingEvent';
import { LocomotorType } from '../../type/LocomotorType';
import type { MapTilePosition3d } from '../../map/TileTypes';
import { JumpjetLocomotor } from '../locomotor/JumpjetLocomotor';
import { WingedLocomotor } from '../locomotor/WingedLocomotor';
import type { WingedCrashGame, WingedCrashState } from '../locomotor/AirLocomotorStaticsTypes';
import { Vector3 } from '../../math/Vector3';
import { NotifyCrash } from './interface/NotifyCrash';
import { NotifyTick } from './interface/NotifyTick';

export interface CrashWorldPosition {
  x: number;
  y: number;
  z: number;
}
export interface CrashVelocity extends CrashWorldPosition {
  clone(): CrashVelocity;
  add(vector: CrashWorldPosition): CrashVelocity;
}
export interface CrashTile extends MapTilePosition3d {
  onBridgeLandType?: unknown;
}
export type CrashListener = Record<symbol, (object: CrashableObject, game: CrashableGame) => void>;

/**
 * Host for CrashableTrait. Jumpjet/Vehicle may omit pitch/roll;
 * Aircraft crash path narrows to {@link WingedCrashableObject}.
 */
export interface CrashableObject {
  direction: number;
  isCrashing: boolean;
  pitch?: number;
  roll?: number;
  rules: { jumpjetCrash: number; locomotor: LocomotorType };
  traits: { filter(notification: typeof NotifyCrash): CrashListener[]; add?(trait: unknown): void; getAll?(): unknown[]; dispose?(): void };
  position: {
    worldPosition: CrashWorldPosition & ThreeVector3Like;
    tileElevation: number;
    moveByLeptons3(vector: CrashWorldPosition): void;
    desiredSubCell?: number;
    subCell?: number;
    tile?: CrashTile;
    computeSubCellOffset?(subCell: number): ThreeVector2Like;
    getTileOffset?(): ThreeVector2Like;
  };
  tile: CrashTile;
  tileElevation: number;
  moveTrait: {
    velocity: { x: number; y: number; z: number };
    // `game` is any so MoveTrait.handleTileChange (MoveGame) is assignable under strictFunctionTypes.
    handleTileChange(previousTile: CrashTile, bridge: unknown, isTeleport: boolean, game: any, forceZoneUpdate?: boolean): void;
    handleElevationChange(previousElevation: number, game: any): void;
  };
  zone: unknown;
  onBridge: boolean;
  isAircraft(): boolean;
  name: string;
  id: number;
  cachedTraits: { tick: unknown[] };
}

/** Aircraft crash host — extends CrashableObject with baseline-required pitch/roll ({@link WingedCrashUnit}). */
export interface WingedCrashableObject extends CrashableObject {
  pitch: number;
  roll: number;
}

/** Same runtime gate as baseline CrashableTrait → Winged tickCrash. */
export function isWingedCrashableObject(object: CrashableObject): object is WingedCrashableObject {
  return object.isAircraft();
}

export interface CrashableGame extends WingedCrashGame {
  map: {
    isWithinHardBounds(position: CrashWorldPosition): boolean;
    tileOccupation: { getBridgeOnTile(tile: CrashTile): { tileElevation: number } | undefined };
    getTileZone(tile: CrashTile): unknown;
  };
  events: { dispatch(event: ObjectCrashingEventPayload<CrashableObject>): void };
  destroyObject(object: CrashableObject, attackerInfo: unknown): void;
}

let __export_CrashableTrait: typeof r;
class r {
  gameObject: CrashableObject | undefined;
  crashingEvtSent: boolean;
  crashState: WingedCrashState;
  attackerInfo: unknown;
  constructor(e: CrashableObject) {
    ((this.gameObject = e), (this.crashingEvtSent = !1), (this.crashState = {}));
  }
  [NotifyTick.onTick](i: CrashableObject, r: CrashableGame): void {
    if (i.isCrashing) {
      if (
        (this.crashingEvtSent ||
          ((this.crashingEvtSent = !0),
          i.traits.filter(NotifyCrash).forEach((e) => e[NotifyCrash.onCrash](i, r)),
          r.events.dispatch(new ObjectCrashingEvent(i))),
        i.rules.locomotor !== LocomotorType.Jumpjet && i.rules.locomotor !== LocomotorType.Aircraft)
      )
        throw new Error('Crashing logic not implemented for locomotor ' + LocomotorType[i.rules.locomotor]);
      {
        let e: Vector3;
        if (i.rules.locomotor === LocomotorType.Jumpjet) e = JumpjetLocomotor.tickCrash(i, r, this.crashState);
        else {
          if (i.rules.locomotor !== LocomotorType.Aircraft)
            throw new Error(`Unhandled locomotor type "${i.rules.locomotor}"`);
          if (!isWingedCrashableObject(i)) throw new Error(`Obj "${i.name}#${i.id} is not an aircraft`);
          e = WingedLocomotor.tickCrash(i, r, this.crashState);
        }
        let t = !1;
        let previousTile: CrashTile;
        let previousElevation: number;
        let bridge: { tileElevation: number } | undefined;
        let bridgeElevation: number;
        const nextPosition = e.clone().add(i.position.worldPosition);
        (r.map.isWithinHardBounds(nextPosition)
          ? ((previousTile = i.tile),
            (previousElevation = i.tileElevation),
            i.position.moveByLeptons3(e),
            i.tile !== previousTile && i.moveTrait.handleTileChange(previousTile, void 0, !1, r),
            (bridge = i.tile.onBridgeLandType ? r.map.tileOccupation.getBridgeOnTile(i.tile) : void 0),
            (bridgeElevation = bridge?.tileElevation ?? 0),
            (i.position.tileElevation = Math.max(i.position.tileElevation, bridgeElevation)),
            i.position.tileElevation === bridgeElevation && ((i.zone = r.map.getTileZone(i.tile)), (i.onBridge = !!bridge), (t = !0)),
            i.tileElevation !== previousElevation && i.moveTrait.handleElevationChange(previousElevation, r))
          : (t = !0),
          t && r.destroyObject(i, this.attackerInfo));
      }
    }
  }
  crash(e: unknown): void {
    ((this.attackerInfo = e),
      (this.gameObject!.isCrashing = !0),
      (this.gameObject!.cachedTraits.tick.length = 0),
      (this.gameObject!.cachedTraits.tick = [this]));
  }
  dispose(): void {
    this.gameObject = void 0;
  }
}
__export_CrashableTrait = r;
export { __export_CrashableTrait as CrashableTrait };

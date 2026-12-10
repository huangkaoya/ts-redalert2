import { Coords } from '../../Coords';
import { GameSpeed } from '../../GameSpeed';
import { NotifyTick } from './interface/NotifyTick';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTileChange } from './interface/NotifyTileChange';
import { GameMath } from '../../math/GameMath';
import { DeathType } from '../common/DeathType';
import { ZoneType } from '../unit/ZoneType';
import type { TickRuntime } from '../../GameTimeTypes';
import type { MapTilePosition, MapTilePosition3d } from '../../map/TileTypes';

export interface HoverBobRules { height: number; bob: number; dampen: number; }
export interface HoverBobObject {
  id: number;
  direction: number;
  deathType: DeathType;
  tile: MapTilePosition3d;
  onBridge: boolean;
  zone: ZoneType;
  position: { tileElevation: number };
  moveTrait?: { currentWaypoint?: { tile: MapTilePosition3d } };
  locomotorLiftTrait?: { isLifted(): boolean };
  poweredUnitTrait?: { isOffline(): boolean };
}
export interface HoverBobGame extends TickRuntime {
  map: {
    getTileZone(tile: MapTilePosition3d): ZoneType;
    tileOccupation: { getBridgeOnTile(tile: MapTilePosition): { tileElevation: number } | undefined };
  };
  rules: { general: { hover: HoverBobRules }; audioVisual: { gravity?: number } };
  generateRandomInt(low: number, high: number): number;
  destroyObject(unit: HoverBobObject, attacker: undefined): void;
}

let __export_HoverBobTrait: typeof l;
class l {
  prevHoverBobLeptons: number;
  spawnTick: number;
  private powered = false;
  private verticalOffset = 0;
  private powerOffSpin = 0;
  private suspendedByLift = false;
  constructor() {
    ((this.prevHoverBobLeptons = 0), (this.spawnTick = 0));
  }
  [NotifySpawn.onSpawn](e: HoverBobObject, t: HoverBobGame): void {
    this.spawnTick = t.currentTick;
    this.suspendedByLift = false;
    this.setBaseElevation(e, t);
  }
  [NotifyTileChange.onTileChange](e: HoverBobObject, t: HoverBobGame, _previousTile: unknown, teleported: boolean): void {
    if (teleported && !e.locomotorLiftTrait?.isLifted()) {
      this.prevHoverBobLeptons = 0;
      this.setBaseElevation(e, t);
    }
  }
  setBaseElevation(e: HoverBobObject, t: HoverBobGame): void {
    const ground = this.getFloor(e, t);
    e.position.tileElevation = ground + Coords.worldToTileHeight(e.poweredUnitTrait ? 0 : t.rules.general.hover.height);
    this.verticalOffset = 0;
    this.powerOffSpin = 0;
  }
  [NotifyTick.onTick](e: HoverBobObject, t: HoverBobGame): void {
    // Recomp ImbueLocomotor suspends the original locomotor until its
    // replacement has finished the fall and relinquishes the object.
    if (e.locomotorLiftTrait?.isLifted()) {
      this.suspendedByLift = true;
      return;
    }
    const resumingHover = this.suspendedByLift;
    this.suspendedByLift = false;
    if (e.poweredUnitTrait) {
      this.tickPoweredHover(e, t, !e.poweredUnitTrait.isOffline());
      return;
    }

    const hover = t.rules.general.hover;
    const bob = this.computeHoverBobLeptons(t.currentTick, hover);
    if (resumingHover) {
      // The drop leaves the hull on the surface. Reapply the ordinary hover
      // stance before continuing the relative bob updates.
      e.position.tileElevation = this.getFloor(e, t) + Coords.worldToTileHeight(hover.height + bob);
    } else {
      const height = Coords.tileHeightToWorld(e.position.tileElevation);
      e.position.tileElevation = Coords.worldToTileHeight(height + (bob - this.prevHoverBobLeptons));
    }
    this.prevHoverBobLeptons = bob;
  }
  private getFloor(e: HoverBobObject, t: HoverBobGame): number {
    return e.onBridge ? t.map.tileOccupation.getBridgeOnTile(e.tile)?.tileElevation ?? 0 : 0;
  }
  private tickPoweredHover(e: HoverBobObject, t: HoverBobGame, supplied: boolean): void {
    const floor = this.getFloor(e, t);
    const height = Math.round(Coords.tileHeightToWorld(e.position.tileElevation - floor));
    if (this.powered && !supplied && height > 0) {
      // Hover Power_Off 0x516BF0 puts the existing facing into a decaying spin.
      const steps = t.generateRandomInt(20, 30);
      this.powerOffSpin = t.generateRandomInt(0, 99) < 50 ? -steps : steps;
    }
    this.powered = supplied;
    if (!supplied && height <= 0 && !this.powerOffSpin) return;

    // Hover altitude controller 0x513D20. Power is the lift input, while
    // gravity and damping still settle an unpowered hull to its floor.
    const hover = t.rules.general.hover;
    const gravity = t.rules.audioVisual.gravity ?? 0;
    const nextTile = e.moveTrait?.currentWaypoint?.tile;
    const liftHeight = nextTile && nextTile.z > e.tile.z ? height - hover.height : height;
    const period = (e.id % 2 ? 1 : 1.1) * hover.bob * 60 * GameSpeed.BASE_TICKS_PER_SECOND;
    const phase = period >= 1 ? ((t.currentTick + e.id * 2) % Math.trunc(period)) * 2 * Math.PI / period : 0;
    const rest = Math.trunc(height + this.verticalOffset);
    const nextHeight = Math.max(0, Math.trunc(rest + (supplied ? 2 * GameMath.sin(phase) : 0)));
    if (nextHeight === 0) this.verticalOffset = 0;
    if (liftHeight < hover.height) {
      if (supplied) this.verticalOffset += (2 * hover.height - liftHeight) * gravity / hover.height;
      if (liftHeight < Math.trunc(hover.height / 4)) this.verticalOffset += Math.trunc(gravity / 3);
    }
    this.verticalOffset = (this.verticalOffset - gravity) * hover.dampen;
    e.position.tileElevation = floor + Coords.worldToTileHeight(nextHeight);

    if (!this.powerOffSpin) return;
    if (supplied || nextHeight > 0) {
      e.direction = (e.direction + this.powerOffSpin * 360 / 256 + 360) % 360;
      this.powerOffSpin -= Math.sign(this.powerOffSpin);
    } else this.powerOffSpin = 0;
    // Native Process admits DropAsBomb over water once the spin stops below
    // one ground level. The common sink death cleans up its cell and wake.
    if (!this.powerOffSpin && !supplied && !e.onBridge && t.map.getTileZone(e.tile) === ZoneType.Water &&
      nextHeight < Coords.tileHeightToWorld(1)) {
      e.zone = ZoneType.Water;
      e.deathType = DeathType.Sink;
      t.destroyObject(e, undefined);
    }
  }
  computeHoverBobLeptons(e: number, t: HoverBobRules): number {
    var i = (e - this.spawnTick) / GameSpeed.BASE_TICKS_PER_SECOND / (60 * t.bob);
    return 0.1 * t.height * GameMath.sin(2 * i * Math.PI);
  }
}
__export_HoverBobTrait = l;
export { __export_HoverBobTrait as HoverBobTrait };

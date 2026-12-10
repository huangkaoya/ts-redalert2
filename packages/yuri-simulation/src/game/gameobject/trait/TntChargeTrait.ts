import { Coords } from '../../Coords';
import * as WarheadModule from '../../Warhead';
import type { WarheadAttackerInfo, WarheadGame } from '../../Warhead';
import { DeathType } from '../common/DeathType';
import { CollisionType } from '../unit/CollisionType';
import { ZoneType } from '../unit/ZoneType';
import { Timer } from '../unit/Timer';
import { SpecialWarheadType } from '../../SpecialWarheadType';
import type { MapTilePosition3d } from '../../map/TileTypes';
import type { TickRuntime } from '../../GameTimeTypes';
import { NotifyDestroy } from './interface/NotifyDestroy';
import { NotifyTick } from './interface/NotifyTick';

export type TntAttackerInfo = WarheadAttackerInfo;
export interface TntChargeState {
  ticksLeft: number;
  initialTicks: number;
  activeSince: number | undefined;
  attackerInfo: TntAttackerInfo | undefined;
}
export interface TntChargeTransferTarget {
  adoptCharge(state: TntChargeState): void;
}
export interface TntChargeObject {
  tile: MapTilePosition3d;
  tileElevation: number;
  zone: ZoneType;
  onBridge: boolean;
  deathType: DeathType;
  position: { worldPosition: ThreeVector3Like };
  cabHutTrait?: { demolishBridge(game: TntChargeGame, attackerInfo: TntAttackerInfo | undefined): void };
  isBuilding(): boolean;
  isUnit(): boolean;
}
export interface TntDestroyAttackerInfo {
  weapon?: { warhead: { rules: { ivanBomb: boolean } } };
}
export interface TntChargeGame extends TickRuntime, WarheadGame {
  map: WarheadGame['map'] & { getTileZone(tile: MapTilePosition3d): ZoneType };
  rules: WarheadGame['rules'] & {
    combatDamage: { ivanDamage: number; ivanWarhead: string };
    getWarhead(name: string): ConstructorParameters<typeof WarheadModule.Warhead>[0];
  };
  createTarget(object: TntChargeObject, tile: MapTilePosition3d): Parameters<InstanceType<typeof WarheadModule.Warhead>['detonate']>[7];
}

const Warhead = WarheadModule.Warhead;

let __export_TntChargeTrait: typeof n;
class n {
  timer: Timer;
  attackerInfo: TntAttackerInfo | undefined;
  constructor() {
    this.timer = new Timer();
  }
  hasCharge(): boolean {
    return this.timer.isActive();
  }
  adoptCharge(state: TntChargeState): void {
    this.timer.activeTicks = state.ticksLeft;
    this.timer.activeFor = state.initialTicks;
    this.timer.activeSince = state.activeSince;
    this.attackerInfo = state.attackerInfo;
  }
  transferTo(destination: TntChargeTransferTarget): void {
    if (!this.hasCharge()) return;
    destination.adoptCharge({
      ticksLeft: this.timer.activeTicks,
      initialTicks: this.timer.activeFor ?? this.timer.activeTicks,
      activeSince: this.timer.activeSince,
      attackerInfo: this.attackerInfo,
    });
  }
  setCharge(e: number, t: number | undefined, i: TntAttackerInfo): void {
    this.hasCharge() || (this.timer.setActiveFor(e, t), (this.attackerInfo = i));
  }
  getChargeOwner(): unknown {
    return this.attackerInfo?.player;
  }
  removeCharge(): void {
    this.timer.reset();
  }
  getTicksLeft(): number {
    return this.timer.getTicksLeft();
  }
  getInitialTicks(): number {
    return this.timer.getInitialTicks();
  }
  [NotifyTick.onTick](e: TntChargeObject, t: TntChargeGame): void {
    this.timer.isActive() &&
      !0 === this.timer.tick(t.currentTick) &&
      (e.isBuilding() && e.cabHutTrait && e.cabHutTrait.demolishBridge(t, this.attackerInfo),
      this.detonateIvanWarhead(t, e));
  }
  [NotifyDestroy.onDestroy](e: TntChargeObject, t: TntChargeGame, i: TntDestroyAttackerInfo | undefined): void {
    !this.timer.isActive() ||
      i?.weapon?.warhead.rules.ivanBomb ||
      [DeathType.None, DeathType.Temporal, DeathType.Sink].includes(e.deathType) ||
      (this.timer.reset(), this.detonateIvanWarhead(t, e));
  }
  detonateIvanWarhead(e: TntChargeGame, t: TntChargeObject): void {
    const i = e.rules.combatDamage.ivanDamage;
    const r = new Warhead(e.rules.getWarhead(e.rules.combatDamage.ivanWarhead));
    const s = t.tile;
    const a = t.tileElevation;
    const n = t.isUnit() ? t.zone : e.map.getTileZone(s);
    const o = !!t.isUnit() && t.onBridge;
    r.detonate(
      e,
      i,
      s,
      a,
      t.isBuilding() ? Coords.tile3dToWorld(s.rx + 0.5, s.ry + 0.5, s.z + a) : t.position.worldPosition,
      n,
      o ? CollisionType.OnBridge : CollisionType.None,
      e.createTarget(t, s),
      {
        ...this.attackerInfo,
        weapon: void 0,
      },
      SpecialWarheadType.TntCharge,
    );
  }
}
__export_TntChargeTrait = n;
export { __export_TntChargeTrait as TntChargeTrait };

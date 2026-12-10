import { UnitRepairFinishEvent } from '../../event/UnitRepairFinishEvent';
import { UnitRepairStartEvent } from '../../event/UnitRepairStartEvent';
import { GameSpeed } from '../../GameSpeed';
import type { MapTilePosition } from '../../map/TileTypes';
import { MoveTask } from '../task/move/MoveTask';
import type { MoveTaskGame } from '../task/move/MoveTaskTypes';
import { ZoneType } from '../unit/ZoneType';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import type { ConfiguredRepairRuleValues } from '../../rules/general/RepairRules';
import type { CreditPlayer, NeutralPlayer } from '../../EconomyTypes';

export enum RepairStatus { Idle, Repairing }
export type UnitRepairTile = MapTilePosition;
export interface UnitRepairUnit {
  zone: ZoneType; purchaseValue: number; owner: CreditPlayer & { spendCreditsOnRepairs(credits: number): void };
  healthTrait: { health: number; maxHitPoints: number; getHitPoints(): number; healBy(amount: number, source: UnitRepairObject, game: UnitRepairGame): void };
  unitOrderTrait: { addTask(task: unknown): void };
}
export interface UnitRepairObject {
  tile: UnitRepairTile; owner: NeutralPlayer; rules: { needsEngineer: boolean; unitReload: boolean };
  factoryTrait?: unknown; helipadTrait?: unknown; poweredTrait?: { isPoweredOn(): boolean };
  dockTrait?: { hasDockedUnits(): boolean; getDockedUnits(): UnitRepairUnit[]; undockUnit(unit: UnitRepairUnit): void };
  rallyTrait: { changeRallyPoint(tile: UnitRepairTile, object: UnitRepairObject, game: UnitRepairGame): void; findRallyNodeForUnit(unit: UnitRepairUnit, map: UnitRepairGame['map']): { tile: UnitRepairTile; onBridge: unknown } | undefined };
  getFoundation(): { height: number };
}
export interface UnitRepairGame extends MoveTaskGame {
  rules: { general: { repair: Pick<ConfiguredRepairRuleValues, 'reloadRate' | 'uRepairRate' | 'repairStep' | 'repairPercent'>; closeEnough: number } };
  map: MoveTaskGame['map'] & { tiles: { getByMapCoords(rx: number, ry: number): UnitRepairTile | undefined } };
  areFriendly(first: UnitRepairObject, second: UnitRepairUnit): boolean;
  events: { dispatch(event: unknown): void };
}
let __export_UnitRepairTrait: typeof a;
class a {
  status: RepairStatus; cooldownTicks: number; lastRepairTickSuccessful: boolean;
  constructor() { ((this.status = RepairStatus.Idle), (this.cooldownTicks = 0), (this.lastRepairTickSuccessful = !1)); }
  [NotifySpawn.onSpawn](object: UnitRepairObject, game: UnitRepairGame): void { this.resetRallyPoint(object, game); }
  resetRallyPoint(object: UnitRepairObject, game: UnitRepairGame): void { var tile: UnitRepairTile; object.factoryTrait || ((tile = this.computeDefaultRallyPoint(object, game.map)), object.rallyTrait.changeRallyPoint(tile, object, game)); }
  [NotifyTick.onTick](object: UnitRepairObject, game: UnitRepairGame): void {
    if (object.dockTrait && (!object.rules.needsEngineer || !object.owner.isNeutral))
      if (!object.dockTrait.hasDockedUnits() || object.dockTrait.getDockedUnits().some((unit) => unit.zone === ZoneType.Air) || (object.poweredTrait && !object.poweredTrait.isPoweredOn())) this.status = RepairStatus.Idle;
      else if (this.cooldownTicks <= 0) {
        var unit: UnitRepairUnit, node, repair = game.rules.general.repair, rate = object.rules.unitReload ? repair.reloadRate : repair.uRepairRate;
        this.cooldownTicks += GameSpeed.BASE_TICKS_PER_SECOND * rate * 60;
        let repaired = !1;
        for (unit of object.dockTrait.getDockedUnits()) unit.zone !== ZoneType.Air && (unit.healthTrait.health < 100 && game.areFriendly(object, unit) ? (this.tickRepair(unit, game, object) && (repaired = !0), !repaired || (this.status !== RepairStatus.Idle && this.lastRepairTickSuccessful) || object.helipadTrait || game.events.dispatch(new UnitRepairStartEvent(unit))) : ((node = object.rallyTrait.findRallyNodeForUnit(unit, game.map)) && (object.dockTrait.undockUnit(unit), unit.unitOrderTrait.addTask(new MoveTask(game, node.tile, !!node.onBridge, { closeEnoughTiles: game.rules.general.closeEnough }))), object.helipadTrait || game.events.dispatch(new UnitRepairFinishEvent(unit, object))));
        ((this.lastRepairTickSuccessful = repaired), (this.status = repaired ? RepairStatus.Repairing : RepairStatus.Idle));
      } else this.cooldownTicks--;
  }
  tickRepair(unit: UnitRepairUnit, game: UnitRepairGame, object: UnitRepairObject): boolean {
    var repair = game.rules.general.repair, step = Math.floor(repair.repairStep), percent = repair.repairPercent;
    let amount: number;
    if (percent) { const creditsPerHitPoint = (percent * unit.purchaseValue) / unit.healthTrait.maxHitPoints; percent = Math.min(unit.owner.credits, Math.max(1, Math.floor(creditsPerHitPoint * step))); if (((amount = creditsPerHitPoint && percent ? Math.floor(percent / creditsPerHitPoint) : step), !percent)) return !1; unit.owner.spendCreditsOnRepairs(percent); } else amount = step;
    return ((amount = Math.min(amount, unit.healthTrait.maxHitPoints - unit.healthTrait.getHitPoints())), !!amount && (unit.healthTrait.healBy(amount, object, game), !0));
  }
  computeDefaultRallyPoint(object: UnitRepairObject, map: UnitRepairGame['map']): UnitRepairTile { var foundation = object.getFoundation(), tile = map.tiles.getByMapCoords(object.tile.rx, object.tile.ry + foundation.height); return tile ?? object.tile; }
}
__export_UnitRepairTrait = a;
export { __export_UnitRepairTrait as UnitRepairTrait };

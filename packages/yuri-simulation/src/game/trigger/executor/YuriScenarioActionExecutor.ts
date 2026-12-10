import { TriggerActionType } from '../../../data/map/trigger/TriggerActionType';
import { ObjectType } from '../../../engine/type/ObjectType';
import type { Game } from '../../Game';
import type { GamePlayer, GameTechnoObject, GameTile } from '../../GameContracts';
import { EventType } from '../../event/EventType';
import { BuildStatus } from '../../gameobject/BuildStatus';
import { Infantry } from '../../gameobject/Infantry';
import type { MoveTrait } from '../../gameobject/trait/MoveTrait';
import { nativeCellSpread } from '../../map/NativeCellSpread';
import { RadarTrait } from '../../trait/RadarTrait';
import type { SpeedType } from '../../type/SpeedType';
import { matchesScenarioHouseId, matchesScenarioHouseName, resolveScenarioHouse } from '../ScenarioHouse';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';

type ScenarioGame = InstanceType<typeof Game>;
type ScenarioAction = TriggerActionWithParams & { type: TriggerActionType };
type TeleportableUnit = GameTechnoObject & {
  moveTrait: InstanceType<typeof MoveTrait>;
  rules: { speedType: SpeedType };
  position: { desiredSubCell: number };
};
const technoTypes = [ObjectType.Building, ObjectType.Infantry, ObjectType.Vehicle, ObjectType.Aircraft] as const;

export class YuriScenarioActionExecutor extends TriggerExecutor<ScenarioAction, TriggerRefWithHouseName> {
  execute(game: ScenarioGame, targets: readonly object[] = []): void {
    const value = Number(this.action.params[1]);
    const auxiliary = Number(this.action.params[6]);
    const houseName = this.trigger.houseName ?? '';
    const findTriggerHouse = () => resolveScenarioHouse<GamePlayer>(game.getAllPlayers(), houseName);
    switch (this.action.type) {
      case TriggerActionType.WakeupSelf:
        game.scenarioTeamRuntime?.wakeAttachedUnits(targets);
        return;
      case TriggerActionType.SetObjectTechLevel:
        this.setTechLevel(game, String(this.action.params[1]), auxiliary);
        return;
      case TriggerActionType.StartChronoScreenEffect:
        game.scenarioTeamRuntime?.startChronoScreen(value);
        return;
      case TriggerActionType.TeleportAll: {
        const target = game.map.getTileAtWaypoint(auxiliary);
        const house = findTriggerHouse();
        if (house && target) this.teleportUnits(game, house, target);
        return;
      }
      case TriggerActionType.RestoreStartingBuildings: {
        const house = game.getAllPlayers().find((house: GamePlayer) => matchesScenarioHouseId(house, value));
        if (house) this.restoreStartingBuildings(game, house);
        return;
      }
      case TriggerActionType.SetPreferredTargetCell:
        game.scenarioTeamRuntime?.setPreferredTargetCell(houseName, auxiliary);
        return;
      case TriggerActionType.ClearPreferredTargetCell:
        game.scenarioTeamRuntime?.setPreferredTargetCell(houseName, undefined);
        return;
      case TriggerActionType.SetBaseCenterCell:
        game.scenarioTeamRuntime?.setBaseCenterCell(houseName, auxiliary);
        return;
      case TriggerActionType.BlackoutRadar: {
        const house = findTriggerHouse();
        if (house) game.traits.get(RadarTrait).blackoutRadar(house, value, game);
      }
    }
  }

  private setTechLevel(game: ScenarioGame, name: string, level: number): void {
    for (const type of technoTypes) {
      if (!game.rules.hasObject(name, type)) continue;
      game.rules.getObject(name, type).techLevel = level;
      game.events.dispatch({ type: EventType.TechLevelChange });
      return;
    }
  }

  private restoreStartingBuildings(game: ScenarioGame, owner: GamePlayer): void {
    const worker = game.getConstructionWorker(owner);
    const records = game.map.getInitialMapObjects().technos;
    for (let index = records.length - 1; index >= 0; index--) {
      const record = records[index];
      if (record.type !== ObjectType.Building || (owner.scenarioHouseName !== record.owner && !matchesScenarioHouseName(owner, record.owner)) ||
          !game.validateMapObjectRulesAndArt(record.name, ObjectType.Building)) continue;
      const tile = game.map.tiles.getByMapCoords(record.rx, record.ry);
      if (!tile) continue;
      const resident = game.map.getGroundObjectsOnTile(tile).find((object) => object.isBuilding() && !object.isDestroyed);
      if (resident?.owner === owner && resident.name === record.name) {
        resident.healthTrait.healToFull(undefined, game);
        continue;
      }
      if (resident) continue;
      const rubble = game.map.getGroundObjectsOnTile(tile).filter((object) => object.isBuilding() && object.isDestroyed);
      if (worker.canPlaceAt(record.name, tile, { normalizedTile: true, ignoreAdjacent: true, ignoreLocalBounds: true, ignoreShroud: true, ignoreObjects: rubble })) {
        for (const building of rubble) game.removeBuildingRubble(building);
        for (const building of worker.placeAt(record.name, tile, true)) building.setInitialBuildStatus(BuildStatus.Ready);
      }
    }
  }

  private teleportUnits(game: ScenarioGame, owner: GamePlayer, destination: GameTile): void {
    const units = owner.getOwnedObjects().filter((object): object is TeleportableUnit =>
      (object.isVehicle() || object.isInfantry()) && 'moveTrait' in object);
    units.sort((left, right) => right.id - left.id);
    let offset = 0;
    for (const unit of units) {
      if (!unit.isSpawned || unit.isDestroyed || !unit.moveTrait) continue;
      const infantry = unit.isInfantry();
      for (; offset < nativeCellSpread.length; offset++) {
        const [dx, dy] = nativeCellSpread[offset];
        const tile = game.map.tiles.getByMapCoords(destination.rx + dx, destination.ry + dy);
        if (!tile) continue;
        const bridge = game.map.tileOccupation.getBridgeOnTile(tile);
        // HouseClass::ChronoShift also admits allocated cells outside the
        // current LocalSize, before a later action resizes the playfield.
        if (!game.map.terrain.getAllocatedTilePassableSpeed(tile, unit.rules.speedType, infantry, !!bridge)) continue;
        const occupants = game.map.getGroundObjectsOnTile(tile).filter((object) => object !== unit && !!object.onBridge === !!bridge);
        if (occupants.some((object) => object.isBuilding() || object.isVehicle())) continue;
        if (infantry) {
          const subCell = Infantry.SUB_CELLS.find((slot) => !occupants.some((object) => object.isInfantry() && object.position.subCell === slot));
          if (subCell === undefined) continue;
          unit.position.desiredSubCell = subCell;
        } else if (occupants.some((object) => object.isInfantry())) continue;
        unit.moveTrait.teleportUnitToTile(tile, bridge, true, false, game);
        offset++;
        break;
      }
      if (offset === nativeCellSpread.length) break;
    }
  }
}

import { ObjectType } from '../../../engine/type/ObjectType';
import { BuildStatus } from '../../gameobject/BuildStatus';
import { resolveScenarioHouse, type ScenarioHouseRef } from '../ScenarioHouse';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';

type CreateBuildingPlayer = ScenarioHouseRef & { name: string };

type CreateBuildingTile = object;

type CreateBuildingPlaced = {
  setInitialBuildStatus(status: BuildStatus): void;
};

type CreateBuildingOccupier = {
  isDestroyed: boolean;
  isBuilding(): boolean;
};

type CreateBuildingRuntime<Tile extends CreateBuildingTile = CreateBuildingTile> = {
  rules: { hasObject(name: string, type: ObjectType): boolean | undefined };
  getAllPlayers(): CreateBuildingPlayer[];
  getConstructionWorker(player: CreateBuildingPlayer): {
    placeAt(name: string, tile: Tile): CreateBuildingPlaced[];
  };
  removeBuildingRubble(object: CreateBuildingOccupier): void;
  map: {
    getTileAtWaypoint(waypoint: number): Tile | undefined;
    getObjectsOnTile(tile: Tile): CreateBuildingOccupier[];
  };
};

/** Action 125: instantly place the named building at the waypoint for the trigger House. */
export class CreateBuildingExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  execute<Tile extends CreateBuildingTile>(game: CreateBuildingRuntime<Tile>): void {
    const name = String(this.action.params[1]);
    const waypoint = Number(this.action.params[6]);
    const owner = resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    if (!owner) throw new Error(`CreateBuilding house "${this.trigger.houseName}" was not found`);
    if (!game.rules.hasObject(name, ObjectType.Building)) {
      throw new Error(`CreateBuilding building "${name}" was not found`);
    }
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (!tile) throw new Error(`CreateBuilding waypoint ${waypoint} has no tile`);
    for (const occupier of game.map.getObjectsOnTile(tile)) {
      if (occupier.isBuilding() && occupier.isDestroyed) {
        game.removeBuildingRubble(occupier);
      }
    }
    if (game.map.getObjectsOnTile(tile).some((occupier) => occupier.isBuilding() && !occupier.isDestroyed)) {
      return;
    }
    for (const building of game.getConstructionWorker(owner).placeAt(name, tile)) {
      building.setInitialBuildStatus(BuildStatus.Ready);
    }
  }
}

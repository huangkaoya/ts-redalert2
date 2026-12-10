import { ObjectType } from '../../../engine/type/ObjectType';
import { matchesScenarioHouseId, resolveScenarioHouse, type ScenarioHouseRef } from '../ScenarioHouse';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRefWithHouseName } from '../TriggerExecutor';

export type DestroyHouseObjectScope = 'all' | 'buildings' | 'land-units' | 'naval-units';

type DestroyHouseObject = {
  isDestroyed: boolean;
  mindControllableTrait?: { getOriginalOwner(): DestroyHousePlayer | undefined };
  owner: DestroyHousePlayer;
  type: ObjectType;
  rules: { naval: boolean };
};

type DestroyHousePlayer = ScenarioHouseRef & {
  startLocation?: number;
  getOwnedObjects(includeLimbo: boolean): DestroyHouseObject[];
};

type DestroyHouseObjectsRuntime = {
  getAllPlayers(): DestroyHousePlayer[];
  destroyObject(object: DestroyHouseObject, attacker: undefined, force: boolean): void;
};

const locationHouseIdBegin = 4475;
const locationHouseIdCount = 8;
const triggerOwnerHouseId = 8997;

/** FinalAlert actions 119-122: destroy a selected House's owned technos. */
export class DestroyHouseObjectsExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRefWithHouseName> {
  private readonly houseId: number;

  constructor(
    action: TriggerActionWithParams,
    trigger: TriggerRefWithHouseName,
    private readonly scope: DestroyHouseObjectScope,
  ) {
    super(action, trigger);
    this.houseId = Number(action.params[1]);
  }

  execute(game: DestroyHouseObjectsRuntime): void {
    const owner = this.resolveOwner(game);
    if (!owner) return;

    const objects = this.getTargets(game, owner);
    for (const object of objects) {
      // Destroying a transport can destroy and remove its limbo passengers too,
      // so re-check the snapshot before processing its next entry.
      if (!object.isDestroyed) game.destroyObject(object, undefined, true);
    }
  }

  private resolveOwner(game: DestroyHouseObjectsRuntime): DestroyHousePlayer | undefined {
    // -1 means no House and must not fall through to the event-side wildcard.
    if (this.houseId === -1) return undefined;
    if (this.houseId === triggerOwnerHouseId)
      return resolveScenarioHouse(game.getAllPlayers(), this.trigger.houseName);
    if (this.houseId >= locationHouseIdBegin && this.houseId < locationHouseIdBegin + locationHouseIdCount) {
      const startLocation = this.houseId - locationHouseIdBegin;
      return game.getAllPlayers().find((candidate) => candidate.startLocation === startLocation);
    }
    return game.getAllPlayers().find((candidate) => matchesScenarioHouseId(candidate, this.houseId));
  }

  private getTargets(game: DestroyHouseObjectsRuntime, originalOwner: DestroyHousePlayer): DestroyHouseObject[] {
    const includeLimbo = this.scope === 'all';
    const objects = game.getAllPlayers()
      .flatMap((player) => player.getOwnedObjects(includeLimbo))
      .filter((object) => (object.mindControllableTrait?.getOriginalOwner() ?? object.owner) === originalOwner);
    switch (this.scope) {
      case 'all':
        return objects;
      case 'buildings':
        return objects.filter((object) => object.type === ObjectType.Building);
      case 'land-units':
        return objects
          .filter((object) => object.type !== ObjectType.Building && !object.rules.naval);
      case 'naval-units':
        return objects
          .filter((object) => object.type !== ObjectType.Building && object.rules.naval);
    }
  }
}

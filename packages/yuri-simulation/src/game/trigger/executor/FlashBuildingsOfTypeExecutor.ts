import { ObjectType } from '../../../engine/type/ObjectType';
import { TriggerFlashEvent, type TriggerFlashObject } from '../../event/TriggerFlashEvent';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type FlashBuilding = TriggerFlashObject & {
  name?: string;
  type?: ObjectType;
  isDestroyed?: boolean;
  rules?: { name?: string };
};

type FlashBuildingPlayer = {
  getOwnedObjects(includeLimbo?: boolean): FlashBuilding[];
};

type FlashBuildingsRuntime = {
  getAllPlayers(): FlashBuildingPlayer[];
  events: { dispatch(event: TriggerFlashEvent): void };
};

function namesMatch(object: FlashBuilding, typeName: string): boolean {
  const wanted = typeName.toUpperCase();
  return object.name?.toUpperCase() === wanted || object.rules?.name?.toUpperCase() === wanted;
}

/** Action 131: flash every living building of the named type. */
export class FlashBuildingsOfTypeExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: FlashBuildingsRuntime): void {
    const typeName = String(this.action.params[1] ?? '').trim();
    if (!typeName) return;
    const duration = Number(this.action.params[6] ?? 0);
    const buildings = game.getAllPlayers().flatMap((player) =>
      player.getOwnedObjects(false).filter((object) =>
        !object.isDestroyed &&
        (object.type === undefined || object.type === ObjectType.Building) &&
        namesMatch(object, typeName),
      ),
    );
    if (!buildings.length) return;
    game.events.dispatch(new TriggerFlashEvent(buildings, duration));
  }
}

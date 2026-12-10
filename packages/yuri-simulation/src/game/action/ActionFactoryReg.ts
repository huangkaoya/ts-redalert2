import { OrderActionContext } from './OrderActionContext';
import { ActionType } from './ActionType';
import { NoActionFactory } from './factories/NoActionFactory';
import { PlaceBuildingActionFactory } from './factories/PlaceBuildingActionFactory';
import { SellObjectActionFactory } from './factories/SellObjectActionFactory';
import { SelectUnitsActionFactory } from './factories/SelectUnitsActionFactory';
import { OrderUnitsActionFactory } from './factories/OrderUnitsActionFactory';
import { UpdateQueueActionFactory } from './factories/UpdateQueueActionFactory';
import { DropPlayerActionFactory } from './factories/DropPlayerActionFactory';
import { ToggleRepairActionFactory } from './factories/ToggleRepairActionFactory';
import { ToggleAllianceActionFactory } from './factories/ToggleAllianceFactory';
import { ActivateSuperWeaponActionFactory } from './factories/ActivateSuperWeaponActionFactory';
import { PingLocationActionFactory } from './factories/PingLocationActionFactory';
import { RaceInputActionFactory } from './factories/RaceInputActionFactory';
import { ObserveGameActionFactory } from './factories/ObserveGameActionFactory';
import { ResignGameActionFactory } from './factories/ResignGameActionFactory';
import { DebugActionFactory } from './factories/DebugActionFactory';
import { SetTestFullMapAction } from './SetTestFullMapAction';
import type { GameActionPlayer } from './GameAction';

export interface ActionFactoryRegistry {
  registerFactory(actionType: ActionType, factory: unknown): void;
}

export interface ActionFactoryGame {
  map: object;
  raceTrait?: unknown;
  isSkirmishTestMode?(): boolean;
  setSkirmishTestFullMap?(player: GameActionPlayer, enabled: boolean): boolean;
}

let __export_ActionFactoryReg: typeof i;
class i {
  register(factory: ActionFactoryRegistry, game: ActionFactoryGame, localPlayerName: string | undefined): void {
    const orderActionContext = new OrderActionContext();
    (factory.registerFactory(ActionType.NoAction, new NoActionFactory()),
      factory.registerFactory(ActionType.PlaceBuilding, new PlaceBuildingActionFactory(game)),
      factory.registerFactory(ActionType.SellObject, new SellObjectActionFactory(game)),
      factory.registerFactory(ActionType.ToggleRepair, new ToggleRepairActionFactory(game)),
      factory.registerFactory(ActionType.SelectUnits, new SelectUnitsActionFactory(game, orderActionContext)),
      factory.registerFactory(ActionType.OrderUnits, new OrderUnitsActionFactory(game, game.map, orderActionContext)),
      factory.registerFactory(ActionType.UpdateQueue, new UpdateQueueActionFactory(game)),
      factory.registerFactory(ActionType.ToggleAlliance, new ToggleAllianceActionFactory(game)),
      factory.registerFactory(ActionType.ActivateSuperWeapon, new ActivateSuperWeaponActionFactory(game)),
      factory.registerFactory(ActionType.PingLocation, new PingLocationActionFactory(game)),
      game.raceTrait && factory.registerFactory(ActionType.RaceInput, new RaceInputActionFactory(game)),
      factory.registerFactory(ActionType.DropPlayer, new DropPlayerActionFactory(game, localPlayerName)),
      factory.registerFactory(ActionType.ObserveGame, new ObserveGameActionFactory(game)),
      factory.registerFactory(ActionType.ResignGame, new ResignGameActionFactory(game, localPlayerName)),
      factory.registerFactory(ActionType.DebugCommand, new DebugActionFactory(game)));
    if (game.isSkirmishTestMode?.() && game.setSkirmishTestFullMap) {
      const setSkirmishTestFullMap = game.setSkirmishTestFullMap.bind(game);
      factory.registerFactory(ActionType.SetTestFullMap, { create: () => new SetTestFullMapAction({ setSkirmishTestFullMap }) });
    }
  }
}
__export_ActionFactoryReg = i;
export { __export_ActionFactoryReg as ActionFactoryReg };

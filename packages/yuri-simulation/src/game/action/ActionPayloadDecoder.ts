import { ActivateSuperWeaponAction } from './ActivateSuperWeaponAction';
import { ActionType } from './ActionType';
import { DebugAction } from './DebugAction';
import { OrderUnitsAction } from './OrderUnitsAction';
import { PingLocationAction } from './PingLocationAction';
import { RaceInputAction } from './RaceInputAction';
import { PlaceBuildingAction } from './PlaceBuildingAction';
import { SelectUnitsAction } from './SelectUnitsAction';
import { SellObjectAction } from './SellObjectAction';
import { ToggleAllianceAction } from './ToggleAllianceAction';
import { ToggleRepairAction } from './ToggleRepairAction';
import { UpdateQueueAction } from './UpdateQueueAction';

let __export_ActionPayloadDecoder: typeof g;
class g {
  static decode(type: ActionType, data: Uint8Array): { type: ActionType; payload: unknown } {
    switch (type) {
      case ActionType.NoAction:
      case ActionType.DropPlayer:
      case ActionType.ObserveGame:
      case ActionType.ResignGame:
        return { type, payload: void 0 };
      case ActionType.DebugCommand:
        return { type, payload: DebugAction.decodePayload(data) };
      case ActionType.PlaceBuilding:
        return { type, payload: PlaceBuildingAction.decodePayload(data) };
      case ActionType.SellObject:
        return { type, payload: SellObjectAction.decodePayload(data) };
      case ActionType.ToggleRepair:
        return { type, payload: ToggleRepairAction.decodePayload(data) };
      case ActionType.SelectUnits:
        return { type, payload: SelectUnitsAction.decodePayload(data) };
      case ActionType.OrderUnits:
        return { type, payload: OrderUnitsAction.decodePayload(data) };
      case ActionType.UpdateQueue:
        return { type, payload: UpdateQueueAction.decodePayload(data) };
      case ActionType.ToggleAlliance:
        return { type, payload: ToggleAllianceAction.decodePayload(data) };
      case ActionType.ActivateSuperWeapon:
        return { type, payload: ActivateSuperWeaponAction.decodePayload(data) };
      case ActionType.PingLocation:
        return { type, payload: PingLocationAction.decodePayload(data) };
      case ActionType.RaceInput:
        return { type, payload: RaceInputAction.decodePayload(data) };
      default:
        throw new Error('Unsupported action type ' + type);
    }
  }
}
__export_ActionPayloadDecoder = g;
export { __export_ActionPayloadDecoder as ActionPayloadDecoder };

import { DataStream } from '../../data/DataStream';
import { AutoRepairTrait } from '../gameobject/trait/AutoRepairTrait';
import { BuildingRepairStartEvent } from '../event/BuildingRepairStartEvent';
import type { BuildingRepairStartEventPayload } from '../event/BuildingRepairStartEvent';
import { Action } from './Action';
import { ActionType } from './ActionType';

export interface ToggleRepairBuilding<Player> {
  owner: Player;
  isDestroyed: boolean;
  rules: { repairable: boolean; clickRepairable: boolean };
  healthTrait: { health: number };
  isBuilding(): boolean;
  traits: { get(constructor: typeof AutoRepairTrait): InstanceType<typeof AutoRepairTrait> };
}
export interface ToggleRepairGame<Player> {
  getWorld(): { hasObjectId(id: number): boolean };
  getObjectById(id: number): ToggleRepairBuilding<Player>;
  events: { dispatch(event: BuildingRepairStartEventPayload<ToggleRepairBuilding<Player>>): void };
}

let __export_ToggleRepairAction: typeof o;
class o<Player = unknown> extends Action {
  game: ToggleRepairGame<Player>;
  player!: Player;
  buildingId!: number;
  constructor(e: ToggleRepairGame<Player>) {
    (super(ActionType.ToggleRepair), (this.game = e));
  }
  static decodePayload(e: Uint8Array): { buildingId: number } {
    return { buildingId: new DataStream(e).readUint32() };
  }
  static encodePayload(e: { buildingId: number }): Uint8Array {
    return new DataStream(4).writeUint32(e.buildingId).toUint8Array();
  }
  unserialize(e: Uint8Array): void {
    this.buildingId = o.decodePayload(e).buildingId;
  }
  serialize(): Uint8Array {
    return o.encodePayload({ buildingId: this.buildingId });
  }
  print(): string {
    return 'Toggle repair ' + this.buildingId;
  }
  process(): void {
    var e = this.player;
    if (this.game.getWorld().hasObjectId(this.buildingId)) {
      let t = this.game.getObjectById(this.buildingId);
      if (
        t.isBuilding() &&
        e === t.owner &&
        !t.isDestroyed &&
        t.rules.repairable &&
        t.rules.clickRepairable &&
        100 !== t.healthTrait.health
      ) {
        let e = t.traits.get(AutoRepairTrait);
        (e.setDisabled(!e.isDisabled()),
          e.isDisabled() || this.game.events.dispatch(new BuildingRepairStartEvent(t)));
      }
    }
  }
}
__export_ToggleRepairAction = o;
export { __export_ToggleRepairAction as ToggleRepairAction };

import { DataStream } from '../../data/DataStream';
import { Action } from './Action';
import { ActionType } from './ActionType';
import { ORDER_UNIT_LIMIT } from './OrderUnitsAction';
import type { SelectableUnit } from '../gameobject/selection/UnitSelectionLite';

export interface SelectUnitsPlayer<Unit> {
  getOwnedObjectById(id: number): Unit | undefined;
}
export interface SelectUnitsGame<Player, Unit> {
  getWorld(): { hasObjectId(id: number): boolean; getObjectById(id: number): Unit };
}
export interface SelectUnitsContext<Player, Unit> {
  getOrCreateSelection(player: Player): { update(units: Unit[]): void };
}

let __export_SelectUnitsAction: typeof n;
class n<Player extends SelectUnitsPlayer<Unit>, Unit extends SelectableUnit<Player, Unit> & { isTechno(): boolean; locomotorLiftTrait?: { isLifted(): boolean } }> extends Action {
  _unitIds!: number[];
  game: SelectUnitsGame<Player, Unit>;
  orderActionContext: SelectUnitsContext<Player, Unit>;
  player!: Player;
  get unitIds(): number[] {
    return this._unitIds;
  }
  set unitIds(e: number[]) {
    this._unitIds = e.slice(0, ORDER_UNIT_LIMIT);
  }
  constructor(e: SelectUnitsGame<Player, Unit>, t: SelectUnitsContext<Player, Unit>) {
    (super(ActionType.SelectUnits), (this.game = e), (this.orderActionContext = t));
  }
  static decodePayload(e: Uint8Array): { unitIds: number[] } {
    const t = new DataStream(e);
    const unitIds = new Array(e.byteLength / 4);
    for (let i = 0; i < e.byteLength / 4; i++) unitIds[i] = t.readUint32();
    return { unitIds };
  }
  static encodePayload(e: { unitIds: number[] }): Uint8Array {
    const t = new DataStream(4 * e.unitIds.length);
    t.dynamicSize = !1;
    for (const id of e.unitIds) t.writeUint32(id);
    return t.toUint8Array();
  }
  unserialize(e: Uint8Array): void {
    this.unitIds = n.decodePayload(e).unitIds;
  }
  serialize(): Uint8Array {
    return n.encodePayload({ unitIds: this.unitIds });
  }
  print(): string {
    return `Select unit(s) [${this.unitIds.join(',')}]`;
  }
  process(): void {
    let e = this.player,
      i: Unit[] = [];
    for (var r of this.unitIds) {
      let t = e.getOwnedObjectById(r);
      if (!t && this.game.getWorld().hasObjectId(r)) {
        let e = this.game.getWorld().getObjectById(r);
        e.isTechno() && (t = e);
      }
      if (t && !t.locomotorLiftTrait?.isLifted()) i.push(t);
    }
    this.orderActionContext.getOrCreateSelection(e).update(i);
  }
}
__export_SelectUnitsAction = n;
export { __export_SelectUnitsAction as SelectUnitsAction };

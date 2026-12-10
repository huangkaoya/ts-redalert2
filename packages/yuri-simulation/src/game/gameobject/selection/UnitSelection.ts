import * as SelectionModelModule from './SelectionModel';
import type { SelectionModelObject } from './SelectionModel';
import { SelectionLevel } from './SelectionLevel';
import { fnv32a } from '../../../util/math';

export interface UnitSelectionObject extends SelectionModelObject {
  id: number;
  isDestroyed: boolean;
  isCrashing: boolean;
  isDisposed: boolean;
  isSpawned: boolean;
}

type UnitCollection<Unit> = { forEach(callback: (unit: Unit) => void): void };

let __export_UnitSelection: typeof s;
class s<Unit extends UnitSelectionObject = UnitSelectionObject> {
  selectedUnits: Set<Unit>;
  selectionModelsByUnit: Map<Unit, InstanceType<typeof SelectionModelModule.SelectionModel>>;
  groups: Map<number, Set<Unit>>;
  hashNeedsUpdate: boolean;
  hash: number | undefined;

  constructor() {
    ((this.selectedUnits = new Set()),
      (this.selectionModelsByUnit = new Map()),
      (this.groups = new Map()),
      (this.hashNeedsUpdate = !0));
  }
  getOrCreateSelectionModel(e: Unit): InstanceType<typeof SelectionModelModule.SelectionModel> {
    let t = this.selectionModelsByUnit.get(e);
    return (t || ((t = new SelectionModelModule.SelectionModel(e)), this.selectionModelsByUnit.set(e, t)), t);
  }
  deselectAll(): void {
    (this.selectedUnits.forEach((e) => this.selectionModelsByUnit.get(e)?.setSelected(!1)),
      this.selectedUnits.clear(),
      (this.hashNeedsUpdate = !0));
  }
  addToSelection(e: Unit): void {
    (this.selectedUnits.add(e), this.getOrCreateSelectionModel(e).setSelected(!0), (this.hashNeedsUpdate = !0));
  }
  removeFromSelection(e: UnitCollection<Unit>): void {
    (e.forEach((e) => {
      (this.selectedUnits.delete(e), this.getOrCreateSelectionModel(e).setSelected(!1));
    }),
      (this.hashNeedsUpdate = !0));
  }
  getSelectedUnits(): Unit[] {
    return [...this.selectedUnits].filter((e) => !e.isDestroyed && !e.isCrashing && !e.isDisposed && e.isSpawned);
  }
  isSelected(e: Unit): boolean {
    return this.selectedUnits.has(e);
  }
  resetUnitState(unit: Unit): void {
    this.selectionModelsByUnit.get(unit)?.setSelectionLevel(SelectionLevel.None);
    this.selectedUnits.delete(unit);
    this.removeUnitsFromGroup([unit]);
    this.hashNeedsUpdate = true;
  }
  cleanupUnit(unit: Unit): void {
    this.resetUnitState(unit);
    this.selectionModelsByUnit.delete(unit);
  }
  updateHash(): void {
    this.hash = fnv32a([...this.selectedUnits].map((e) => e.id));
  }
  getHash(): number {
    return (this.hashNeedsUpdate && (this.updateHash(), (this.hashNeedsUpdate = !1)), this.hash!);
  }
  createGroup(e: number): void {
    this.addUnitsToGroup(e, this.getSelectedUnits());
  }
  addUnitsToGroup(e: number, t: Iterable<Unit>, i = !0): void {
    this.removeUnitsFromGroup(t);
    let r = this.groups.get(e);
    (r || ((r = new Set()), this.groups.set(e, r)),
      i &&
        ([...r.values()].forEach((e) => this.selectionModelsByUnit.get(e)?.setControlGroupNumber(void 0)), r.clear()));
    for (const s of t) (r.add(s), this.getOrCreateSelectionModel(s).setControlGroupNumber(e));
  }
  addGroupToSelection(e: number): void {
    if (this.groups.has(e)) for (const t of [...this.groups.get(e)!]) this.addToSelection(t);
  }
  selectGroup(e: number): void {
    (this.deselectAll(), this.addGroupToSelection(e));
  }
  getGroupUnits(e: number): Unit[] {
    return [...(this.groups.get(e) ?? [])];
  }
  removeUnitsFromGroup(e: Iterable<Unit>): void {
    for (const t of this.groups.values())
      for (const i of e) (t.delete(i), this.selectionModelsByUnit.get(i)?.setControlGroupNumber(void 0));
  }
}
__export_UnitSelection = s;
export { __export_UnitSelection as UnitSelection };

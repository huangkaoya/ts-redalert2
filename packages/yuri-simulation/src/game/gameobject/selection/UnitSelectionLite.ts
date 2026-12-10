export interface SelectableUnit<Player, Unit = unknown> {
  owner: Player & { isControlledBy?(controller: Player): boolean };
  rules: { selectable: boolean };
  isDisposed: boolean;
  replacedBy?: Unit;
  isDestroyed: boolean;
  isCrashing: boolean;
}

export interface UnitSelectionLiteLike<Player, Unit extends SelectableUnit<Player, Unit>> {
  update(units: Unit[]): void;
  getSelectedUnits(): Unit[];
  isSelected(unit: Unit): boolean;
}

let __export_UnitSelectionLite: typeof i;
class i<Player, Unit extends SelectableUnit<Player, Unit>> implements UnitSelectionLiteLike<Player, Unit> {
  player: Player;
  selectedUnits: Set<Unit>;

  constructor(player: Player) {
    ((this.player = player), (this.selectedUnits = new Set()));
  }
  update(units: Unit[]): void {
    var unit,
      otherOwnerUnit = [...units].reverse().find((candidate) =>
        candidate.owner !== this.player && candidate.owner.isControlledBy?.(this.player) !== true);
    (otherOwnerUnit && (units = [otherOwnerUnit]), this.selectedUnits.clear());
    for (unit of units) unit.rules.selectable && this.selectedUnits.add(unit);
  }
  getSelectedUnits(): Unit[] {
    return [...this.selectedUnits]
      .map((unit) => (unit.isDisposed && unit.replacedBy ? unit.replacedBy : unit))
      .filter((unit) => !unit.isDestroyed && !unit.isCrashing);
  }
  isSelected(unit: Unit): boolean {
    return this.selectedUnits.has(unit);
  }
}
__export_UnitSelectionLite = i;
export { __export_UnitSelectionLite as UnitSelectionLite };

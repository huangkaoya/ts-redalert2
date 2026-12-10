import { SelectionLevel } from './SelectionLevel';

export interface SelectionModelObject {
  rules: { wall: boolean; selectable: boolean };
  isBuilding(): boolean;
}

let __export_SelectionModel: typeof r;
class r {
  selectionLevel: SelectionLevel;
  maxSelectionLevel: SelectionLevel;
  controlGroupNumber: number | undefined;

  constructor(object: SelectionModelObject) {
    ((this.selectionLevel = SelectionLevel.None),
      object.isBuilding() && object.rules.wall
        ? (this.maxSelectionLevel = SelectionLevel.None)
        : (this.maxSelectionLevel = object.rules.selectable
            ? SelectionLevel.Selected | SelectionLevel.Hover
            : SelectionLevel.Hover));
  }
  getSelectionLevel(): SelectionLevel {
    return this.selectionLevel;
  }
  setSelectionLevel(selectionLevel: SelectionLevel): void {
    this.selectionLevel = Math.min(this.maxSelectionLevel, selectionLevel);
  }
  setHover(hovered: boolean): void {
    this.setSelectionLevel(
      hovered ? this.selectionLevel | SelectionLevel.Hover : this.selectionLevel & ~SelectionLevel.Hover,
    );
  }
  setSelected(selected: boolean): void {
    this.setSelectionLevel(
      selected ? this.selectionLevel | SelectionLevel.Selected : this.selectionLevel & ~SelectionLevel.Selected,
    );
  }
  isHovered(): boolean {
    return Boolean(this.selectionLevel & SelectionLevel.Hover);
  }
  isSelected(): boolean {
    return this.selectionLevel >= SelectionLevel.Selected;
  }
  getControlGroupNumber(): number | undefined {
    return this.controlGroupNumber;
  }
  setControlGroupNumber(controlGroupNumber: number | undefined): void {
    this.controlGroupNumber = controlGroupNumber;
  }
};
__export_SelectionModel = r;
export { __export_SelectionModel as SelectionModel };

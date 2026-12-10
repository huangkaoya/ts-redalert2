import type { CameraPanController, CenterableUnit, MapPanningHelper, MapTilePosition, SelectGroupSelectionHandler, TargetLinesController } from './CenterCameraTypes';

let __export_SelectGroupCmd: typeof i;
class i {
  groupNum: number;
  unitSelectionHandler: SelectGroupSelectionHandler;
  targetLines: TargetLinesController;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;
  lastSelectTime: number | undefined;

  constructor(groupNum: number, unitSelectionHandler: SelectGroupSelectionHandler, targetLines: TargetLinesController, mapPanningHelper: MapPanningHelper, cameraPan: CameraPanController) {
    ((this.groupNum = groupNum),
      (this.unitSelectionHandler = unitSelectionHandler),
      (this.targetLines = targetLines),
      (this.mapPanningHelper = mapPanningHelper),
      (this.cameraPan = cameraPan));
  }

  execute(): void {
    (this.unitSelectionHandler.selectGroup(this.groupNum), this.targetLines.forceShow());
    const time = performance.now();
    let wasSelectedRecently = true;
    if (!this.lastSelectTime || 400 < time - this.lastSelectTime) {
      wasSelectedRecently = false;
      this.lastSelectTime = time;
    }
    if (!wasSelectedRecently) return;
    const selectedUnits = this.unitSelectionHandler.getSelectedUnits();
    if (!selectedUnits.length) return;
    const panTile = this.computePanTile(selectedUnits);
    const pan = this.mapPanningHelper.computeCameraPanFromTile(panTile.rx, panTile.ry);
    this.cameraPan.setPan(pan);
  }

  computePanTile(units: CenterableUnit[]): MapTilePosition {
    return {
      rx: Math.floor(units.reduce((total, unit) => total + unit.tile.rx, 0) / units.length),
      ry: Math.floor(units.reduce((total, unit) => total + unit.tile.ry, 0) / units.length),
    };
  }
}
__export_SelectGroupCmd = i;
export { __export_SelectGroupCmd as SelectGroupCmd };

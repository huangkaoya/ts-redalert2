import type { CameraPanController, CenterableUnit, CenterGroupSelectionHandler, MapPanningHelper, MapTilePosition } from './CenterCameraTypes';

let __export_CenterGroupCmd: typeof i;
class i {
  groupNum: number;
  unitSelectionHandler: CenterGroupSelectionHandler;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;

  constructor(groupNum: number, unitSelectionHandler: CenterGroupSelectionHandler, mapPanningHelper: MapPanningHelper, cameraPan: CameraPanController) {
    ((this.groupNum = groupNum), (this.unitSelectionHandler = unitSelectionHandler), (this.mapPanningHelper = mapPanningHelper), (this.cameraPan = cameraPan));
  }
  execute(): void {
    this.unitSelectionHandler.selectGroup(this.groupNum);
    const groupUnits = this.unitSelectionHandler.getGroupUnits(this.groupNum);
    if (groupUnits.length) {
      const panTile = this.computePanTile(groupUnits);
      const pan = this.mapPanningHelper.computeCameraPanFromTile(panTile.rx, panTile.ry);
      this.cameraPan.setPan(pan);
    }
  }
  computePanTile(e: CenterableUnit[]): MapTilePosition {
    return {
      rx: Math.floor(e.reduce((e, t) => e + t.tile.rx, 0) / e.length),
      ry: Math.floor(e.reduce((e, t) => e + t.tile.ry, 0) / e.length),
    };
  }
}
__export_CenterGroupCmd = i;
export { __export_CenterGroupCmd as CenterGroupCmd };

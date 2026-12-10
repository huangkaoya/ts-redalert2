import type { CameraPanController, CenterableUnit, CenterViewSelectionHandler, MapPanningHelper, MapTilePosition } from './CenterCameraTypes';

let __export_CenterViewCmd: typeof i;
class i {
  unitSelectionHandler: CenterViewSelectionHandler;
  mapPanningHelper: MapPanningHelper;
  cameraPan: CameraPanController;

  constructor(unitSelectionHandler: CenterViewSelectionHandler, mapPanningHelper: MapPanningHelper, cameraPan: CameraPanController) {
    ((this.unitSelectionHandler = unitSelectionHandler), (this.mapPanningHelper = mapPanningHelper), (this.cameraPan = cameraPan));
  }
  execute(): void {
    const selectedUnits = this.unitSelectionHandler.getSelectedUnits();
    if (selectedUnits.length) {
      const panTile = this.computePanTile(selectedUnits);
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
__export_CenterViewCmd = i;
export { __export_CenterViewCmd as CenterViewCmd };

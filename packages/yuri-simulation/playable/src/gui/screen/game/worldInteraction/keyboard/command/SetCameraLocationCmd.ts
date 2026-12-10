type CameraPan<Location> = {
  getPan(): Location;
};

type CameraLocations<Location> = {
  set(index: number, location: Location): unknown;
};

let __export_SetCameraLocationCmd: typeof i;
class i<Location> {
  cameraPan: CameraPan<Location>;
  cameraLocations: CameraLocations<Location>;
  idx: number;

  constructor(cameraPan: CameraPan<Location>, cameraLocations: CameraLocations<Location>, idx: number) {
    ((this.cameraPan = cameraPan), (this.cameraLocations = cameraLocations), (this.idx = idx));
  }

  execute(): void {
    this.cameraLocations.set(this.idx, this.cameraPan.getPan());
  }
}
__export_SetCameraLocationCmd = i;
export { __export_SetCameraLocationCmd as SetCameraLocationCmd };

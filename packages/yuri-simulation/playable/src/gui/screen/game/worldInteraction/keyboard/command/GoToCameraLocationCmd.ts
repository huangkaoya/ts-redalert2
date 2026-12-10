type CameraPan<Location> = {
  setPan(location: Location): void;
};

type CameraLocations<Location> = {
  get(index: number): Location | undefined;
};

let __export_GoToCameraLocationCmd: typeof i;
class i<Location> {
  cameraPan: CameraPan<Location>;
  cameraLocations: CameraLocations<Location>;
  idx: number;
  defaultLocation: Location | undefined;

  constructor(cameraPan: CameraPan<Location>, cameraLocations: CameraLocations<Location>, idx: number, defaultLocation?: Location) {
    ((this.cameraPan = cameraPan), (this.cameraLocations = cameraLocations), (this.idx = idx), (this.defaultLocation = defaultLocation));
  }

  execute(): void {
    const location = this.cameraLocations.get(this.idx) || this.defaultLocation;
    location && this.cameraPan.setPan(location);
  }
}
__export_GoToCameraLocationCmd = i;
export { __export_GoToCameraLocationCmd as GoToCameraLocationCmd };

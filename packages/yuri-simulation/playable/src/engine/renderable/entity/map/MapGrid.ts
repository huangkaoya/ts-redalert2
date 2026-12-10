import { Coords } from '../../../../game/Coords';
import { IsoCoords } from '../../../IsoCoords';

interface MapGridSize {
  width: number;
  height: number;
}

interface MapGridObject {
  matrixAutoUpdate: boolean;
  rotation: { x: number };
  position: { x: number; y: number; z: number };
  add(object: unknown): void;
  updateMatrix(): void;
}

interface MapGridThreeGlobal {
  PlaneGeometry: new (width: number, height: number, widthSegments: number, heightSegments: number) => unknown;
  MeshBasicMaterial: new (parameters: { color: number; wireframe: boolean; side: unknown }) => unknown;
  Mesh: new (geometry: unknown, material: unknown) => MapGridObject;
  Object3D: new () => MapGridObject;
  DoubleSide: unknown;
}

function getThree(): MapGridThreeGlobal {
  return THREE as never as MapGridThreeGlobal;
}

let __export_MapGrid: typeof i;
class i {
  size: MapGridSize;
  target!: MapGridObject;

  constructor(e: MapGridSize) {
    ((this.size = e), this.build());
  }
  build(): void {
    const size = this.size;
    const tileSize = Coords.getWorldTileSize();
    const topLeft = IsoCoords.screenTileToWorld(0, 0);
    const bottomRight = IsoCoords.screenTileToWorld(size.width, size.height);
    const bottomLeft = IsoCoords.screenTileToWorld(0, size.height);
    const topRight = IsoCoords.screenTileToWorld(size.width, 0);
    const width = bottomRight.x - topLeft.x;
    const height = bottomLeft.y - topRight.y;
    const geometry = new (getThree().PlaneGeometry)(width, height, width / tileSize, height / tileSize);
    const material = new (getThree().MeshBasicMaterial)({
        color: 9474192,
        wireframe: !0,
        side: getThree().DoubleSide,
      });
    const mesh = new (getThree().Mesh)(geometry, material);
    ((mesh.matrixAutoUpdate = !1), (mesh.rotation.x = Math.PI / 2), mesh.updateMatrix());
    const target = new (getThree().Object3D)();
    ((target.matrixAutoUpdate = !1),
      target.add(mesh),
      (target.position.x = width / 2),
      (target.position.z = height / 2),
      (target.position.y = -1 * Coords.ISO_WORLD_SCALE),
      target.updateMatrix(),
      (this.target = target));
  }
  get3DObject(): MapGridObject {
    return this.target;
  }
  create3DObject(): void {}
  update(): void {}
}
__export_MapGrid = i;
export { __export_MapGrid as MapGrid };

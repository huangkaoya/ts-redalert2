import { Coords } from '../../../../game/Coords';
import { ZoneType } from '../../../../game/gameobject/unit/ZoneType';
import { StanceType } from '../../../../game/gameobject/infantry/StanceType';
import { BatchedMesh as BatchedMeshImpl } from '../../../gfx/batch/BatchedMesh';

interface BlobGeometry {
  dispose(): void;
}

interface BlobMaterial {}

interface BlobMesh extends ThreeObject3DLike {
  rotation: ThreeEulerLike & { x: number };
  matrixAutoUpdate: boolean;
  visible: boolean;
  position: ThreeVector3Like & { y: number };
  updateMatrix(): void;
}

interface BlobThreeRuntime {
  CircleBufferGeometry: new (radius: number) => BlobGeometry;
  Mesh: new (geometry: BlobGeometry, material: BlobMaterial) => BlobMesh;
  MeshBasicMaterial: new (parameters: { color: number; transparent: boolean; opacity: number; alphaTest: number }) => BlobMaterial;
}

interface BlobGameObject {
  zone: ZoneType;
  tile: { z: number; onBridgeLandType: boolean };
  tileElevation: number;
  stance: StanceType;
  position: { getBridgeBelow(): { tileElevation: number } | undefined };
  isInfantry(): boolean;
}

type BlobMeshConstructor = new (geometry: BlobGeometry, material: BlobMaterial) => BlobMesh;

const ThreeRuntime = THREE as never as BlobThreeRuntime;
const BatchedMesh = BatchedMeshImpl as unknown as BlobMeshConstructor;

let __export_BlobShadow: typeof BlobShadow;
class BlobShadow {
  static geometries = new Map<number, BlobGeometry>();
  static mat = new ThreeRuntime.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.5, alphaTest: 0 });

  gameObject: BlobGameObject;
  radius: number;
  useMeshInstancing: boolean;
  obj: BlobMesh | undefined;
  lastTileZ: number | undefined;
  lastTileElevation: number | undefined;
  lastBridgeBelow: boolean | undefined;

  constructor(gameObject: BlobGameObject, radius: number, useMeshInstancing: boolean) {
    ((this.gameObject = gameObject), (this.radius = radius), (this.useMeshInstancing = useMeshInstancing));
  }

  get3DObject(): BlobMesh | undefined { return this.obj; }

  create3DObject(): void {
    if (!this.obj) {
      let geometry = BlobShadow.geometries.get(this.radius);
      (geometry ||
        ((geometry = new ThreeRuntime.CircleBufferGeometry(this.radius * Coords.ISO_WORLD_SCALE)), BlobShadow.geometries.set(this.radius, geometry)),
        (this.obj = new (this.useMeshInstancing ? BatchedMesh : ThreeRuntime.Mesh)(geometry, BlobShadow.mat)),
        (this.obj.rotation.x = -Math.PI / 2),
        (this.obj.matrixAutoUpdate = false));
    }
  }

  update(_time: number, _delta = 0): void {
    const object = this.obj!;
    const visible = this.gameObject.zone === ZoneType.Air || (this.gameObject.isInfantry() && this.gameObject.stance === StanceType.Paradrop);
    (object.visible = visible) &&
      (() => {
        const tileZ = this.gameObject.tile.z;
        const tileElevation = this.gameObject.tileElevation;
        const bridgeBelow = !!this.gameObject.tile.onBridgeLandType;
        if (tileZ === this.lastTileZ && tileElevation === this.lastTileElevation && bridgeBelow === this.lastBridgeBelow) return;
        ((this.lastTileZ = tileZ), (this.lastTileElevation = tileElevation), (this.lastBridgeBelow = bridgeBelow));
        const bridge = this.gameObject.position.getBridgeBelow();
        ((object.position.y =
          Coords.tileHeightToWorld(-tileElevation) +
          (bridge ? Coords.tileHeightToWorld(bridge.tileElevation) + 0.01 * Coords.ISO_WORLD_SCALE : 0)),
          object.updateMatrix());
      })();
  }

  dispose(): void {}
}
__export_BlobShadow = BlobShadow;
export { __export_BlobShadow as BlobShadow };

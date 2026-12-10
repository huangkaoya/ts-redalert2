import type { RenderableChild, RenderableChildObject } from '../../gfx/RenderableContainer';
import { Coords } from '../../../game/Coords';
import type { FxContainer } from './FxTypes';

interface TeslaColor extends ThreeColorLike {
  getHex(): number;
}

interface TeslaBolt {
  update(time: number): void;
}

interface TeslaMaterial extends ThreeMaterialLike {}

interface TeslaMesh extends RenderableChildObject {
  geometry: TeslaBolt & { dispose(): void };
  material: TeslaMaterial;
}

interface TeslaTarget extends RenderableChildObject {
  name: string;
  add(object: TeslaMesh): void;
}

interface TeslaThreeRuntime {
  Object3D: new () => TeslaTarget;
  LightningStrike: new (parameters: {
    sourceOffset: ThreeVector3Like;
    destOffset: ThreeVector3Like;
    radius0: number;
    radius1: number;
    isEternal: boolean;
    timeScale: number;
    propagationTimeFactor: number;
    vanishingTimeFactor: number;
    ramification: number;
    roughness: number;
    straightness: number;
  }) => TeslaBolt & { dispose(): void };
  MeshBasicMaterial: new (parameters: { color: number }) => TeslaMaterial;
  Mesh: new (geometry: TeslaBolt & { dispose(): void }, material: TeslaMaterial) => TeslaMesh;
}

const ThreeRuntime = THREE as never as TeslaThreeRuntime;

let __export_TeslaFx: typeof TeslaFx;
class TeslaFx implements RenderableChild {
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  primaryColor: TeslaColor;
  secondaryColor: TeslaColor;
  durationSeconds: number;
  bolts: TeslaBolt[];
  boltMeshes: TeslaMesh[];
  container: FxContainer | undefined;
  target: TeslaTarget | undefined;
  firstUpdateMillis: number | undefined;
  timeLeft: number | undefined;

  constructor(sourcePos: ThreeVector3Like, targetPos: ThreeVector3Like, primaryColor: TeslaColor, secondaryColor: TeslaColor, durationSeconds: number) {
    ((this.sourcePos = sourcePos),
      (this.targetPos = targetPos),
      (this.primaryColor = primaryColor),
      (this.secondaryColor = secondaryColor),
      (this.durationSeconds = durationSeconds),
      (this.bolts = []),
      (this.boltMeshes = []));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  get3DObject(): TeslaTarget | undefined {
    return this.target;
  }

  create3DObject(): void {
    if (!this.target) {
      ((this.target = new ThreeRuntime.Object3D()), (this.target.name = 'fx_tesla'));
      const primaryColor = this.primaryColor.getHex();
      const colors = [primaryColor, primaryColor, this.secondaryColor.getHex()];
      colors.forEach((color) => {
        try {
          const { mesh, bolt } = this.createBolt(color);
          (this.boltMeshes.push(mesh), this.bolts.push(bolt), this.target!.add(mesh));
        } catch (error) {
          console.warn("Couldn't create lightning FX", [error]);
        }
      });
    }
  }

  update(time: number): void {
    this.firstUpdateMillis || (this.firstUpdateMillis = time);
    const elapsedSeconds = (time - this.firstUpdateMillis) / 1e3;
    this.timeLeft = Math.max(0, 1 - elapsedSeconds / this.durationSeconds);
    try {
      this.bolts.forEach((bolt) => bolt.update(elapsedSeconds));
    } catch (error) {
      console.warn("Couldn't update lightning FX", [error]);
    }
    this.isFinished() && (this.container!.remove(this), this.dispose());
  }

  createBolt(color: number): { mesh: TeslaMesh; bolt: TeslaBolt } {
    const source = this.sourcePos.clone();
    const target = this.targetPos.clone();
    const bolt = new ThreeRuntime.LightningStrike({
      sourceOffset: source,
      destOffset: target,
      radius0: 0.3 * Coords.ISO_WORLD_SCALE,
      radius1: 0.3 * Coords.ISO_WORLD_SCALE,
      isEternal: true,
      timeScale: 2,
      propagationTimeFactor: 0.05,
      vanishingTimeFactor: 0.95,
      ramification: 0,
      roughness: 0.85,
      straightness: 0.7,
    });
    const material = new ThreeRuntime.MeshBasicMaterial({
      color,
    });
    return {
      mesh: new ThreeRuntime.Mesh(bolt, material),
      bolt,
    };
  }

  isFinished(): boolean {
    return this.timeLeft === 0;
  }

  dispose(): void {
    this.boltMeshes.forEach((mesh) => {
      (mesh.geometry.dispose(), mesh.material.dispose());
    });
  }
}
__export_TeslaFx = TeslaFx;
export { __export_TeslaFx as TeslaFx };

import { Coords } from '../../../game/Coords';
import type { RenderableChild, RenderableChildObject } from '../../gfx/RenderableContainer';
import type { FxContainer } from './FxTypes';

interface MindControlColor extends ThreeColorLike {
  clone(): MindControlColor;
  lerp(color: ThreeColorLike, alpha: number): MindControlColor;
}

interface MindControlGeometry {
  dispose(): void;
}

interface MindControlMesh extends RenderableChildObject {
  name: string;
  renderOrder: number;
  geometry: MindControlGeometry;
  material: ThreeMaterialLike;
}

interface MindControlThreeRuntime {
  Color: new (color?: number) => MindControlColor;
  Vector3: new () => ThreeVector3Like & { lerpVectors(start: ThreeVector3Like, end: ThreeVector3Like, alpha: number): ThreeVector3Like };
  BufferGeometry: new () => MindControlGeometry & { addAttribute(name: string, attribute: unknown): void };
  BufferAttribute: new (array: Float32Array, itemSize: number) => unknown;
  LineBasicMaterial: new (parameters: { vertexColors: unknown; transparent: boolean }) => ThreeMaterialLike;
  Line: new (geometry: MindControlGeometry, material: ThreeMaterialLike) => MindControlMesh;
  VertexColors: unknown;
}

const ThreeRuntime = THREE as never as MindControlThreeRuntime;

let __export_MindControlLinkFx: typeof MindControlLinkFx;
class MindControlLinkFx implements RenderableChild {
  sourcePos: ThreeVector3Like;
  targetPos: ThreeVector3Like;
  color: MindControlColor;
  heightTiles: number;
  colorAnimProgress: number;
  container: FxContainer | undefined;
  lineMesh: MindControlMesh | undefined;
  lastUpdate: number | undefined;

  constructor(sourcePos: ThreeVector3Like, targetPos: ThreeVector3Like, color: MindControlColor, heightTiles: number) {
    ((this.sourcePos = sourcePos),
      (this.targetPos = targetPos),
      (this.color = color),
      (this.heightTiles = heightTiles),
      (this.colorAnimProgress = 0));
  }

  setContainer(container: FxContainer): void {
    this.container = container;
  }

  get3DObject(): MindControlMesh | undefined {
    return this.lineMesh;
  }

  create3DObject(): void {
    this.lineMesh || ((this.lineMesh = this.createObject()), (this.lineMesh.name = 'fx_mclink'));
  }

  updateEndpoints(sourcePos: ThreeVector3Like, targetPos: ThreeVector3Like): void {
    const changed = !sourcePos.equals(this.sourcePos) || !targetPos.equals(this.targetPos);
    ((this.sourcePos = sourcePos),
      (this.targetPos = targetPos),
      changed &&
        this.lineMesh &&
        (this.lineMesh.geometry.dispose(),
        (this.lineMesh.geometry = this.createLineGeometry(
          this.sourcePos,
          this.targetPos,
          this.heightTiles,
          this.color,
          this.colorAnimProgress,
        ))));
  }

  update(time: number): void {
    (this.lastUpdate ?? (this.lastUpdate = time),
      (this.colorAnimProgress += (time - this.lastUpdate) / 1e3),
      (this.colorAnimProgress -= Math.floor(this.colorAnimProgress)),
      (this.lastUpdate = time),
      this.lineMesh!.geometry.dispose(),
      (this.lineMesh!.geometry = this.createLineGeometry(
        this.sourcePos,
        this.targetPos,
        this.heightTiles,
        this.color,
        this.colorAnimProgress,
      )));
  }

  createObject(): MindControlMesh {
    const geometry = this.createLineGeometry(this.sourcePos, this.targetPos, this.heightTiles, this.color, this.colorAnimProgress);
    const material = new ThreeRuntime.LineBasicMaterial({
      vertexColors: ThreeRuntime.VertexColors,
      transparent: true,
    });
    const mesh = new ThreeRuntime.Line(geometry, material);
    return ((mesh.renderOrder = 1e6), mesh);
  }

  createLineGeometry(source: ThreeVector3Like, target: ThreeVector3Like, heightTiles: number, color: MindControlColor, colorAnimProgress: number): MindControlGeometry {
    const white = new ThreeRuntime.Color(16777215);
    const colorHead = 1.5 * colorAnimProgress;
    const distance = target.clone().sub(source).length() / Coords.LEPTONS_PER_TILE;
    const sampleCount = Math.floor(15 * distance);
    // Preserve the original allocation: the inclusive loop below intentionally
    // retains the legacy final-sample truncation documented in type-convergence-bugs.md.
    const positions = new Float32Array(3 * sampleCount);
    const colors = new Float32Array(3 * sampleCount);
    const point = new ThreeRuntime.Vector3();
    for (let index = 0; index <= sampleCount; index++) {
      const progress = index / sampleCount;
      (point.lerpVectors(source, target, progress),
        (point.y += Coords.LEPTONS_PER_TILE / 4 + heightTiles * Coords.LEPTONS_PER_TILE * Math.sin(progress * Math.PI)),
        (positions[3 * index] = point.x),
        (positions[3 * index + 1] = point.y),
        (positions[3 * index + 2] = point.z));
      let sampleColor = color;
      (progress < colorHead && colorHead - 0.5 <= progress && (sampleColor = color.clone().lerp(white, (progress - (colorHead - 0.5)) / 0.5)),
        (colors[3 * index] = sampleColor.r),
        (colors[3 * index + 1] = sampleColor.g),
        (colors[3 * index + 2] = sampleColor.b));
    }
    const geometry = new ThreeRuntime.BufferGeometry();
    return (
      geometry.addAttribute('position', new ThreeRuntime.BufferAttribute(positions, 3)),
      geometry.addAttribute('color', new ThreeRuntime.BufferAttribute(colors, 3)),
      geometry
    );
  }

  removeAndDispose(): void {
    (this.container!.remove(this), this.dispose());
  }

  dispose(): void {
    this.lineMesh && (this.lineMesh.geometry.dispose(), this.lineMesh.material.dispose());
  }
}
__export_MindControlLinkFx = MindControlLinkFx;
export { __export_MindControlLinkFx as MindControlLinkFx };

import { rotateVec2 } from '../../../../game/math/geometry';
import type { RenderableChild } from '../../../gfx/RenderableContainer';
import type { FxContainer } from '../../fx/FxTypes';

interface DesignatorTarget {
  isDestroyed?: boolean;
  position: { worldPosition: ThreeVector3Like };
}

interface DesignatorSource extends DesignatorTarget {
  art: { primaryFireFlh: { forward: number; lateral: number; vertical: number } };
  direction: number;
  airstrikeTrait: { getTarget(): DesignatorTarget | undefined };
}

class AirstrikeDesignatorLine implements RenderableChild {
  private container: FxContainer | undefined;
  private line: ThreeLineSegmentsLike | undefined;

  constructor(private readonly source: DesignatorSource, private readonly target: DesignatorTarget) {}

  setContainer(container: FxContainer): void { this.container = container; }
  get3DObject(): ThreeLineSegmentsLike | undefined { return this.line; }

  create3DObject(): void {
    const geometry = new THREE.Geometry();
    geometry.vertices.push(new THREE.Vector3(), new THREE.Vector3());
    geometry.colors.push(new THREE.Color(), new THREE.Color());
    const material = new THREE.LineBasicMaterial({ vertexColors: THREE.VertexColors, depthWrite: false });
    this.line = new THREE.LineSegments(geometry, material);
    this.line.name = 'fx_airstrike_designator';
    this.line.frustumCulled = false;
    this.update(0);
  }

  update(time: number): void {
    if (!this.line) return;
    const geometry = this.line.geometry as ThreeLegacyGeometryLike & { verticesNeedUpdate: boolean };
    const step = Math.floor(time / 128);
    const start = this.source.position.worldPosition;
    const end = this.target.position.worldPosition;
    const flh = this.source.art.primaryFireFlh;
    const offset = rotateVec2(new THREE.Vector2(flh.lateral, flh.forward), this.source.direction);
    geometry.vertices[0].set(start.x + offset.x, start.y + flh.vertical, start.z - offset.y);
    geometry.vertices[1].set(end.x + 15 * Math.cos(step * 0.37), end.y, end.z + 15 * Math.sin(step));
    geometry.verticesNeedUpdate = true;
    const intensity = Math.round(230 + 40 * Math.sin(step * 2.19));
    const red = Math.min(255, intensity);
    const green = Math.max(0, Math.floor((intensity - 256) * 55 / 7));
    const blue = Math.max(0, Math.floor((intensity - 256) * 15 / 7));
    geometry.colors[0].setHex(red << 16 | green << 8 | blue);
    geometry.colors[1].copy(geometry.colors[0]).multiplyScalar(0.5);
    geometry.colorsNeedUpdate = true;
  }

  removeAndDispose(): void {
    this.container?.remove(this);
    this.line?.geometry.dispose();
    this.line?.material.dispose();
    this.line = undefined;
  }
}

export class AirstrikeDesignatorPlugin {
  private manager: { addEffect(line: AirstrikeDesignatorLine): void } | undefined;
  private line: AirstrikeDesignatorLine | undefined;
  private target: DesignatorTarget | undefined;

  constructor(private readonly source: DesignatorSource) {}

  onCreate(manager: { addEffect(line: AirstrikeDesignatorLine): void }): void {
    this.manager = manager;
  }

  update(): void {
    const target = this.source.isDestroyed ? undefined : this.source.airstrikeTrait.getTarget();
    if (target === this.target) return;
    this.removeLine();
    if (this.manager && target && !target.isDestroyed) {
      this.target = target;
      this.line = new AirstrikeDesignatorLine(this.source, target);
      this.manager.addEffect(this.line);
    }
  }

  onRemove(): void {
    this.manager = undefined;
    this.removeLine();
  }

  onViewportLeave(): void { this.onRemove(); }
  dispose(): void { this.onRemove(); }

  private removeLine(): void {
    this.line?.removeAndDispose();
    this.line = undefined;
    this.target = undefined;
  }
}

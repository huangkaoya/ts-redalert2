import type { RenderableChild } from '../../gfx/RenderableContainer';
import type { WeaponFirePosition } from '../../../game/event/WeaponFireEvent';
import type { FxContainer } from './FxTypes';

const SEGMENTS = 16;
const TURN = 2 * Math.PI;
type DiskLaserMaterial = ThreeLineBasicMaterialLike & { opacity: number };
type DiskLaserRing = ThreeLineSegmentsLike & { material: DiskLaserMaterial };

/** Rotating muzzle arcs and the DiskLaser's center and outer discharge strokes. */
export class DiskLaserFx implements RenderableChild {
  private root: ThreeObject3DLike | undefined;
  private rings: DiskLaserRing[] = [];
  private beam: DiskLaserRing[] = [];
  private container: FxContainer | undefined;
  private startTime: number | undefined;

  constructor(
    private readonly source: WeaponFirePosition,
    private readonly target: WeaponFirePosition,
    private readonly inner: readonly number[],
    private readonly outer: readonly number[],
    private readonly durationMs: number,
  ) {}

  setContainer(container: FxContainer): void { this.container = container; }
  get3DObject(): ThreeObject3DLike | undefined { return this.root; }

  create3DObject(): void {
    if (this.root) return;
    const root = this.root = new THREE.Object3D();
    root.name = 'fx_disk_laser';
    root.position.set(this.source.x, this.source.y, this.source.z);
    this.rings = [this.createRing(this.outer, 90), this.createRing(this.inner, 75)];
    this.rings.forEach(ring => root.add(ring));
    const target = new THREE.Vector3(
      this.target.x - this.source.x,
      this.target.y - this.source.y,
      this.target.z - this.source.z,
    );
    const { x, z } = target;
    const distance = Math.hypot(x, z);
    const side = new THREE.Vector3(distance ? 14 * z / distance : 14, 0, distance ? -14 * x / distance : 0);
    const rim = new THREE.Geometry();
    rim.vertices.push(side.clone(), target.clone().add(side), side.clone().negate(), target.clone().sub(side));
    const center = new THREE.Geometry();
    center.vertices.push(new THREE.Vector3(), target);
    this.beam = [this.createSegments(rim, this.outer), this.createSegments(center, this.inner)];
    this.beam.forEach((section, index) => {
      section.name = index ? 'disk_laser_core' : 'disk_laser_outer';
      root.add(section);
    });
  }

  update(time: number): void {
    this.startTime ??= time;
    const progress = Math.min(1, (time - this.startTime) / this.durationMs);
    if (progress >= 1) {
      this.container?.remove(this);
      this.dispose();
      return;
    }
    for (const [index, ring] of this.rings.entries()) {
      ring.rotation.y = TURN * progress + index * Math.PI / SEGMENTS;
      ring.scale.x = ring.scale.z = 0.4 + progress * 0.8;
      ring.material.opacity = Math.sin(Math.PI * (0.12 + 0.88 * progress));
    }
    this.beam.forEach(line => { line.material.opacity = 1 - progress; });
  }

  dispose(): void {
    for (const section of [...this.rings, ...this.beam]) {
      section.geometry.dispose();
      section.material.dispose();
    }
    this.rings = [];
    this.beam = [];
    this.root = undefined;
  }

  private createRing(rgb: readonly number[], radius: number): DiskLaserRing {
    const geometry = new THREE.Geometry();
    for (let index = 0; index < SEGMENTS; index++) {
      const start = TURN * index / SEGMENTS;
      const end = TURN * (index + 0.76) / SEGMENTS;
      geometry.vertices.push(
        new THREE.Vector3(radius * Math.cos(start), 0, radius * Math.sin(start)),
        new THREE.Vector3(radius * Math.cos(end), 0, radius * Math.sin(end)),
      );
    }
    return this.createSegments(geometry, rgb);
  }

  private createSegments(geometry: ThreeLegacyGeometryLike, rgb: readonly number[]): DiskLaserRing {
    const color = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
    const parameters = {
      color, transparent: true, opacity: 0, depthWrite: false,
      blending: (THREE as typeof THREE & { AdditiveBlending: unknown }).AdditiveBlending,
    };
    const material = new THREE.LineBasicMaterial(parameters);
    return new THREE.LineSegments(geometry, material) as DiskLaserRing;
  }
}

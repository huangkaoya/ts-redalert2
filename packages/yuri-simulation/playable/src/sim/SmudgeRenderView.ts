import { ObjectType } from '../engine/type/ObjectType';
import type { Art } from '../game/art/Art';
import type { Rules } from '../game/rules/Rules';
import type { ProjectionObjectView } from './ReadonlyProjection';

/** Resource-aware view for the original Smudge renderer, backed by one WASM registry object.
 * This has no TS simulation object, traits, tick, or invented World/position events.
 */
export class SmudgeRenderView {
  readonly rules;
  readonly art;
  readonly position: { readonly worldPosition: ThreeVector3Like };
  private readonly initialName: string;

  constructor(readonly source: ProjectionObjectView, rules: InstanceType<typeof Rules>, art: InstanceType<typeof Art>) {
    if (source.read('objectType') !== ObjectType.Smudge) throw new Error(`Smudge renderer cannot consume object ${source.id}`);
    source.requireFields('Smudge renderer', ['name', 'position', 'tile', 'inWorld']);
    this.initialName = source.name;
    if (!rules.hasObject(source.name, ObjectType.Smudge) || !art.hasObject(source.name, ObjectType.Smudge)) {
      throw new Error(`Missing canonical Smudge Rules/Art: ${source.name}`);
    }
    this.rules = rules.getObject(source.name, ObjectType.Smudge);
    this.art = art.getObject(source.name, ObjectType.Smudge);
    const worldPosition = new THREE.Vector3();
    this.position = Object.freeze({ get worldPosition() {
      const { x, y, z } = source.position;
      return worldPosition.set(x, y, z);
    } });
  }

  get id(): number { return this.source.id; }
  get name(): string {
    const name = this.source.name;
    if (name !== this.initialName) throw new Error('Smudge art replacement is not connected to this renderer');
    return name;
  }
  get type(): ObjectType.Smudge { return ObjectType.Smudge; }
  get tile() { return this.source.tile; }
  getFoundation(): { width: number; height: number } {
    const { width, height } = this.rules;
    if (width === undefined || height === undefined) throw new Error(`Missing Smudge foundation: ${this.name}`);
    return { width, height };
  }

  // These are the actual GameObject/Smudge predicates for the verified ObjectType.Smudge.
  isSmudge(): boolean { return this.type === ObjectType.Smudge; }
  isOverlay(): boolean { return (this.type as ObjectType) === ObjectType.Overlay; }
  isTerrain(): boolean { return (this.type as ObjectType) === ObjectType.Terrain; }
  isProjectile(): boolean { return (this.type as ObjectType) === ObjectType.Projectile; }
  isDebris(): boolean { return (this.type as ObjectType) === ObjectType.Debris; }
  isBuilding(): false { return false; }
  isInfantry(): false { return false; }
  isVehicle(): false { return false; }
  isAircraft(): false { return false; }
  isUnit(): false { return false; }
  isTechno(): false { return false; }
}

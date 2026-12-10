import { ObjectType } from '../../engine/type/ObjectType';
import { Traits, type Trait, type TraitSelector } from '../Traits';
import { NotifyTick } from './trait/interface/NotifyTick';
import { NotifyDestroy } from './trait/interface/NotifyDestroy';
import { fnv32a } from '../../util/math';
import { NotifyOwnerChange } from './trait/interface/NotifyOwnerChange';
import { NotifySpawn } from './trait/interface/NotifySpawn';
import { NotifyUnspawn } from './trait/interface/NotifyUnspawn';
import { NotifyAttack } from './trait/interface/NotifyAttack';
import { DeathType } from './common/DeathType';

export interface GameObjectConstructor<Base extends object = object> {
  new (type: ObjectType, name: string, rules: unknown, art: unknown): Base;
}

export interface GameObjectRules {
  uiName: string;
}

export interface GameObjectPosition<Tile = unknown> {
  tile: Tile;
  tileElevation: number;
  worldPosition: ThreeVector3Like;
  getMapPosition(): ThreeVector2Like | undefined;
  clone(): GameObjectPosition<Tile>;
  moveByLeptons3(offset: Pick<ThreeVector3Like, 'x' | 'y' | 'z'>, allowPlaceholder?: boolean): void;
}

/**
 * Trait bag surface matching {@link Traits} method API.
 * Kept as an interface so Building/local ducks can implement a subset.
 */
export interface GameObjectTraitCollection {
  add(trait: Trait | object): void;
  addToFront?(trait: Trait | object): void;
  filter<TraitType extends Trait = Trait>(selector: TraitSelector<TraitType> | object): TraitType[];
  getAll(): Trait[];
  dispose(): void;
}

export interface GameObjectTickTrait<Object, Runtime> {
  [NotifyTick.onTick](object: Object, game: Runtime): void;
}

export interface GameObjectDestroyTrait<Object, Attacker, Runtime> {
  [NotifyDestroy.onDestroy](object: Object, game: Runtime, attacker: Attacker, silent: boolean | undefined): void;
}

export interface GameObjectOwnerChangeTrait<Object, Owner, Runtime> {
  [NotifyOwnerChange.onChange](object: Object, owner: Owner, game: Runtime): void;
}

export interface GameObjectSpawnTrait<Object, Runtime> {
  [NotifySpawn.onSpawn](object: Object, game: Runtime): void;
}

export interface GameObjectUnspawnTrait<Object, Runtime> {
  [NotifyUnspawn.onUnspawn](object: Object, game: Runtime): void;
}

export interface GameObjectAttackTrait<Object, Attacker, Runtime> {
  [NotifyAttack.onAttack](object: Object, attacker: Attacker, game: Runtime): void;
}

export interface GameObjectBase<Rules extends GameObjectRules = GameObjectRules, Art = unknown, Tile = unknown> {
  id: number;
  type: ObjectType;
  name: string;
  rules: Rules;
  art: Art;
  position: GameObjectPosition<Tile>;
  traits: GameObjectTraitCollection;
  isSpawned: boolean;
  isDestroyed: boolean;
  isDisposed: boolean;
  isCrashing: boolean;
  deathType: DeathType;
  tile: Tile;
  tileElevation: number;
}

class GameObjectImpl<Rules extends GameObjectRules = GameObjectRules, Art = unknown, Runtime = unknown, Tile = unknown>
  implements GameObjectBase<Rules, Art, Tile>
{
  traits: GameObjectTraitCollection;
  cachedTraits: { tick: GameObjectTickTrait<GameObjectBase<Rules, Art, Tile>, Runtime>[] };
  isCrashing: boolean;
  isDestroyed: boolean;
  deathType: DeathType;
  isDisposed: boolean;
  isSpawned: boolean;
  declare id: number;
  type: ObjectType;
  name: string;
  rules: Rules;
  art: Art;
  declare position: GameObjectPosition<Tile>;

  get tile(): Tile {
    return this.position.tile;
  }

  get tileElevation(): number {
    return this.position.tileElevation;
  }

  constructor(type: ObjectType, name: string, rules: Rules, art: Art) {
    ((this.traits = new Traits()),
      (this.cachedTraits = { tick: [] }),
      (this.isCrashing = false),
      (this.isDestroyed = false),
      (this.deathType = DeathType.Normal),
      (this.isDisposed = false),
      (this.isSpawned = false),
      (this.type = type),
      (this.name = name),
      (this.rules = rules),
      (this.art = art));
  }

  getFoundation(): { width: number; height: number } {
    return { width: 1, height: 1 };
  }
  isSmudge(): boolean { return this.type === ObjectType.Smudge; }
  isOverlay(): boolean { return this.type === ObjectType.Overlay; }
  isTerrain(): boolean { return this.type === ObjectType.Terrain; }
  isProjectile(): boolean { return this.type === ObjectType.Projectile; }
  isDebris(): boolean { return this.type === ObjectType.Debris; }
  isBuilding(): boolean { return false; }
  isInfantry(): boolean { return false; }
  isVehicle(): boolean { return false; }
  isAircraft(): boolean { return false; }
  isUnit(): boolean { return false; }
  isTechno(): boolean { return false; }

  update(game: Runtime): void {
    for (const trait of this.cachedTraits.tick) trait[NotifyTick.onTick](this, game);
  }
  onSpawn(game: Runtime): void {
    ((this.isSpawned = true), this.traits.filter<GameObjectSpawnTrait<this, Runtime>>(NotifySpawn).forEach((trait) => trait[NotifySpawn.onSpawn](this, game)));
  }
  onUnspawn(game: Runtime): void {
    ((this.isSpawned = false), this.traits.filter<GameObjectUnspawnTrait<this, Runtime>>(NotifyUnspawn).forEach((trait) => trait[NotifyUnspawn.onUnspawn](this, game)));
  }
  onDestroy<Attacker>(game: Runtime, attacker: Attacker, silent: boolean | undefined): void {
    this.traits.filter<GameObjectDestroyTrait<this, Attacker, Runtime>>(NotifyDestroy).forEach((trait) => trait[NotifyDestroy.onDestroy](this, game, attacker, silent));
  }
  onOwnerChange<Owner>(owner: Owner, game: Runtime): void {
    this.traits.filter<GameObjectOwnerChangeTrait<this, Owner, Runtime>>(NotifyOwnerChange).forEach((trait) => trait[NotifyOwnerChange.onChange](this, owner, game));
  }
  onAttack<Attacker>(game: Runtime, attacker: Attacker): void {
    this.traits.filter<GameObjectAttackTrait<this, Attacker, Runtime>>(NotifyAttack).forEach((trait) => trait[NotifyAttack.onAttack](this, attacker, game));
  }
  addTrait(trait: unknown): void {
    (this.traits.add(trait), (trait as Partial<GameObjectTickTrait<GameObjectBase<Rules, Art, Tile>, Runtime>>)[NotifyTick.onTick] && this.cachedTraits.tick.push(trait as GameObjectTickTrait<GameObjectBase<Rules, Art, Tile>, Runtime>));
  }
  getUiName(): string { return this.rules.uiName; }
  getHash(): number {
    const position = this.position.worldPosition;
    return fnv32a([this.id, ...new Uint8Array(new Float64Array([position.x || 0, position.y || 0, position.z || 0]).buffer), ...this.traits.getAll().map((trait: unknown) => (trait as Trait & { getHash?(): number }).getHash?.() ?? 0)]);
  }
  debugGetState(): { id: number; position: number[]; traits: Record<string, unknown> } {
    return { id: this.id, position: this.position.worldPosition.toArray(), traits: this.traits.getAll().reduce<Record<string, unknown>>((state: Record<string, unknown>, trait: unknown) => { const value = (trait as Trait & { debugGetState?(): unknown }).debugGetState?.(); return (value !== undefined && (state[(trait as { constructor: { name: string } }).constructor.name] = value), state); }, {}) };
  }
  dispose(): void {
    ((this.isDisposed = true), this.traits.dispose(), (this.cachedTraits.tick.length = 0));
  }
}
/** Value is the real class; type stays structural for API / duck consumers. */
export const GameObject: typeof GameObjectImpl = GameObjectImpl;
export type GameObject<
  Rules extends GameObjectRules = GameObjectRules,
  Art = unknown,
  Runtime = unknown,
  Tile = unknown,
> = GameObjectImpl<Rules, Art, Runtime, Tile>;

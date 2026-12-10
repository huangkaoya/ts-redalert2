import { ObjectType } from '../../engine/type/ObjectType';
import { ZoneType } from './unit/ZoneType';
import { FacingUtil } from './unit/FacingUtil';
import { AnimTerrainEffect } from './common/AnimTerrainEffect';
import type { TerrainEffectGame } from './common/AnimTerrainEffect';
import { CollisionHelper, type CollisionTile, type CollisionTileOccupation } from './unit/CollisionHelper';
import { CollisionType } from './unit/CollisionType';
import { Vector3 } from '../math/Vector3';
import { lerp } from '../../util/math';
import { SpecialWarheadType } from '../SpecialWarheadType';
import { Warhead, type WarheadGame } from '../Warhead';
import type { WarheadRulesInstance } from '../rules/WarheadRules';
import { GameObject, type GameObjectBase, type GameObjectPosition } from './GameObject';

export interface DebrisRules { maxXYVel: number; minZVel: number; maxZVel?: number; minAngularVelocity: number; maxAngularVelocity: number; duration?: number; elasticity?: number; warhead?: string; expireAnim?: string; damage: number; damageRadius?: number; uiName: string; }
export interface DebrisPosition<Tile extends CollisionTile> extends GameObjectPosition<Tile> {
  worldPosition: ThreeVector3Like;
  clone(): DebrisPosition<Tile>;
  moveByLeptons3(offset: Pick<ThreeVector3Like, 'x' | 'y' | 'z'>, allowPlaceholder?: boolean): void;
}
/** Engine Game satisfies Warhead + terrain-effect + debris motion surfaces. */
export interface DebrisRuntime<Tile extends CollisionTile> extends WarheadGame, TerrainEffectGame {
  generateRandom(): number;
  map: WarheadGame['map'] & TerrainEffectGame['map'] & {
    isWithinHardBounds(position: Vector3): boolean;
    getTileZone(tile: Tile): ZoneType;
  };
  rules: WarheadGame['rules'] & TerrainEffectGame['rules'] & {
    getWarhead(name: string): WarheadRulesInstance;
    combatDamage: WarheadGame['rules']['combatDamage'] & { splashList: string[] };
    animationNames: Set<string>;
  };
  destroyObject(object: unknown): void;
  unspawnObject(object: unknown): void;
  createTarget(object: undefined, tile: Tile): Parameters<Warhead['detonate']>[7];
}
export interface DebrisObject<Tile extends CollisionTile> { position: GameObjectPosition<Tile> | DebrisPosition<Tile>; tile: Tile; tileElevation: number; rules: DebrisRules; }
type DebrisBase<Tile extends CollisionTile> = GameObjectBase<DebrisRules, unknown, Tile> & DebrisObject<Tile> & { onSpawn(game: DebrisRuntime<Tile>): void; update(game: DebrisRuntime<Tile>): void; };
type Tile = CollisionTile;

class DebrisImpl extends GameObject<DebrisRules, unknown, DebrisRuntime<CollisionTile>, CollisionTile> implements DebrisBase<CollisionTile> {
  age: number; direction: number; rotationAxis: Vector3; angularVelocity: number; zone: ZoneType; velocity: Vector3; xySpeed!: number; zSpeed!: number; explodeAnim: string | undefined; collisionHelper: InstanceType<typeof CollisionHelper>;
  static factory(this: new (name: string, rules: DebrisRules, art: unknown, occupation: CollisionTileOccupation<CollisionTile>) => DebrisImpl, name: string, rules: DebrisRules, art: unknown, occupation: CollisionTileOccupation<CollisionTile>): DebrisImpl { return new this(name, rules, art, occupation); }
  constructor(name: string, rules: DebrisRules, art: unknown, occupation: CollisionTileOccupation<CollisionTile>) {
    (super(ObjectType.Debris, name, rules, art), this.age = 0, this.direction = 0, this.rotationAxis = new Vector3(), this.angularVelocity = 0, this.zone = ZoneType.Air, this.velocity = new Vector3(), this.collisionHelper = new CollisionHelper(occupation));
  }
  onSpawn(game: DebrisRuntime<CollisionTile>): void { (super.onSpawn(game), this.direction = game.generateRandomInt(0, 359), this.xySpeed = lerp(0, this.rules.maxXYVel, game.generateRandom()), this.zSpeed = lerp(this.rules.minZVel, this.rules.maxZVel || 1.5 * this.rules.minZVel, game.generateRandom()), this.rotationAxis.set(game.generateRandom(), game.generateRandom(), game.generateRandom()).normalize(), this.angularVelocity = lerp(this.rules.minAngularVelocity, this.rules.maxAngularVelocity, game.generateRandom())); }
  update(game: DebrisRuntime<Tile>): void { if ((super.update(game), this.age++, this.rules.duration && this.age > this.rules.duration)) return (this.velocity.set(0,0,0), void this.detonate(game)); --this.zSpeed; const direction = FacingUtil.toMapCoords(this.direction).setLength(this.xySpeed), velocity = new Vector3(direction.x, this.zSpeed, direction.y), previous = this.position.clone(), next = velocity.clone().add(this.position.worldPosition); if (!game.map.isWithinHardBounds(next)) return game.unspawnObject(this); this.position.moveByLeptons3(velocity); const { type, target } = this.collisionHelper.checkCollisions(this.position, previous, { cliffs:true, ground:true, shore:false, walls:true, units:false }); let stop = false; if (type && (!([CollisionType.Ground, CollisionType.OnBridge].includes(type) && 0 < (this.rules.elasticity ?? 0) && game.map.getTileZone(this.tile) !== ZoneType.Water) || Math.abs(this.zSpeed) < 1)) stop = true; else if (type) (this.zSpeed = -this.zSpeed * (this.rules.elasticity ?? 0), this.velocity.y = -this.velocity.y * (this.rules.elasticity ?? 0), this.rotationAxis.negate()); if (stop) { this.velocity.set(0,0,0); if (target && type === CollisionType.Wall) this.position.moveByLeptons3((target.position!.worldPosition.clone().sub(this.position.worldPosition))); this.detonate(game, type); } else this.velocity.copy(velocity); }
  detonate(game: DebrisRuntime<Tile>, collisionType: CollisionType = CollisionType.None): void { const warheadRules = this.rules.warhead ? game.rules.getWarhead(this.rules.warhead) : undefined; const zone = this.zone = this.collisionHelper.computeDetonationZone(this.tile, this.tileElevation, collisionType); const animation = zone === ZoneType.Water ? game.rules.combatDamage.splashList[0] : this.rules.expireAnim && game.rules.animationNames.has(this.rules.expireAnim) ? this.rules.expireAnim : undefined; this.explodeAnim = animation; const terrainEffect = new AnimTerrainEffect(); if ((animation && terrainEffect.spawnSmudges(animation, this.tile, game), game.destroyObject(this), warheadRules)) new Warhead(warheadRules).detonate(game, this.rules.damage, this.tile, this.tileElevation, this.position.worldPosition, zone, collisionType, game.createTarget(undefined, this.tile), undefined, SpecialWarheadType.None, undefined, this.rules.damageRadius || undefined, true); }
}

export const Debris: typeof DebrisImpl = DebrisImpl;
export type Debris = DebrisImpl;

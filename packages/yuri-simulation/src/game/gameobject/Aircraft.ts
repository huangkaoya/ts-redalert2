import { ObjectType } from '../../engine/type/ObjectType';
import { MoveTrait } from './trait/MoveTrait';
import type { MoveObject, MoveTileOccupation } from './trait/MoveTrait';
import { ZoneType } from './unit/ZoneType';
import { DockableTrait } from './trait/DockableTrait';
import { Techno, type TechnoObject, type TechnoRuleValues } from './Techno';
import { ParasiteableTrait, type ParasiteHost } from './trait/ParasiteableTrait';
import { CrashableTrait } from './trait/CrashableTrait';
import type { CrashableObject } from './trait/CrashableTrait';
import { AirportBoundTrait } from './trait/AirportBoundTrait';
import { SpawnLinkTrait } from './trait/SpawnLinkTrait';
import { MissileSpawnTrait } from './trait/MissileSpawnTrait';
import { CrateBonuses } from './unit/CrateBonuses';
import { UnlandableTrait } from './trait/UnlandableTrait';
import * as TechnoRulesModule from '../rules/TechnoRules';
import type { TileCollectionTile } from '../map/TileCollection';
import { InfDeathType } from './infantry/InfDeathType';
import { StanceType } from './infantry/StanceType';
import type { GameObjectPosition, GameObjectTraitCollection } from './GameObject';

export type AircraftRuleValues = TechnoRuleValues &
  Pick<
    InstanceType<typeof TechnoRulesModule.TechnoRules>,
    | 'airportBound'
    | 'dock'
    | 'missileSpawn'
    | 'spawned'
    | 'landable'
    | 'parasiteable'
    | 'locomotor'
    | 'balloonHover'
    | 'hoverAttack'
    | 'speed'
    | 'speedType'
    | 'wall'
    | 'organic'
    | 'suppressionThreshold'
  > &
  MoveObject['rules'] &
  CrashableObject['rules'] &
  ParasiteHost['rules'];

/** Aircraft satisfies MoveObjectInit / CrashableObject / ParasiteHost structurally. */
export interface AircraftObject extends TechnoObject<AircraftRuleValues> {
  rules: AircraftRuleValues;
  pitch: number;
  yaw: number;
  roll: number;
  onBridge: boolean;
  zone: ZoneType;
  crateBonuses: InstanceType<typeof CrateBonuses>;
  moveTrait: InstanceType<typeof MoveTrait>;
  airportBoundTrait?: InstanceType<typeof AirportBoundTrait>;
  crashableTrait?: InstanceType<typeof CrashableTrait>;
  missileSpawnTrait?: InstanceType<typeof MissileSpawnTrait>;
  spawnLinkTrait?: InstanceType<typeof SpawnLinkTrait>;
  dockableTrait?: InstanceType<typeof DockableTrait>;
  unlandableTrait?: InstanceType<typeof UnlandableTrait>;
  parasiteableTrait?: InstanceType<typeof ParasiteableTrait>;
}
export interface AircraftRulesContext {
  general: { paradrop: { paradropPlane: string | undefined } };
}

class AircraftImpl extends Techno<AircraftRuleValues, unknown, unknown, TileCollectionTile> implements AircraftObject {
  declare rules: AircraftRuleValues;
  declare id: number;
  declare owner: ParasiteHost['owner'];
  declare healthTrait: ParasiteHost['healthTrait'];
  declare invulnerableTrait: ParasiteHost['invulnerableTrait'];
  declare unitOrderTrait: ParasiteHost['unitOrderTrait'] & MoveObject['unitOrderTrait'];
  declare position: GameObjectPosition<TileCollectionTile> & MoveObject['position'];
  declare traits: GameObjectTraitCollection;
  declare moveTrait: InstanceType<typeof MoveTrait>;
  pitch: number;
  yaw: number;
  roll: number;
  onBridge: boolean;
  zone: ZoneType;
  crateBonuses: InstanceType<typeof CrateBonuses>;
  airportBoundTrait: InstanceType<typeof AirportBoundTrait> | undefined;
  crashableTrait: InstanceType<typeof CrashableTrait> | undefined;
  missileSpawnTrait: InstanceType<typeof MissileSpawnTrait> | undefined;
  spawnLinkTrait: InstanceType<typeof SpawnLinkTrait> | undefined;
  dockableTrait: InstanceType<typeof DockableTrait> | undefined;
  unlandableTrait: InstanceType<typeof UnlandableTrait> | undefined;
  parasiteableTrait: InstanceType<typeof ParasiteableTrait> | undefined;
  spinVelocity: number;
  infDeathType: InfDeathType;
  stance: StanceType;

  get direction(): number {
    return this.yaw;
  }
  set direction(e: number) {
    this.yaw = e;
  }
  get isMoving(): boolean {
    return this.moveTrait.isMoving();
  }
  static factory(
    this: new (name: string, rules: AircraftRuleValues, art: unknown) => AircraftImpl,
    e: string,
    t: AircraftRuleValues,
    i: unknown,
    r: AircraftRulesContext,
    s: MoveTileOccupation,
  ): AircraftImpl {
    const a = new this(e, t, i);
    return (
      a.rules.airportBound &&
        a.rules.dock.length &&
        ((a.airportBoundTrait = new AirportBoundTrait(a.rules.dock)),
        a.traits.add(a.airportBoundTrait)),
      a.rules.missileSpawn ||
        ((a.crashableTrait = new CrashableTrait(a)),
        a.traits.add(a.crashableTrait)),
      a.rules.spawned &&
        (a.rules.missileSpawn
          ? ((a.missileSpawnTrait = new MissileSpawnTrait()),
          a.traits.add(a.missileSpawnTrait))
          : ((a.spawnLinkTrait = new SpawnLinkTrait()),
          a.traits.add(a.spawnLinkTrait))),
      (a.moveTrait = new MoveTrait(a, s)),
      a.traits.add(a.moveTrait),
      t.dock.length &&
        a.traits.add(new DockableTrait()),
      (t.landable && e !== r.general.paradrop.paradropPlane) ||
        a.traits.add(new UnlandableTrait()),
      t.parasiteable &&
        ((a.parasiteableTrait = new ParasiteableTrait(a)),
        a.traits.add(a.parasiteableTrait)),
      a
    );
  }
  constructor(e: string, t: AircraftRuleValues, i: unknown) {
    (super(ObjectType.Aircraft, e, t, i),
      (this.pitch = 0),
      (this.yaw = 0),
      (this.roll = 0),
      (this.onBridge = !1),
      (this.zone = ZoneType.Ground),
      (this.crateBonuses = new CrateBonuses()),
      (this.spinVelocity = 0),
      (this.infDeathType = InfDeathType.None),
      (this.stance = StanceType.None));
  }
  isUnit(): boolean {
    return !0;
  }
  isAircraft(): boolean {
    return !0;
  }
  /** ParasiteHost surface; rocker path is vehicle-only at runtime. */
  applyRocking(_facing: number, _factor: number): void {}
}

export const Aircraft: typeof AircraftImpl = AircraftImpl;
export type Aircraft = AircraftImpl;

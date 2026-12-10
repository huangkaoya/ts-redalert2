import { ObjectType } from '../../engine/type/ObjectType';
import { HarvesterTrait } from './trait/HarvesterTrait';
import { TransportTrait, type TransportObject, type TransportPassenger } from './trait/TransportTrait';
import { MoveTrait } from './trait/MoveTrait';
import type { MoveObject, MoveTileOccupation } from './trait/MoveTrait';
import { TurretTrait } from './trait/TurretTrait';
import { ZoneType } from './unit/ZoneType';
import { DockableTrait } from './trait/DockableTrait';
import { Techno, type TechnoObject, type TechnoRuleValues } from './Techno';
import { CrewedTrait } from './trait/CrewedTrait';
import { GunnerTrait } from './trait/GunnerTrait';
import { ParasiteableTrait, type ParasiteHost } from './trait/ParasiteableTrait';
import { CrashableTrait } from './trait/CrashableTrait';
import type { CrashableObject } from './trait/CrashableTrait';
import { SubmergibleTrait } from './trait/SubmergibleTrait';
import { LocomotorType } from '../type/LocomotorType';
import { HoverBobTrait } from './trait/HoverBobTrait';
import { CrateBonuses } from './unit/CrateBonuses';
import { TilterTrait } from './trait/TilterTrait';
import * as TechnoRulesModule from '../rules/TechnoRules';
import type { TileCollectionTile } from '../map/TileCollection';
import { InfDeathType } from './infantry/InfDeathType';
import { StanceType } from './infantry/StanceType';
import type { GameObjectPosition, GameObjectTraitCollection } from './GameObject';

export const ROCKING_TICKS = 34;

export type VehicleRuleValues = TechnoRuleValues &
  Pick<
    InstanceType<typeof TechnoRulesModule.TechnoRules>,
    | 'underwater'
    | 'weight'
    | 'tiltsWhenCrushes'
    | 'naval'
    | 'cloakingSpeed'
    | 'crashable'
    | 'crewed'
    | 'harvester'
    | 'storage'
    | 'passengers'
    | 'gunner'
    | 'turret'
    | 'consideredAircraft'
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
    | 'sizeLimit'
    | 'bunkerable'
    | 'poweredUnit'
  > &
  MoveObject['rules'] &
  CrashableObject['rules'] &
  TransportObject['rules'] &
  ParasiteHost['rules'];

export interface VehicleArt {
  isVoxel: boolean;
}

/** Vehicle satisfies MoveObjectInit / CrashableObject / ParasiteHost / TransportObject structurally. */
export interface VehicleObject extends TechnoObject<VehicleRuleValues, VehicleArt> {
  rules: VehicleRuleValues;
  art: VehicleArt;
  direction: number;
  spinVelocity: number;
  turretNo: number;
  onBridge: boolean;
  isSinker: boolean;
  isFiring: boolean;
  zone: ZoneType;
  crateBonuses: InstanceType<typeof CrateBonuses>;
  /** ScriptType actions 44/45 switch the vanilla TRUCKA/TRUCKB body image. */
  scenarioTruckLoaded: boolean;
  moveTrait: InstanceType<typeof MoveTrait>;
  getCrushPitch(interpolation: number): number;
  rockSideways(velocity: number): void;
  getRockingRoll(interpolation: number): number;
  dockableTrait: InstanceType<typeof DockableTrait>;
  gunnerTrait?: InstanceType<typeof GunnerTrait>;
  transportTrait?: Pick<InstanceType<typeof TransportTrait>, 'units'>;
  armedTrait?: NonNullable<TechnoObject<VehicleRuleValues>['armedTrait']> & { getSpecialWeaponIndex(): number };
  getUiName(): string;
}

export interface VehicleRulesContext {
  general: { shipSinkingWeight: number; cloakingStages?: number };
}

export interface VehicleRocking {
  ticksLeft: number;
  facing: number;
  factor: number;
}

type VehicleTransportTrait = Omit<InstanceType<typeof TransportTrait>, 'units'> & {
  units: Array<TransportPassenger & { name: string }>;
};

class VehicleImpl extends Techno<VehicleRuleValues, VehicleArt, unknown, TileCollectionTile> implements VehicleObject {
  declare rules: VehicleRuleValues;
  declare art: VehicleArt;
  declare id: number;
  declare owner: ParasiteHost['owner'];
  declare healthTrait: ParasiteHost['healthTrait'];
  declare invulnerableTrait: ParasiteHost['invulnerableTrait'];
  declare unitOrderTrait: ParasiteHost['unitOrderTrait'] & MoveObject['unitOrderTrait'];
  declare position: GameObjectPosition<TileCollectionTile> & MoveObject['position'];
  declare traits: GameObjectTraitCollection;
  declare moveTrait: InstanceType<typeof MoveTrait>;
  declare dockableTrait: InstanceType<typeof DockableTrait>;
  declare armedTrait: NonNullable<TechnoObject<VehicleRuleValues>['armedTrait']> & { getSpecialWeaponIndex(): number };
  direction: number;
  spinVelocity: number;
  turretNo: number;
  onBridge: boolean;
  isSinker: boolean;
  isFiring: boolean;
  zone: ZoneType;
  crateBonuses: InstanceType<typeof CrateBonuses>;
  scenarioTruckLoaded: boolean;
  rocking: VehicleRocking | undefined;
  private crushRocking?: { previousPitch: number; pitch: number; velocity: number };
  private sideRocking?: { previousRoll: number; roll: number; velocity: number };
  harvesterTrait: InstanceType<typeof HarvesterTrait> | undefined;
  transportTrait: VehicleTransportTrait | undefined;
  turretTrait: InstanceType<typeof TurretTrait> | undefined;
  crewedTrait: InstanceType<typeof CrewedTrait> | undefined;
  gunnerTrait: InstanceType<typeof GunnerTrait> | undefined;
  parasiteableTrait: InstanceType<typeof ParasiteableTrait> | undefined;
  crashableTrait: InstanceType<typeof CrashableTrait> | undefined;
  submergibleTrait: InstanceType<typeof SubmergibleTrait> | undefined;
  tilterTrait: InstanceType<typeof TilterTrait> | undefined;
  infDeathType: InfDeathType;
  stance: StanceType;

  get isMoving(): boolean {
    return this.moveTrait.isMoving();
  }

  static factory(
    this: new (name: string, rules: VehicleRuleValues, art: VehicleArt) => VehicleImpl,
    e: string,
    t: VehicleRuleValues,
    i: VehicleArt,
    r: VehicleRulesContext,
    s: MoveTileOccupation,
  ): VehicleImpl {
    const a = new this(e, t, i);
    return (
      (a.isSinker = !t.underwater && (t.weight >= r.general.shipSinkingWeight || !t.naval)),
      (a.moveTrait = new MoveTrait(a, s)),
      a.traits.add(a.moveTrait),
      t.crashable &&
        ((a.crashableTrait = new CrashableTrait(a)),
        a.traits.add(a.crashableTrait)),
      t.crewed &&
        ((a.crewedTrait = new CrewedTrait()),
        a.traits.add(a.crewedTrait)),
      t.harvester &&
        ((a.harvesterTrait = new HarvesterTrait(t.storage)),
        a.traits.add(a.harvesterTrait)),
      t.passengers &&
        ((a.transportTrait = new TransportTrait(a) as VehicleTransportTrait),
        a.traits.add(a.transportTrait),
        t.gunner &&
          ((a.gunnerTrait = new GunnerTrait()),
          a.traits.add(a.gunnerTrait))),
      t.turret &&
        ((a.turretTrait = new TurretTrait()),
        a.traits.add(a.turretTrait)),
      // Every vehicle can hold a dock link; which building takes it is
      // DockTrait.isValidUnitForDock alone.
      (a.dockableTrait = new DockableTrait()),
      a.traits.add(a.dockableTrait),
      t.parasiteable &&
        ((a.parasiteableTrait = new ParasiteableTrait(a)),
        a.traits.add(a.parasiteableTrait)),
      t.naval &&
        t.underwater &&
        ((a.submergibleTrait = new SubmergibleTrait(t.cloakingSpeed, r.general.cloakingStages)),
        a.traits.add(a.submergibleTrait)),
      t.locomotor === LocomotorType.Hover &&
        a.traits.add(new HoverBobTrait()),
      [LocomotorType.Vehicle, LocomotorType.Chrono].includes(t.locomotor) &&
        i.isVoxel &&
        ((a.tilterTrait = new TilterTrait()),
        a.traits.add(a.tilterTrait)),
      a
    );
  }

  constructor(e: string, t: VehicleRuleValues, i: VehicleArt) {
    (super(ObjectType.Vehicle, e, t, i),
      (this.direction = 0),
      (this.spinVelocity = 0),
      (this.crateBonuses = new CrateBonuses()),
      (this.scenarioTruckLoaded = e.toUpperCase() === 'TRUCKB'),
      (this.turretNo = 0),
      (this.onBridge = false),
      (this.isSinker = false),
      (this.isFiring = false),
      (this.zone = t.naval ? ZoneType.Water : ZoneType.Ground),
      (this.infDeathType = InfDeathType.None),
      (this.stance = StanceType.None));
  }

  isUnit(): boolean {
    return true;
  }

  isVehicle(): boolean {
    return true;
  }

  getUiName(): string {
    if (this.gunnerTrait) {
      const specialWeaponIndex = this.armedTrait.getSpecialWeaponIndex();
      const name = this.gunnerTrait.getUiNameForIfvMode(specialWeaponIndex, this.transportTrait?.units[0]?.name);
      const fallbackName = 'name:' + this.name;
      return name ? `{${name}} {${fallbackName}}` : fallbackName;
    }
    return super.getUiName();
  }

  update(e: unknown): void {
    this.advanceCrushRocking();
    this.advanceSideRocking();
    (this.rocking && (this.rocking.ticksLeft--, this.rocking.ticksLeft || (this.rocking = void 0)), super.update(e));
  }

  rockFromCrushing(crushedVehicle: boolean, crushedWall: boolean): void {
    const rocking = this.crushRocking ??= { previousPitch: 0, pitch: 0, velocity: 0 };
    // Drive 4B19F7 tips towards a wall before Unit 73B05B adds the rebound.
    // Movement commits both at its cell boundary here. Unit 741939 tips after a vehicle crush.
    if ((crushedWall && this.rules.tiltsWhenCrushes) || (crushedVehicle && !rocking.velocity)) {
      rocking.velocity = Math.fround(-0.05);
    }
    if (crushedWall) rocking.velocity = Math.fround(rocking.velocity + Math.fround(0.02));
  }

  getCrushPitch(interpolation: number): number {
    const rocking = this.crushRocking;
    return rocking ? rocking.pitch + (rocking.pitch - rocking.previousPitch) * interpolation : 0;
  }

  private advanceCrushRocking(): void {
    const rocking = this.crushRocking;
    if (!rocking) return;
    if (!rocking.pitch && !rocking.velocity) {
      this.crushRocking = undefined;
      return;
    }
    // TechnoClass::RockingUpdate 70B963: restore longitudinal pitch each game tick.
    const previousPitch = rocking.previousPitch = rocking.pitch;
    const limit = Math.fround(Math.PI / 4);
    const next = Math.fround(previousPitch + rocking.velocity);
    rocking.pitch = Math.max(-limit, Math.min(limit, next));
    if ((previousPitch > 0 && rocking.pitch < 0.00002) || (previousPitch < 0 && rocking.pitch > -0.00002)) {
      rocking.pitch = rocking.velocity = 0;
      rocking.previousPitch = 0;
      return;
    }
    const restoringRate = Math.fround(0.005);
    rocking.velocity = Math.fround((rocking.pitch === next ? rocking.velocity : 0) + (previousPitch > 0 ? -restoringRate : restoringRate));
  }

  /** Sets the sideways rocking rate, radians per tick (TechnoClass +0x330). */
  rockSideways(velocity: number): void {
    (this.sideRocking ??= { previousRoll: 0, roll: 0, velocity: 0 }).velocity = Math.fround(velocity);
  }

  getRockingRoll(interpolation: number): number {
    const rocking = this.sideRocking;
    return rocking ? rocking.roll + (rocking.roll - rocking.previousRoll) * interpolation : 0;
  }

  private advanceSideRocking(): void {
    const rocking = this.sideRocking;
    if (!rocking) return;
    if (!rocking.roll && !rocking.velocity) {
      this.sideRocking = undefined;
      return;
    }
    // TechnoClass::RockingUpdate 70B700: the sideways half. The hull slows by
    // 0.002 a tick on the way out and is pulled back by 0.005 a tick.
    const previousRoll = rocking.previousRoll = rocking.roll;
    const wasRight = previousRoll > 0.00002;
    const wasLeft = previousRoll < -0.00002;
    if (rocking.velocity) {
      const limit = Math.fround(Math.PI / 4);
      const next = previousRoll + rocking.velocity;
      rocking.roll = Math.fround(next);
      if (next > limit && previousRoll < limit) {
        rocking.roll = limit;
        rocking.velocity = 0;
      } else if (next < -limit && previousRoll > -limit) {
        rocking.roll = -limit;
        rocking.velocity = 0;
      }
      const drag = Math.fround(0.002);
      const pull = Math.fround(0.005);
      rocking.velocity = Math.fround(wasRight
        ? rocking.velocity - (rocking.velocity > 0 ? drag : pull)
        : rocking.velocity + (rocking.velocity < 0 ? drag : pull));
    } else rocking.roll = 0;
    if ((wasRight && rocking.roll < 0.00002) || (wasLeft && rocking.roll > -0.00002)) {
      rocking.roll = rocking.velocity = 0;
    }
    // Level again: nothing left for the renderer to carry past this tick.
    if (!rocking.roll && !rocking.velocity) rocking.previousRoll = 0;
  }

  applyRocking(e: number, t: number): void {
    this.rules.consideredAircraft ||
      (this.rocking = {
        ticksLeft: this.rocking?.ticksLeft ?? ROCKING_TICKS,
        facing: e,
        factor: t,
      });
  }
}

export const Vehicle: typeof VehicleImpl = VehicleImpl;
export type Vehicle = VehicleImpl;

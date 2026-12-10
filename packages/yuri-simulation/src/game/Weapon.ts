import { Warhead } from "./Warhead";
import { FlhCoords } from "./art/FlhCoords";
import { WeaponFireEvent } from "./event/WeaponFireEvent";
import { RocketTakeoffEvent } from './event/RocketTakeoffEvent';
import * as geometry from "./math/geometry";
import { ObjectRules } from "./rules/ObjectRules";
import { Coords } from "./Coords";
import { ObjectType } from "../engine/type/ObjectType";
import {
  WeaponTargeting,
  type WeaponTargetingGeneralRules,
  type WeaponTargetingObject,
  type WeaponTargetingProjectileRules,
  type WeaponTargetingWarheadRules,
  type WeaponTargetingWeaponRules,
} from "./WeaponTargeting";
import { WeaponType } from "./WeaponType";
import { ShroudType, type ShroudTile } from "./map/MapShroud";
import { Vector2 } from "./math/Vector2";
import { Vector3 } from "./math/Vector3";
import { isYuriEngine } from "./yuri/isYuriEngine";
import type * as TargetModule from "./Target";
import type * as FlhCoordsTypes from "./art/FlhCoords";
import type * as ProjectileRulesModule from "./rules/ProjectileRules";
import type { WarheadRulesInstance as WarheadRules } from "./rules/WarheadRules";
import type * as WeaponRulesModule from "./rules/WeaponRules";
import type { GarrisonTrait } from './gameobject/trait/GarrisonTrait';
import { findMissileFamily, getMissileWarhead } from './rules/general/MissileRules';
import type { NativeHouseDifficultyProfile } from './ai/NativeHouseDifficulty';

type Target = InstanceType<typeof TargetModule.Target>;
type FlhCoords = InstanceType<typeof FlhCoordsTypes.FlhCoords>;
type ProjectileRules = InstanceType<
  typeof ProjectileRulesModule.ProjectileRules
>;
type WeaponRules = InstanceType<typeof WeaponRulesModule.WeaponRules>;

export type Weapon = S;

const ARCING_SPEED = 50;
const AIRCRAFT_BURST_COUNT = 5;
const AIRCRAFT_FIGHTER_BURST_COUNT = 2;
const AIRCRAFT_ROCKET_BURST_COUNT = 1;

export interface WeaponMapPosition {
  x: number;
  y: number;
}

export interface WeaponWorldPosition {
  x: number;
  y: number;
  z: number;
}

export interface WeaponTargetObject {
  owner: unknown;
  parasiteableTrait?: {
    beingBoarded: boolean;
  };
  isAircraft(): boolean;
  isBuilding(): boolean;
  isTechno(): boolean;
  isVehicle(): boolean;
  tile?: { rx: number; ry: number };
  rules?: { power?: number; drainable?: boolean };
  drainPowerVictimTrait?: { isDrained(): boolean };
}

export type WeaponTarget = Target & {
  obj?: WeaponTargetObject;
};

export interface WeaponObjectRules {
  isGattling?: boolean;
  burstDelay: number[];
  distributedFire: boolean;
  fighter: boolean;
  radialFireSegments: number;
  spawns: string | undefined;
  turretAnim: boolean;
  turretAnimX: number;
  turretAnimY: number;
}

export interface WeaponObjectPosition {
  tile: unknown;
  tileElevation: number;
  worldPosition: ThreeVector3Like;
  getMapPosition(): WeaponMapPosition;
}

export interface WeaponProjectile {
  firedFromOpenTransport?: boolean;
  firedFromGarrison?: boolean;
  firingOccupantId?: number;
  occupyDamageMultiplier?: number;
  baseDamageMultiplier: number;
  nativeFiringStrength?: number;
  direction: number;
  owner: {
    removeOwnedObject(object: WeaponProjectile): void;
  };
  position: {
    tile: unknown;
    tileElevation: number;
    worldPosition: ThreeVector3Like;
    moveByLeptons(x: number, y: number): void;
    moveByLeptons3(offset: ThreeVector3Like): void;
    moveToLeptons(position: WeaponMapPosition): void;
  };
  tileElevation: number;
  dispose(): void;
  isAircraft(): boolean;
}

export interface WeaponGameObject extends WeaponTargetingObject {
  ammoTrait?: {
    ammo: number;
  };
  airSpawnTrait?: {
    availableSpawns: number;
    prepareLaunch(
      object: WeaponGameObject,
      target: WeaponTarget,
      game: WeaponGame,
    ): WeaponProjectile | undefined;
  };
  art: {
    turretOffset: number;
    muzzleFlash?: readonly { x: number; y: number }[];
    secondSpawnOffset?: FlhCoords;
  };
  cloakableTrait?: WeaponTargetingObject['cloakableTrait'] & {
    uncloak(game: WeaponGame): void;
  };
  crateBonuses: {
    firepower: number;
  };
  direction: number;
  garrisonTrait?: {
    isOccupied(): boolean;
    fireIndex: number;
    units: unknown[];
    canYuriOccupyFire?(): boolean;
    occupyBurstIndex: number;
    getFiringOccupyWeaponName(): string | undefined;
    getFiringOccupant(): { id?: number } | undefined;
    recordOccupyShot: InstanceType<typeof GarrisonTrait>['recordOccupyShot'];
    occupyWeaponRange?: number;
    occupyDamageMultiplier?: number;
    occupyRofMultiplier?: number;
  };
  dockableTrait?: {
    dock?: {
      rules: { bunker?: boolean };
      tankBunkerTrait?: {
        bunkerDamageMultiplier: number;
        bunkerRofMultiplier: number;
        bunkerWeaponRangeBonus: number;
      };
    };
  };
  drainPowerTrait?: {
    attach(victim: WeaponTargetObject, range: number, game: unknown): void;
  };
  overpoweredTrait?: unknown;
  name: string;
  position: WeaponObjectPosition;
  primaryWeapon?: Weapon;
  rules: WeaponObjectRules & WeaponTargetingObject['rules'];
  tile: ShroudTile;
  tileElevation: number;
  turretTrait?: {
    facing: number;
  };
  veteranTrait?: {
    getVeteranRofMultiplier(): number;
  };
  getFoundationCenterOffset(): WeaponMapPosition;
  isAircraft(): boolean;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
}

interface WeaponTankBunkerBonuses {
  bunkerDamageMultiplier: number;
  bunkerRofMultiplier: number;
  bunkerWeaponRangeBonus: number;
}

function resolveTankBunkerBonuses(
  gameObject: WeaponGameObject,
): WeaponTankBunkerBonuses | undefined {
  if (!gameObject.isVehicle()) return undefined;
  const dock = gameObject.dockableTrait?.dock;
  const bunkerTrait = dock?.tankBunkerTrait;
  if (!dock?.rules.bunker || !bunkerTrait) return undefined;
  return bunkerTrait;
}

export interface WeaponGameRules {
  combatDamage: {
    dMislWarhead: string;
    cMislWarhead?: string;
    v3Warhead: string;
    occupyWeaponRange?: number;
    occupyDamageMultiplier?: number;
    occupyRofMultiplier?: number;
  };
  general: WeaponTargetingGeneralRules & {
    dMisl: {
      type: string;
    };
    cMisl?: { type: string };
    v3Rocket: {
      type: string;
    };
  };
  getObject(
    name: string,
    type: number,
  ): {
    name: string;
    primary: string | undefined;
  };
  getProjectile(name: string): WeaponProjectileRules;
  getWarhead(name: string): WarheadRules;
  getWeapon(name: string): WeaponRules;
}

export interface WeaponGame {
  currentTick: number;
  createTarget(object: undefined, tile: WeaponGameObject['tile']): WeaponTarget;
  events: {
    dispatch(event: unknown): void;
  };
  map: {
    isWithinHardBounds(
      position: WeaponMapPosition | WeaponWorldPosition,
    ): boolean;
  };
  mapShroudTrait: {
    getPlayerShroud(player: unknown):
      | {
          getShroudType(tile: ShroudTile, elevation?: number): ShroudType;
          isShrouded(tile: ShroudTile, elevation?: number): boolean;
          revealTemporarily(object: WeaponGameObject): void;
        }
      | undefined;
  };
  createProjectile(
    name: string,
    source: WeaponGameObject,
    weapon: Weapon,
    target: WeaponTarget,
    isShrapnel: boolean,
  ): WeaponProjectile;
  generateRandomInt(min: number, max: number): number;
  getUnitSelection(): {
    getOrCreateSelectionModel(object: WeaponGameObject): {
      getControlGroupNumber(): number | undefined;
    };
    isSelected(object: WeaponGameObject): boolean;
  };
  limboObject(
    object: WeaponGameObject,
    data: {
      selected: boolean;
      controlGroup: number | undefined;
    },
  ): void;
  spawnObject(projectile: WeaponProjectile, tile: unknown): void;
  unlimboObject(projectile: WeaponProjectile, tile: unknown): void;
}

export type WeaponProjectileRules = Pick<
  ProjectileRules,
  "arcing" | "inviso" | "name" | "rot"
> &
  WeaponTargetingProjectileRules & {
    arcing: boolean;
    iniRot: number;
    inviso: boolean;
    rot: number;
  };

export type WeaponWarhead = {
  rules: WarheadRules & WeaponTargetingWarheadRules;
};

type WarheadConstructor = {
  new (rules: WarheadRules): WeaponWarhead;
  SPECIAL_WARHEAD_NAME: string;
};

type FlhCoordsConstructor = new () => FlhCoords;
type Vector2Constructor = new (x: number, y: number) => ThreeVector2Like;
type Vector3Constructor = new (
  x: number,
  y: number,
  z: number,
) => ThreeVector3Like;

function getWarheadConstructor(): WarheadConstructor {
  return Warhead as WarheadConstructor;
}

function getWeaponTargetingConstructor(): typeof WeaponTargeting {
  return WeaponTargeting;
}

function getFlhCoordsConstructor(): FlhCoordsConstructor {
  return FlhCoords as FlhCoordsConstructor;
}

function getVector2Constructor(): Vector2Constructor {
  return Vector2 as Vector2Constructor;
}

function getVector3Constructor(): Vector3Constructor {
  return Vector3 as Vector3Constructor;
}

class S {
  static NUKE_PAYLOAD_NAME: string;
  type: WeaponType;
  gameObject: WeaponGameObject;
  rules: WeaponRules;
  warhead: WeaponWarhead;
  projectileRules: WeaponProjectileRules;
  flh: FlhCoords;
  targeting: WeaponTargeting;
  cooldownTicks: number;
  burstsLeft: number;
  burstIndex: number;
  useBurstDelay: boolean;
  lateralMuzzleMult: number;
  distributedFireAngle: number;

  static factory(
    name: string | undefined,
    type: WeaponType,
    gameObject: WeaponGameObject,
    rules: WeaponGameRules,
    flh?: FlhCoords,
  ): S {
    if (!name) throw new Error('Weapon.factory requires a weapon name');
    const weaponRules = rules.getWeapon(name);
    const Warhead = getWarheadConstructor();
    let warheadName = weaponRules.warhead;
    warheadName === Warhead.SPECIAL_WARHEAD_NAME &&
      (warheadName = S.findSpecialWarheadName(weaponRules, gameObject, rules));
    const warhead = new Warhead(rules.getWarhead(warheadName));
    const projectileRules = rules.getProjectile(weaponRules.projectile);
    const WeaponTargeting = getWeaponTargetingConstructor();
    const targeting = new WeaponTargeting(
      type,
      projectileRules,
      weaponRules,
      warhead.rules,
      gameObject,
      rules.general,
    );
    return new this(
      type,
      gameObject,
      weaponRules,
      warhead,
      projectileRules,
      flh || new (getFlhCoordsConstructor())(),
      targeting,
      rules,
    );
  }

  static findSpecialWarheadName(
    weaponRules: WeaponRules,
    gameObject: WeaponGameObject,
    rules: WeaponGameRules,
  ): string {
    if (!weaponRules.spawner)
      throw new Error(
        `Weapon "${weaponRules.name} can't use "Special" warhead without Spawner=yes`,
      );
    const family = findMissileFamily(rules.general, gameObject.rules.spawns);
    if (family) return getMissileWarhead(rules.combatDamage, family, false);
    if (!gameObject.rules.spawns)
      throw new Error(`Can't use "Special" warhead on unit type "${gameObject.name}" without "Spawns"`);
    const spawnedObject = rules.getObject(gameObject.rules.spawns, ObjectType.Aircraft);
    if (!spawnedObject.primary)
      throw new Error(`Spawned unit "${spawnedObject.name}" doesn't have a primary weapon`);
    return rules.getWeapon(spawnedObject.primary).warhead;
  }

  static computeSpeed(
    weaponRules: WeaponRules,
    projectileRules: WeaponProjectileRules,
  ): number {
    if (projectileRules.arcing) {
      return 0.75 * ObjectRules.iniSpeedToLeptonsPerTick(ARCING_SPEED, 100);
    }
    return !projectileRules.rot ||
      projectileRules.inviso ||
      weaponRules.isLaser ||
      weaponRules.isElectricBolt
      ? Number.POSITIVE_INFINITY
      : weaponRules.speed;
  }

  constructor(
    type: WeaponType,
    gameObject: WeaponGameObject,
    rules: WeaponRules,
    warhead: WeaponWarhead,
    projectileRules: WeaponProjectileRules,
    flh: FlhCoords,
    targeting: WeaponTargeting,
    private readonly weaponRulesSource?: WeaponGameRules,
  ) {
    ((this.type = type),
      (this.gameObject = gameObject),
      (this.rules = rules),
      (this.warhead = warhead),
      (this.projectileRules = projectileRules),
      (this.flh = flh),
      (this.targeting = targeting),
      (this.cooldownTicks = 0),
      (this.burstsLeft = 0),
      (this.burstIndex = 0),
      (this.useBurstDelay = false),
      (this.lateralMuzzleMult = 1),
      (this.distributedFireAngle =
        gameObject.rules.distributedFire && gameObject.rules.radialFireSegments
          ? -90
          : 0));
  }

  get name(): string {
    return this.rules.name;
  }

  get minRange(): number {
    return this.rules.minimumRange;
  }

  get range(): number {
    const garrison = this.gameObject.garrisonTrait;
    if (
      this.gameObject.isBuilding() &&
      garrison?.canYuriOccupyFire?.() &&
      garrison.occupyWeaponRange !== undefined
    ) {
      return garrison.occupyWeaponRange;
    }
    const bunker = resolveTankBunkerBonuses(this.gameObject);
    if (bunker) {
      return this.rules.range + bunker.bunkerWeaponRangeBonus;
    }
    return this.gameObject.isBuilding() &&
      !this.gameObject.rules.isGattling &&
      !this.gameObject.overpoweredTrait &&
      this.type === WeaponType.Secondary &&
      this.gameObject.primaryWeapon
      ? Math.min(this.gameObject.primaryWeapon.rules.range, this.rules.range)
      : this.rules.range;
  }

  get speed(): number {
    return S.computeSpeed(this.rules, this.projectileRules);
  }

  get rof(): number {
    return this.getRearmDelay();
  }

  private get nativeHouse(): NativeHouseDifficultyProfile | undefined {
    return (this.gameObject.owner as { nativeHouseDifficulty?: NativeHouseDifficultyProfile } | undefined)?.nativeHouseDifficulty;
  }

  private getRearmDelay(game?: WeaponGame): number {
    let rof = this.rules.rof;
    const garrison = this.gameObject.garrisonTrait;
    const bunker = resolveTankBunkerBonuses(this.gameObject);
    const house = this.nativeHouse;
    if (house) {
      if (this.gameObject.isBuilding() && (this.gameObject.ammoTrait?.ammo ?? 0) > 1) return 1;
      if (this.rules.isSonic) return rof;
      const jitter = game?.generateRandomInt(0, 2) ?? 0;
      rof = Math.trunc(rof * house.rof + jitter);
      rof = Math.trunc(rof * (this.gameObject.veteranTrait?.getVeteranRofMultiplier() ?? 1));
      if (this.gameObject.isBuilding() && garrison?.isOccupied()) {
        rof = Math.trunc(rof / garrison.units.length);
        const multiplier = garrison.occupyRofMultiplier ?? 1;
        if (garrison.canYuriOccupyFire?.() && multiplier > 0) rof = Math.trunc(rof / multiplier);
      }
      if (bunker && bunker.bunkerRofMultiplier > 0) rof = Math.trunc(rof / bunker.bunkerRofMultiplier);
      return this.gameObject.berserkTrait?.isActive() ? Math.trunc(rof / 2) : rof;
    }
    // BunkerROFMultiplier is a fire-rate bonus (higher = faster); divide delay.
    if (bunker && bunker.bunkerRofMultiplier > 0) {
      rof /= bunker.bunkerRofMultiplier;
    }
    this.gameObject.veteranTrait &&
      (rof *= this.gameObject.veteranTrait.getVeteranRofMultiplier());
    if (this.gameObject.isBuilding() && garrison?.isOccupied()) {
      rof = Math.trunc(rof / garrison.units.length);
      const multiplier = garrison.occupyRofMultiplier ?? 1;
      if (isYuriEngine() && garrison.canYuriOccupyFire?.() && multiplier > 0) rof /= multiplier;
    }
    if (this.gameObject.berserkTrait?.isActive()) rof /= 2;
    return Math.floor(rof);
  }

  getCooldownTicks(): number {
    return this.cooldownTicks;
  }

  expireCooldown(): void {
    this.cooldownTicks = 0;
  }

  resetCooldown(): void {
    this.cooldownTicks = this.rof;
  }

  hasBurstsLeft(): boolean {
    return 0 < this.burstsLeft;
  }

  resetBursts(game?: WeaponGame): void {
    ((this.burstsLeft = 0),
      (this.burstIndex = 0),
      (this.cooldownTicks = this.getRearmDelay(game)),
      this.gameObject.ammoTrait &&
        0 < this.gameObject.ammoTrait.ammo &&
        this.gameObject.ammoTrait.ammo--);
  }

  tick(): void {
    0 < this.cooldownTicks && this.cooldownTicks--;
  }

  getBurstsFired(): number {
    return this.burstIndex;
  }

  /** Aircraft Mission_Attack state 4 releases the whole INI burst for one ammo charge. */
  releaseAircraftPayload(target: WeaponTarget, game: WeaponGame): void {
    for (let shot = 0; shot < this.rules.burst; shot++) this.fire(target, game, 1, undefined, true);
  }

  fire(
    target: WeaponTarget,
    game: WeaponGame,
    damageMultiplier = 1,
    firingPort?: { flh?: FlhCoords; direction: number },
    aircraftPayload = false,
  ): void {
    const gameObject = this.gameObject;
    if (gameObject.slaveOwner && this.type !== WeaponType.DeathWeapon) return;
    const house = this.nativeHouse;
    if (this.rules.areaFire) target = game.createTarget(undefined, gameObject.tile);
    if (this.rules.drainWeapon && gameObject.drainPowerTrait) {
      if (target.obj?.isBuilding() && target.obj.rules?.drainable && target.obj.owner !== gameObject.owner) {
        gameObject.drainPowerTrait.attach(target.obj, this.rules.range, game);
        this.resetBursts(game);
        game.events.dispatch(new WeaponFireEvent(this, gameObject));
      }
      return;
    }
    const garrison = this.type !== WeaponType.DeathWeapon && isYuriEngine() && gameObject.garrisonTrait?.canYuriOccupyFire?.()
      ? gameObject.garrisonTrait : undefined;
    const garrisonFireIndex = garrison?.fireIndex;
    const bunker = resolveTankBunkerBonuses(gameObject);
    if (bunker) {
      damageMultiplier *= bunker.bunkerDamageMultiplier;
    }
    let preparedLaunch: WeaponProjectile | undefined;
    let availableSpawns = 0;
    if (
      !gameObject.airSpawnTrait ||
      !this.rules.spawner ||
      ((preparedLaunch = gameObject.airSpawnTrait.prepareLaunch(
        gameObject,
        target,
        game,
      )),
      (availableSpawns = gameObject.airSpawnTrait.availableSpawns),
      preparedLaunch)
    ) {
      const cruiseLaunch = !!preparedLaunch && !!this.weaponRulesSource &&
        findMissileFamily(this.weaponRulesSource.general, gameObject.rules.spawns) === 'cMisl';
      const secondCruiseLaunch = cruiseLaunch && this.burstsLeft > 0;
      if (garrison) this.burstIndex = garrison.occupyBurstIndex;
      else {
        this.burstsLeft
        ? (this.burstsLeft--, this.burstIndex++, (this.lateralMuzzleMult *= -1))
        : ((this.useBurstDelay = false),
          (this.burstIndex = 0),
          preparedLaunch
            ? (this.burstsLeft = availableSpawns)
            : gameObject.isAircraft()
              ? (this.burstsLeft =
                  aircraftPayload
                    ? this.rules.burst - 1
                    : this.projectileRules.iniRot <= 1
                    ? AIRCRAFT_BURST_COUNT - 1
                    : gameObject.rules.fighter
                      ? AIRCRAFT_ROCKET_BURST_COUNT - 1
                      : AIRCRAFT_FIGHTER_BURST_COUNT - 1)
              : ((this.burstsLeft = this.rules.burst - 1),
                (this.useBurstDelay = true)),
          (this.lateralMuzzleMult = 1));
      0 < this.burstsLeft &&
        (preparedLaunch && 0 < availableSpawns
          ? (this.cooldownTicks = this.rules.iniSpeed)
          : (house && this.rules.isSonic) || (gameObject.isAircraft() && !house)
            ? (this.cooldownTicks = this.rules.rof)
            : (this.cooldownTicks =
                this.useBurstDelay &&
                gameObject.rules.burstDelay[this.burstIndex] !== undefined
                  ? gameObject.rules.burstDelay[this.burstIndex]
                  : game.generateRandomInt(3, 5)));
        this.burstsLeft || this.resetBursts(game);
      }
      this.rules.limboLaunch &&
        (game.limboObject(gameObject, {
          selected: game.getUnitSelection().isSelected(gameObject),
          controlGroup: game
            .getUnitSelection()
            .getOrCreateSelectionModel(gameObject)
            .getControlGroupNumber(),
        }),
        this.warhead.rules.parasite &&
          (target.obj?.isVehicle() || target.obj?.isAircraft()) &&
          target.obj.parasiteableTrait &&
          (target.obj.parasiteableTrait.beingBoarded = true));
      const projectile =
        preparedLaunch ??
        game.createProjectile(
          this.projectileRules.name,
          gameObject,
          this,
          target,
          false,
        );
      if (!projectile.isAircraft()) {
        const crateFirepower = gameObject.isUnit() ? gameObject.crateBonuses.firepower : 1;
        if (house && !this.warhead.rules.sonic) {
          projectile.nativeFiringStrength = house.firepower * crateFirepower;
          projectile.baseDamageMultiplier = damageMultiplier;
        } else {
          projectile.baseDamageMultiplier = damageMultiplier * crateFirepower;
        }
      }
      if (firingPort) projectile.firedFromOpenTransport = true;
      const flh = (firingPort?.flh ?? this.flh).clone();
      if (cruiseLaunch) {
        // SpawnManager takes GetFLH, offsets the second socket, and lifts Z 10 leptons.
        const second = secondCruiseLaunch ? gameObject.art.secondSpawnOffset : undefined;
        flh.forward += second?.forward ?? 0;
        flh.lateral += second?.lateral ?? 0;
        flh.vertical += 10 + (second?.vertical ?? 0);
      } else if (!firingPort?.flh) flh.lateral *= this.lateralMuzzleMult;
      let mapPosition = gameObject.position.getMapPosition();
      if (game.map.isWithinHardBounds(mapPosition)) {
        (projectile.position.moveToLeptons(mapPosition),
          (projectile.position.tileElevation =
            gameObject.position.tileElevation));
        const Vector2 = getVector2Constructor();
        let muzzleOffset = new Vector2(flh.lateral, flh.forward);
        const muzzleFacing = this.getMuzzleFacing() + this.distributedFireAngle;
        muzzleOffset = geometry.rotateVec2(muzzleOffset, firingPort?.flh ? firingPort.direction : muzzleFacing);
        let turretOffset = new Vector2(0, firingPort ? 0 : gameObject.art.turretOffset);
        turretOffset = geometry.rotateVec2(turretOffset, gameObject.direction);
        muzzleOffset.add(turretOffset);
        if (garrisonFireIndex !== undefined) {
          const port = gameObject.art.muzzleFlash?.[garrisonFireIndex];
          const offset = port ? Coords.screenDistanceToWorld(port.x, port.y) : { x: 0, y: 0 };
          muzzleOffset = new Vector2(offset.x, -offset.y);
          projectile.firedFromGarrison = true;
        }
        if (
          gameObject.rules.radialFireSegments &&
          gameObject.rules.distributedFire
        ) {
          const angleIncrement = Math.floor(
            180 / gameObject.rules.radialFireSegments,
          );
          this.distributedFireAngle =
            ((this.distributedFireAngle + angleIncrement + 90) % 180) - 90;
        }
        projectile.direction = muzzleFacing;
        if (garrisonFireIndex === undefined && gameObject.isBuilding() && gameObject.rules.turretAnim) {
          const screenOffset = Coords.screenDistanceToWorld(
            gameObject.rules.turretAnimX,
            gameObject.rules.turretAnimY,
          );
          const foundationCenter = gameObject.getFoundationCenterOffset();
          projectile.position.moveByLeptons(
            -foundationCenter.x + screenOffset.x,
            -foundationCenter.y + screenOffset.y,
          );
        }
        const Vector3 = getVector3Constructor();
        const worldOffset = new Vector3(
          muzzleOffset.x - (cruiseLaunch ? 40 : 0),
          garrisonFireIndex === undefined ? flh.vertical : 0,
          -muzzleOffset.y - (cruiseLaunch ? 40 : 0),
        );
        const muzzleWorldPosition = worldOffset
          .clone()
          .add(projectile.position.worldPosition);
        game.map.isWithinHardBounds(muzzleWorldPosition) &&
          projectile.position.moveByLeptons3(worldOffset);
        !cruiseLaunch && projectile.tileElevation < 0 && (projectile.position.tileElevation = 0);
        const hasBeamEffect = this.rules.diskLaser || this.rules.isMagBeam;
        const fireMuzzle = hasBeamEffect || garrisonFireIndex !== undefined ? projectile.position.worldPosition.clone() : undefined;
        const beamTarget = hasBeamEffect ? { position: target.getWorldCoords().clone(), object: target.obj } : undefined;
        if (garrison && !projectile.isAircraft()) {
          projectile.firingOccupantId = garrison.getFiringOccupant()?.id;
          projectile.occupyDamageMultiplier = garrison.occupyDamageMultiplier ?? 1;
          garrison.recordOccupyShot(this.rules.burst, () => {
            const name = garrison.getFiringOccupyWeaponName();
            return name ? this.weaponRulesSource?.getWeapon(name) : gameObject.primaryWeapon?.rules;
          }, game, gameObject.veteranTrait?.getVeteranRofMultiplier() ?? 1, gameObject.ammoTrait?.ammo, house?.rof);
        }
        projectile.isAircraft()
          ? game.unlimboObject(projectile, projectile.position.tile)
          : game.spawnObject(projectile, projectile.position.tile);
        if (cruiseLaunch) game.events.dispatch(new RocketTakeoffEvent(projectile.position.worldPosition));
        if (this.rules.revealOnFire && target.obj?.isTechno()) {
          const shroud = game.mapShroudTrait.getPlayerShroud(target.obj.owner);
          if (shroud) {
            const shroudType = shroud.getShroudType(gameObject.tile, gameObject.tileElevation);
            (shroudType === ShroudType.Unexplored || shroudType === ShroudType.TemporaryReveal) &&
              shroud.revealTemporarily(gameObject);
          }
        }
        this.rules.decloakToFire && gameObject.cloakableTrait?.uncloak(game);
        game.events.dispatch(new WeaponFireEvent(
          this, gameObject, fireMuzzle, beamTarget, garrisonFireIndex === undefined ? undefined : this.rules.occupantAnim,
        ));
      } else
        preparedLaunch &&
          (preparedLaunch.owner.removeOwnedObject(preparedLaunch),
          preparedLaunch.dispose());
    }
  }

  getMuzzleFacing(): number {
    const gameObject = this.gameObject;
    return !gameObject.isInfantry() &&
      !gameObject.isAircraft() &&
      (gameObject.isBuilding() || gameObject.isVehicle()) &&
      gameObject.turretTrait
      ? gameObject.turretTrait.facing
      : gameObject.direction;
  }
}
S.NUKE_PAYLOAD_NAME = "NukePayload";
export const Weapon: typeof S = S;

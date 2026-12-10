import { StanceType } from './gameobject/infantry/StanceType';
import type { MindControlTargetFacts } from './gameobject/trait/MindControlTypes';
import { isTickTank } from './gameobject/tickTank';
import { canDesignateAirstrike } from './gameobject/airstrike';
import { ZoneType } from './gameobject/unit/ZoneType';
import type { ArmorType } from './type/ArmorType';
import { LandTargeting } from './type/LandTargeting';
import { LandType } from './type/LandType';
import { NavalTargeting } from './type/NavalTargeting';
import { SpeedType } from './type/SpeedType';
import { WeaponType } from './WeaponType';

export interface WeaponTargetingTile {
  landType: LandType;
  onBridgeLandType?: LandType;
}

export interface WeaponTargetingRules {
  armor?: ArmorType;
  canC4?: boolean;
  resourceDestination?: boolean;
  resourceGatherer?: boolean;
  drainable?: boolean;
  berserkFriendly?: boolean;
  attackFriendlies?: boolean;
  immuneToPsionics?: boolean;
  attackCursorOnFriendlies: boolean;
  landTargeting: LandTargeting;
  natural: boolean;
  naval: boolean;
  navalTargeting: NavalTargeting;
  organic: boolean;
  spawned: boolean;
  speedType: SpeedType;
  tickTank?: boolean;
  unnatural: boolean;
}

export interface WeaponTargetingObject extends MindControlTargetFacts {
  berserkTrait?: { isActive(): boolean };
  cloakableTrait?: {
    isCloaked(): boolean;
    isDetectedBy?(viewer: unknown): boolean | undefined;
  };
  deployerTrait?: { landDeploymentFrame?: unknown };
  healthTrait: {
    health: number;
  };
  isAircraft(): boolean;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isTechno(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  mindControllerTrait?: { canControl(target: MindControlTargetFacts): boolean };
  name: string;
  onBridge?: boolean;
  overpoweredTrait?: unknown;
  owner: unknown;
  parasiteableTrait?: {
    isInfested(): boolean;
  };
  rules: WeaponTargetingRules;
  slaveOwner?: object;
  stance: StanceType;
  submergibleTrait?: {
    isSubmerged(): boolean;
  };
  tileElevation: number;
  tntChargeTrait?: {
    getChargeOwner(): unknown;
    hasCharge(): boolean;
  };
  warpedOutTrait: {
    isInvulnerable(): boolean;
  };
  zone: ZoneType;
}

export interface WeaponTargetingProjectileRules {
  isAntiAir: boolean;
  isAntiGround: boolean;
}

export interface WeaponTargetingWeaponRules {
  damage: number;
  drainWeapon?: boolean;
  limboLaunch: boolean;
}

export interface WeaponTargetingWarheadRules {
  airstrike?: boolean;
  psychedelic?: boolean;
  bombDisarm: boolean;
  electricAssault: boolean;
  ivanBomb: boolean;
  isLocomotor?: boolean;
  mindControl: boolean;
  parasite: boolean;
  temporal: boolean;
  verses: ReadonlyMap<ArmorType, number>;
}

export interface WeaponTargetingGeneralRules {
  prism: {
    type: string;
  };
}

export interface WeaponTargetingGame {
  scenarioTeamRuntime?: { getNativeCombatZone?(object: object): ZoneType | undefined };
  alliances: {
    areAllied(firstOwner: unknown, secondOwner: unknown): boolean;
    haveSharedIntel(firstOwner: unknown, secondOwner: unknown): boolean;
  };
  areFriendly(first: WeaponTargetingObject, second: WeaponTargetingObject): boolean;
}

export type WeaponTargetCheck = (
  target: WeaponTargetingObject | undefined,
  tile: WeaponTargetingTile,
  game: WeaponTargetingGame,
  force: boolean | undefined,
  passive: boolean | undefined,
  transportController: object | undefined,
) => boolean;

export class WeaponTargeting {
  private readonly targetChecks: WeaponTargetCheck[] = [];

  constructor(
    private readonly weaponType: WeaponType,
    private readonly projectileRules: WeaponTargetingProjectileRules,
    private readonly weaponRules: WeaponTargetingWeaponRules,
    private readonly warheadRules: WeaponTargetingWarheadRules,
    private readonly gameObject: WeaponTargetingObject,
    private readonly generalRules: WeaponTargetingGeneralRules,
  ) {
    this.initConditions();
  }

  initConditions(): void {
    if (this.weaponRules.drainWeapon) {
      this.targetChecks.push((target, _tile, game) => !!target?.isBuilding() && target.rules.drainable === true && !game.areFriendly(this.gameObject, target));
    }
    if (!this.projectileRules.isAntiGround) this.targetChecks.push((target) => !!target);
    if (this.warheadRules.isLocomotor) {
      // The original FireError refuses new shots during a unit's deployment transition.
      this.targetChecks.push((target) => !!target && (target.isVehicle() || target.isAircraft()) &&
        target.zone !== ZoneType.Air && !target.deployerTrait?.landDeploymentFrame);
    }
    if (this.warheadRules.airstrike) {
      this.targetChecks.push((target, _tile, _game, _force, passive) => !passive && canDesignateAirstrike(target));
    }
    if (this.warheadRules.psychedelic) {
      this.targetChecks.push((target) =>
        !target || (target.isUnit() && !target.rules.immuneToPsionics),
      );
    }
    const prismType = this.generalRules.prism.type;
    if (this.gameObject.name === prismType && this.weaponType === WeaponType.Secondary) {
      this.targetChecks.push(
        (target, _tile, _game, _source, specialTarget) => !(!specialTarget || !target?.isBuilding() || target.name !== prismType || target.owner !== this.gameObject.owner),
      );
    } else if (this.warheadRules.electricAssault) {
      this.targetChecks.push(
          (target, _tile, _game, force, passive) => !((!force && !passive) || !target?.isBuilding() || !target.overpoweredTrait || target.owner !== this.gameObject.owner),
      );
    } else if (this.weaponRules.damage < 0) {
      this.targetChecks.push(
        (target, _tile, game) =>
          !!(
            target !== this.gameObject &&
            target &&
            (target.isUnit() || isTickTank(target)) &&
            game.areFriendly(this.gameObject, target) &&
            target.healthTrait.health < 100 &&
            this.gameObject.isAircraft() === target.isAircraft()
          ),
      );
    } else {
      if (this.warheadRules.bombDisarm) {
        this.targetChecks.push((target, _tile, game, force, passive) => {
          if (!target?.isTechno() || !target.tntChargeTrait?.hasCharge()) return false;
          if (!passive || force) return true;
          if (!game.areFriendly(this.gameObject, target)) return false;
          const chargeOwner = target.tntChargeTrait.getChargeOwner();
          if (!chargeOwner || chargeOwner === this.gameObject.owner) return false;
          return !game.alliances.areAllied(this.gameObject.owner, chargeOwner);
        });
      } else if (this.gameObject.rules.attackCursorOnFriendlies) {
        this.targetChecks.push((_target, _tile, _game, _source, specialTarget) => !specialTarget);
      } else {
        this.targetChecks.push(
          (target, _tile, game, force, _passive, transportController) => {
            if (!target?.isTechno()) return true;
            if (transportController) {
              return target !== this.gameObject && target.owner !== transportController &&
                !game.alliances.areAllied(transportController, target.owner);
            }
            if (this.gameObject.berserkTrait?.isActive()) {
              return target !== this.gameObject && !target.rules.berserkFriendly;
            }
            if (this.gameObject.rules.attackFriendlies) return target !== this.gameObject;
            return force || !game.areFriendly(this.gameObject, target);
          },
        );
      }
      this.targetChecks.push(
        (target, _tile, game) => {
          if (!target?.isTechno() || !target.cloakableTrait?.isCloaked()) return true;
          const viewer = this.gameObject.owner;
          const detected = target.cloakableTrait.isDetectedBy?.(viewer);
          return viewer === target.owner || (detected ?? game.alliances.haveSharedIntel(viewer, target.owner));
        },
      );
      if (this.weaponRules.limboLaunch)
        this.targetChecks.push(
          (target, _tile, _game, _source, specialTarget) => !(specialTarget && target && (target.isVehicle() || target.isAircraft()) && target.parasiteableTrait?.isInfested()),
        );
      if (this.warheadRules.ivanBomb)
        this.targetChecks.push((target) => !(!target?.isTechno() || !target.tntChargeTrait || target.tntChargeTrait.hasCharge()));
      if (this.warheadRules.parasite)
        this.targetChecks.push(
          (target, _tile, _game, force) => !!((!target && force) || target?.isInfantry() || ((target?.isVehicle() || target?.isAircraft()) && target.parasiteableTrait)),
        );
      if (this.warheadRules.mindControl) {
        // GetFireError (gamemd 0x6FCB24–0x6FCB8D) checks both capture
        // admission and armor. A tracked target can change class/armor when
        // an existing attack follows a deployment or other morph.
        this.targetChecks.push((target) =>
          !!target?.isTechno() && !!this.gameObject.mindControllerTrait?.canControl(target) &&
          target.rules.armor !== undefined && (this.warheadRules.verses.get(target.rules.armor) ?? 0) > 0,
        );
      }
      if (!this.warheadRules.temporal)
        this.targetChecks.push((target, _tile, _game, _source, specialTarget) => !(specialTarget && target?.isTechno() && target.warpedOutTrait.isInvulnerable()));
      if (this.gameObject.rules.natural)
        this.targetChecks.push((target) => !target?.isTechno() || !target.rules.unnatural);
    }
    this.targetChecks.push((target, tile, game) => this.canTargetZone(target, tile,
      target && game.scenarioTeamRuntime?.getNativeCombatZone?.(target)));
  }

  canTarget(target: WeaponTargetingObject | undefined, tile: WeaponTargetingTile, game: WeaponTargetingGame, force?: boolean, passive?: boolean, transportController?: object): boolean {
    // TechnoClass::GetFireError rejects a non-null SlaveOwner (0x006FC0C5).
    if (this.gameObject.slaveOwner) return false;
    return this.targetChecks.every((check) => check(target, tile, game, force, passive, transportController));
  }

  canTargetZone(target: WeaponTargetingObject | undefined, tile: WeaponTargetingTile, combatZone?: ZoneType): boolean {
    let zone: ZoneType;
    if (target?.isUnit()) {
      if (target.isInfantry() && target.stance === StanceType.Paradrop && target.tileElevation > 2)
        return this.projectileRules.isAntiAir && (this.projectileRules.isAntiGround || this.weaponType === WeaponType.Secondary);
      zone = combatZone ?? target.zone;
      if (zone === ZoneType.Air) return this.projectileRules.isAntiAir;
      if (this.weaponType === WeaponType.Secondary && this.projectileRules.isAntiAir && !this.projectileRules.isAntiGround) return false;
    } else zone = tile.landType === LandType.Water ? ZoneType.Water : ZoneType.Ground;
    if (this.gameObject.rules.navalTargeting === NavalTargeting.NavalPrimary) {
      // WhatWeaponShouldIUse checks the deck before routing a water or
      // beach target to SelectNavalTargetingWeapon (gamemd 0x006F3754).
      if (target?.onBridge || (!target && tile.onBridgeLandType !== undefined)) zone = ZoneType.Ground;
      else if (tile.landType === LandType.Beach) zone = ZoneType.Water;
    }
    return zone === ZoneType.Water
      ? this.canTargetNaval(this.gameObject.rules.navalTargeting, this.gameObject, target, this.weaponType)
      : this.canTargetLand(this.gameObject.rules.landTargeting, this.weaponType);
  }

  canTargetLand(targeting: LandTargeting, weaponType: WeaponType): boolean {
    switch (targeting) {
      case LandTargeting.LandOk:
        return true;
      case LandTargeting.LandNotOk:
        return false;
      case LandTargeting.LandSecondary:
        return weaponType === WeaponType.Secondary;
      default:
        throw new Error(`Unhandled LandTargeting value "${targeting}"`);
    }
  }

  canTargetNaval(targeting: NavalTargeting, gameObject: WeaponTargetingObject, target: WeaponTargetingObject | undefined, weaponType: WeaponType): boolean {
    switch (targeting) {
      case NavalTargeting.UnderwaterNever:
        return !target || !(target.isVehicle() && target.submergibleTrait?.isSubmerged());
      case NavalTargeting.UnderwaterSecondary:
        return target && target.isVehicle() && target.submergibleTrait && !gameObject.rules.spawned
          ? weaponType === WeaponType.Secondary
          : weaponType === WeaponType.Primary;
      case NavalTargeting.UnderwaterOnly:
        return !!(target && target.isVehicle() && target.submergibleTrait);
      case NavalTargeting.OrganicSecondary:
        // SelectNavalTargetingWeapon (gamemd 0x006F38E0) uses the same
        // second weapon slot for Organic and Unnatural naval targets.
        return target?.isTechno() && (target.rules.organic || target.rules.unnatural)
          ? weaponType === WeaponType.Secondary
          : weaponType === WeaponType.Primary;
      case NavalTargeting.SealSpecial:
        return target?.isTechno() &&
          target.rules.naval &&
          !target.rules.organic &&
          (target.isBuilding() || target.rules.speedType === SpeedType.Float)
          ? weaponType === WeaponType.Secondary
          : weaponType === WeaponType.Primary;
      case NavalTargeting.NavalAll:
        return true;
      case NavalTargeting.NavalPrimary:
        return weaponType === WeaponType.Primary;
      case NavalTargeting.NavalNone:
        return false;
      default:
        throw new Error(`Unhandled NavalTargeting value "${targeting}"`);
    }
  }
}

import { DeathType } from "./gameobject/common/DeathType";
import { StanceType } from "./gameobject/infantry/StanceType";
import { InfDeathType } from "./gameobject/infantry/InfDeathType";
import { ZoneType } from "./gameobject/unit/ZoneType";
import { CallbackTask } from "./gameobject/task/system/CallbackTask";
import { Task } from "./gameobject/task/system/Task";
import { ScatterTask, type ScatterTaskGame } from "./gameobject/task/ScatterTask";
import {
  BridgeOverlayTypes,
  OverlayBridgeType,
} from "./map/BridgeOverlayTypes";
import { NotifyAttack } from "./trait/interface/NotifyAttack";
import { ArmorType } from "./type/ArmorType";
import { CollisionType } from "./gameobject/unit/CollisionType";
import {
  RangeHelper,
  type RangeLocation,
  type RangeTileOccupation,
} from "./gameobject/unit/RangeHelper";
import { RadialTileFinder } from "./map/tileFinder/RadialTileFinder";
import { Coords } from "./Coords";
import { clamp, lerp } from "../util/math";
import { FacingUtil } from "./gameobject/unit/FacingUtil";
import { ObjectType } from "../engine/type/ObjectType";
import { WarheadDetonateEvent } from "./event/WarheadDetonateEvent";
import { CombatImpactLightEvent } from "./event/CombatImpactLightEvent";
import { WeaponType } from "./WeaponType";
import { BerserkTrait, type BerserkUnit } from "./gameobject/trait/BerserkTrait";
import { WeaponRules } from "./rules/WeaponRules";
import { IniSection } from "../data/IniSection";
import { ProjectileRules } from "./rules/ProjectileRules";
import { AnimTerrainEffect, type TerrainEffectGame, type TerrainEffectObject, type TerrainEffectTile } from "./gameobject/common/AnimTerrainEffect";
import { ObjectAttackedEvent } from "./event/ObjectAttackedEvent";
import { SpecialWarheadType } from "./SpecialWarheadType";
import { isYuriEngine } from "./yuri/isYuriEngine";
import { nativeHouseCategory, type NativeHouseDifficultyProfile } from "./ai/NativeHouseDifficulty";
import type { DirectionalTileCollection } from "./map/tileFinder/DirectionalTileFinder";
import type { TileFinderBounds } from "./map/tileFinder/TileFinderTypes";
import type { WarheadRulesInstance as WarheadRules } from "./rules/WarheadRules";

type WarheadWeaponRules = InstanceType<typeof WeaponRules>;
type WarheadProjectileRules = InstanceType<typeof ProjectileRules>;

type WarheadTile = TerrainEffectTile;

interface WarheadHealthTrait {
  health: number;
  getHitPoints(): number;
  healBy(amount: number, source: WarheadTarget, game: WarheadGame): void;
  inflictDamage(
    damage: number,
    attacker: WarheadAttackerInfo | undefined,
    game: WarheadGame,
  ): void;
}

interface WarheadTargetRules {
  armor: ArmorType;
  buildCat?: number;
  /** YR Tank Bunker building (`Bunker=yes`). */
  bunker?: boolean;
  canC4?: boolean;
  damageSelf: boolean;
  fraidycat: boolean;
  immune: boolean;
  immuneToPsionics: boolean;
  immuneToRadiation: boolean;
  immuneToPoison?: boolean;
  insignificant: boolean;
  invisibleInGame: boolean;
  typeImmune: boolean;
  wall: boolean;
  warpable: boolean;
  strength?: number;
}

interface WarheadMapVector {
  angle(): number;
  x: number;
  y: number;
  clone(): WarheadMapVector;
  normalize(): this;
  round(): this;
  sub(vector: Pick<ThreeVector2Like, "x" | "y">): WarheadMapVector;
}

interface WarheadPosition {
  getMapPosition(): WarheadMapVector;
}

export interface WarheadTarget extends TerrainEffectObject {
  airstrikeTrait?: { designate(source: WarheadTarget, target: WarheadTarget, game: WarheadGame): void };
  berserkTrait?: BerserkTrait;
  addTrait(trait: BerserkTrait): void;
  guardMode: boolean;
  attackTrait?: BerserkUnit["attackTrait"];
  isSpawned: boolean;
  isDisposed: boolean;
  isDestroyed: boolean;
  isCrashing: boolean;
  isPanicked: boolean;
  name: string;
  tile: WarheadTile;
  direction: number;
  overlayId: number;
  tileElevation: number;
  zone: ZoneType;
  stance: StanceType;
  owner: {
    isCombatant(): boolean;
    isAi?: boolean;
    nativeHouseDifficulty?: NativeHouseDifficultyProfile;
  };
  rules: WarheadTargetRules;
  healthTrait: WarheadHealthTrait;
  warpedOutTrait: {
    isInvulnerable(): boolean;
  };
  invulnerableTrait: {
    isActive(): boolean;
  };
  moveTrait: {
    reservedPathNodes: { tile: WarheadTile }[];
    isIdle(): boolean;
  };
  unitOrderTrait: {
    clearOrders(): void;
    cancelAllTasks(): void;
    hasTasks(): boolean;
    addTask(task: Task): void;
  };
  suppressionTrait?: {
    isSuppressed(): boolean;
    suppress(): void;
  };
  missileSpawnTrait?: unknown;
  submergibleTrait?: unknown;
  veteranTrait?: {
    getVeteranArmorMultiplier(): number;
  };
  crateBonuses: {
    armor: number;
  };
  bridgeTrait?: unknown;
  delayedKillTrait?: {
    isActive(): boolean;
    activate(frames: number, attacker: WarheadAttackerInfo | undefined): void;
  };
  /** Occupied tank bunker building. */
  tankBunkerTrait?: { isOccupied(): boolean };
  /** Vehicle docked into a bunker (or other dock). */
  dockableTrait?: {
    dock?: {
      rules?: { bunker?: boolean };
      tankBunkerTrait?: { isOccupied(): boolean };
    };
  };
  crashableTrait?: {
    crash(attacker: WarheadAttackerInfo | undefined): void;
  };
  onBridge?: boolean;
  position: WarheadPosition;
  infDeathType?: unknown;
  deathType?: DeathType;
  isTechno(): boolean;
  isUnit(): boolean;
  isInfantry(): boolean;
  isVehicle(): boolean;
  isAircraft(): boolean;
  isBuilding(): boolean;
  isOverlay(): boolean;
  isTerrain(): boolean;
  isBridge(): boolean;
  applyRocking(direction: number, amount: number): void;
  onAttack(game: WarheadGame, attacker: WarheadAttackerInfo | undefined): void;
}

interface WarheadWeaponInfo {
  minRange: number;
  range: number;
  speed: number;
  type: WeaponType;
  rules: WarheadWeaponRules;
  projectileRules: WarheadProjectileRules;
  warhead: m;
}

export interface WarheadAttackerInfo {
  obj?: WarheadTarget;
  player?: unknown;
  weapon?: WarheadWeaponInfo;
  firingOccupantId?: number;
}

export interface WarheadTargetReference {
  obj?: WarheadTarget;
  getBridge?(): WarheadTarget | undefined;
  /** Direct MapClass::DamageArea callers have no projectile target. */
  areaDamage?: boolean;
}

/** Canonical game facet required by {@link Warhead.detonate}. */
export interface WarheadGame extends ScatterTaskGame, Omit<TerrainEffectGame, "map" | "rules"> {
  map: ScatterTaskGame["map"] &
    Omit<TerrainEffectGame["map"], "tiles" | "mapBounds" | "getObjectsOnTile"> & {
      tiles: DirectionalTileCollection<WarheadTile> &
        TerrainEffectGame["map"]["tiles"];
      mapBounds: TileFinderBounds<WarheadTile> &
        TerrainEffectGame["map"]["mapBounds"];
      tileOccupation: RangeTileOccupation & {
        getBridgeOnTile(tile: WarheadTile): { tileElevation: number } | undefined;
      };
      getObjectsOnTile(tile: WarheadTile): WarheadTarget[];
    };
  alliances: {
    areAllied(left: unknown, right: unknown): boolean;
  };
  gameOpts: {
    destroyableBridges: boolean;
  };
  traits: {
    filter<T>(notification: unknown): T[];
  };
  events: {
    dispatch(event: unknown): void;
  };
  rules: TerrainEffectGame["rules"] & {
    audioVisual: {
      weaponNullifyAnim: string;
      weatherConBoltExplosion: string;
    };
    combatDamage: {
      bridgeStrength: number | undefined;
      c4Warhead: string;
      splashList: string[];
    };
  };
  mapRadiationTrait: {
    createRadSite(tile: WarheadTile, radLevel: number, radius: number): void;
  };
  destroyObject(
    target: WarheadTarget,
    attacker: WarheadAttackerInfo | undefined,
    unused: undefined,
    incidental: boolean,
  ): void;
}

class m {
  static SPECIAL_WARHEAD_NAME: string;
  static HE_WARHEAD_NAME: string;
  rules: WarheadRules;

  constructor(rules: WarheadRules) {
    this.rules = rules;
  }

  private isDamageTargetPresent(target: WarheadTarget): boolean {
    return target.isSpawned && !target.isDisposed && !target.isDestroyed && !target.isCrashing;
  }

  canDamage(target: WarheadTarget, tile: WarheadTile, zone: ZoneType): boolean {
    return (
      this.isDamageTargetPresent(target) &&
      !(
        target.isTechno() &&
        target.warpedOutTrait.isInvulnerable() &&
        !this.rules.temporal
      ) &&
      (!target.isUnit() ||
        !target.moveTrait.reservedPathNodes.find(
          (node) => node.tile === tile,
        )) &&
      !!target.healthTrait &&
      (!target.isUnit() ||
        target.zone !== ZoneType.Air ||
        zone === ZoneType.Air) &&
      !(!target.isUnit() && zone === ZoneType.Air) &&
      (!target.isBuilding() || !target.rules.invisibleInGame) &&
      !(
        (target.isTechno() || target.isTerrain()) &&
        target.rules.immune &&
        !this.rules.temporal
      ) &&
      !(target.isTechno() && !target.rules.warpable && this.rules.temporal) &&
      !(
        this.rules.radiation &&
        (!target.isUnit() || target.rules.immuneToRadiation)
      ) &&
      !(
        this.rules.psychicDamage &&
        (!target.isUnit() || target.rules.immuneToPsionics)
      ) &&
      !(this.rules.poison && target.rules.immuneToPoison) &&
      (!target.isOverlay() ||
        !BridgeOverlayTypes.isLowBridgeHead(target.overlayId))
    );
  }

  /**
   * YR Tank Bunker gate (TechnoClass::ReceiveDamage bunker branch):
   * - Targeting an occupied bunker building: PenetratesBunker=yes blocks the building
   *   (damage is meant for the occupant); =no lets the building absorb.
   * - Targeting a vehicle installed in a bunker: PenetratesBunker=no blocks the unit
   *   (building absorbs); =yes damages the unit.
   */
  isBunkerDamageBlocked(target: WarheadTarget): boolean {
    if (
      target.isBuilding() &&
      target.rules.bunker &&
      target.tankBunkerTrait?.isOccupied()
    ) {
      return !!this.rules.penetratesBunker;
    }
    const dock = target.isVehicle() ? target.dockableTrait?.dock : undefined;
    if (dock?.rules?.bunker || dock?.tankBunkerTrait?.isOccupied()) {
      return !this.rules.penetratesBunker;
    }
    return false;
  }

  computeDamage(
    damage: number,
    target: WarheadTarget,
    game: Pick<WarheadGame, "gameOpts">,
    ignoreVerses = false,
  ): number {
    const defendedDamage = this.computeDefendedDamage(damage, target, game, ignoreVerses);
    if (defendedDamage === undefined) return 0;
    return this.hasBuildingDamageMinimum(damage, target)
      ? Math.max(1, Math.trunc(defendedDamage))
      : Math.trunc(defendedDamage);
  }

  private hasBuildingDamageMinimum(damage: number, target: WarheadTarget): boolean {
    // gamemd.exe ObjectClass::ReceiveDamage (0x5F5416–0x5F5454).
    return isYuriEngine() && damage > 0 && target.isBuilding() && target.rules.canC4 === false &&
      !target.rules.immune && !this.rules.psychedelic;
  }

  private computeDefendedDamage(
    damage: number,
    target: WarheadTarget,
    game: Pick<WarheadGame, "gameOpts">,
    ignoreVerses: boolean,
  ): number | undefined {
    let computedDamage = damage;
    if (0 < damage && target.isTechno() && target.invulnerableTrait.isActive())
      return undefined;
    if (0 < damage && this.isBunkerDamageBlocked(target)) return undefined;
    if (
      target.isAircraft() &&
      target.missileSpawnTrait &&
      target.zone !== ZoneType.Air
    )
      return undefined;
    if (
      !game.gameOpts.destroyableBridges &&
      target.isOverlay() &&
      target.bridgeTrait
    )
      return undefined;
    if (
      (this.rules.radiation ||
        this.rules.temporal ||
        !target.isInfantry() ||
        target.stance !== StanceType.Prone ||
        (computedDamage *= this.rules.proneDamage),
      target.isTechno() || target.isOverlay() || target.isTerrain())
    ) {
      let armor = target.isTerrain() ? ArmorType.Wood : target.rules.armor;
      if (target.isOverlay() && target.isBridge()) {
        const bridgeType = BridgeOverlayTypes.getOverlayBridgeType(
          target.overlayId,
        );
        bridgeType === OverlayBridgeType.Wood
          ? (armor = ArmorType.Wood)
          : bridgeType === OverlayBridgeType.Concrete &&
            (armor = ArmorType.Concrete);
      }
      const nativeHouse = target.isTechno() ? target.owner?.nativeHouseDifficulty : undefined;
      if (nativeHouse && computedDamage > 0) {
        const type = target.isBuilding() ? ObjectType.Building : target.isInfantry() ? ObjectType.Infantry :
          target.isAircraft() ? ObjectType.Aircraft : ObjectType.Vehicle;
        const divisor = nativeHouse.categoryArmor[nativeHouseCategory(type, target.rules.buildCat)] *
          (target.isUnit() ? target.crateBonuses.armor : 1);
        const defended = divisor ? Math.trunc(Math.trunc(computedDamage) / divisor) : 0;
        computedDamage = Math.max(1, Math.trunc(defended / (target.veteranTrait?.getVeteranArmorMultiplier() ?? 1)));
      }
      (ignoreVerses &&
        target.isOverlay() &&
        (target.isBridge() || target.rules.wall)) ||
        (computedDamage *= this.rules.verses.get(armor) as number);
      !nativeHouse && 0 < computedDamage &&
        target.isTechno() &&
        target.veteranTrait &&
        (computedDamage /= target.veteranTrait.getVeteranArmorMultiplier());
      !nativeHouse && 0 < computedDamage &&
        target.isUnit() &&
        (computedDamage /= target.crateBonuses.armor);
    }
    return (
      (target.isOverlay() || target.isBuilding()) &&
        target.rules.wall &&
        (this.rules.wallAbsoluteDestroyer
          ? (computedDamage = Number.POSITIVE_INFINITY)
          : this.rules.wall ||
            (this.rules.wood && target.rules.armor === ArmorType.Wood) ||
            (computedDamage = 0)),
      target.isOverlay() &&
        target.isBridge() &&
        (this.rules.wall || (computedDamage = 0)),
      computedDamage
    );
  }

  inflictDamage(
    damage: number,
    target: WarheadTarget,
    attacker: WarheadAttackerInfo | undefined,
    game: WarheadGame,
    incidental = false,
  ): boolean {
    // InfantryClass::ReceiveDamage rejects InfDeath 9 above its current ground or deck level.
    if (this.rules.infDeath === InfDeathType.Mutate && target.isInfantry() &&
        (target.zone === ZoneType.Air || target.tileElevation >
          (target.onBridge ? game.map.tileOccupation.getBridgeOnTile(target.tile)?.tileElevation ?? 0 : 0))) return false;
    if (this.rules.psychedelic) {
      const source = attacker?.player;
      if (damage > 0 && target.isUnit() && !target.rules.immuneToPsionics &&
          (!source || (source !== target.owner && !game.alliances.areAllied(source, target.owner)))) {
        if (!target.berserkTrait) target.addTrait(target.berserkTrait = new BerserkTrait());
        target.berserkTrait.start(target, damage);
      }
      return false;
    }
    const healthTrait = target.healthTrait;
    return (
      damage === Number.POSITIVE_INFINITY &&
        (damage = healthTrait.getHitPoints()),
      healthTrait.inflictDamage(damage, attacker, game),
      game.traits
        .filter<{ [key: symbol]: unknown }>(NotifyAttack)
        .forEach((trait) => {
          (
            trait[NotifyAttack.onAttack] as (
              object: WarheadTarget,
              source: WarheadTarget | undefined,
              runtime: WarheadGame,
            ) => void
          )(target, attacker?.obj, game);
        }),
      target.onAttack(game, attacker),
      game.events.dispatch(
        new ObjectAttackedEvent(target, attacker, incidental),
      ),
      target.isTechno() &&
        !this.rules.temporal &&
        this.supressOrScatterTarget(target, game),
      !healthTrait.health &&
        (target.isInfantry() && (target.infDeathType = this.rules.infDeath),
        this.rules.temporal && (target.deathType = DeathType.Temporal),
        target.isUnit() &&
        target.crashableTrait &&
        target.zone === ZoneType.Air &&
        !this.rules.temporal
          ? target.crashableTrait.crash(attacker)
          : game.destroyObject(target, attacker, undefined, incidental),
        true)
    );
  }

  supressOrScatterTarget(target: WarheadTarget, game: WarheadGame): void {
    target.rules.fraidycat ||
    (target.isVehicle() &&
      !target.owner.isCombatant() &&
      target.rules.insignificant)
      ? target.unitOrderTrait.hasTasks() ||
        (target.isInfantry() && (target.isPanicked = true),
        target.unitOrderTrait.addTask(new ScatterTask(game)),
        target.isInfantry() &&
          target.unitOrderTrait.addTask(
            new CallbackTask(() => (target.isPanicked = false)).setCancellable(
              false,
            ),
          ))
      : target.isInfantry() &&
        (target.moveTrait.isIdle() ||
          target.suppressionTrait?.isSuppressed()) &&
        target.suppressionTrait?.suppress();
  }

  createDummyWeaponInfo(): WarheadWeaponInfo {
    return {
      minRange: 0,
      range: 0,
      speed: Number.POSITIVE_INFINITY,
      type: WeaponType.Primary,
      rules: new WeaponRules(new IniSection("Dummy")),
      projectileRules: new ProjectileRules(
        ObjectType.Projectile,
        new IniSection("Dummy"),
      ),
      warhead: this,
    };
  }

  detonate(
    game: WarheadGame,
    damage: number,
    tile: WarheadTile,
    elevation: number,
    worldPosition: ThreeVector3Like,
    zone: ZoneType,
    collision: CollisionType | undefined,
    targetReference: WarheadTargetReference,
    attackerInfo: WarheadAttackerInfo | undefined,
    specialWarheadType = SpecialWarheadType.None,
    smudgeAnimation?: string,
    damageRadius?: number,
    skipExplodeAnimation = false,
    ignoreOverlayVerses = false,
  ): boolean {
    const weapon = attackerInfo?.weapon ?? this.createDummyWeaponInfo();
    const attacker = attackerInfo?.obj;
    if (this.rules.airstrike) {
      if (attacker && targetReference.obj) attacker.airstrikeTrait?.designate(attacker, targetReference.obj, game);
      return true;
    }
    const player = attackerInfo?.player;
    const isShrapnel = specialWarheadType === SpecialWarheadType.Shrapnel;
    const isLightningStrike =
      specialWarheadType === SpecialWarheadType.LightningStrike;
    const radius = damageRadius
      ? damageRadius / Coords.LEPTONS_PER_TILE
      : this.rules.cellSpread;
    const percentAtMax = this.rules.percentAtMax;
    const damagedTargets = new Set<WarheadTarget>();
    const distances = new Map<WarheadTarget, number[]>();
    const rangeHelper = new RangeHelper(game.map.tileOccupation);
    const tileFinder = new RadialTileFinder(
      game.map.tiles,
      game.map.mapBounds,
      tile,
      {
        width: 1,
        height: 1,
      },
      0,
      Math.ceil(radius),
      () => true,
      false,
    );
    let candidateTile: WarheadTile | undefined;
    while ((candidateTile = tileFinder.getNextTile()))
      for (const candidate of game.map.getObjectsOnTile(candidateTile))
        if (
          (!damagedTargets.has(candidate) || candidate.isBuilding()) &&
          (collision !== CollisionType.UnderBridge ||
            !candidate.isUnit() ||
            !candidate.onBridge) &&
          (!targetReference.areaDamage || collision !== CollisionType.OnBridge ||
            !candidate.isUnit() || candidate.onBridge) &&
          !(
            attacker &&
            candidate.isTechno() &&
            candidate.rules.typeImmune &&
            candidate.owner === player &&
            candidate.name === attacker.name
          ) &&
          (candidate !== attacker || attacker.rules.damageSelf) &&
          this.canDamage(candidate, candidateTile, zone) &&
          (!candidate.isOverlay() ||
            !(
              (!collision &&
                0.1 < Math.abs(candidate.tileElevation - elevation)) ||
              (collision === CollisionType.OnBridge && !candidate.isBridge())
            ))
        ) {
          let distance = candidate.isBuilding()
            ? candidateTile === tile
              ? 0
              : rangeHelper.distance3(candidateTile, worldPosition) /
                Coords.LEPTONS_PER_TILE
            : candidate.isTerrain() || candidate.isOverlay()
              ? rangeHelper.distance3(candidateTile, tile) /
                Coords.LEPTONS_PER_TILE
              : rangeHelper.distance3(
                  candidate as unknown as RangeLocation,
                  worldPosition,
                ) /
                Coords.LEPTONS_PER_TILE;
          if (
            (radius &&
              candidate.isAircraft() &&
              candidate.zone === ZoneType.Air &&
              (distance /= 2),
            distance < 0.001 && (distance = 0),
            !(isShrapnel && candidate.isInfantry() && player) ||
              (candidate.owner !== player &&
                !game.alliances.areAllied(player, candidate.owner)))
          ) {
            if (!radius)
              if (candidate.isTerrain()) {
                if (candidateTile !== tile || !this.rules.wall) continue;
              } else if (
                !isShrapnel &&
                (candidateTile !== tile ||
                  (!candidate.isBuilding() &&
                    (targetReference.areaDamage
                      ? Math.trunc(distance * Coords.LEPTONS_PER_TILE) > 0
                      : candidate !== (targetReference.obj || targetReference.getBridge?.()))))
              )
                continue;
            (radius && distance > radius) ||
              (damagedTargets.add(candidate),
              distances.set(
                candidate,
                candidate.isBuilding()
                  ? (distances.get(candidate) || []).concat(distance)
                  : [distance],
              ));
          }
        }
    let nullified = false;
    let delayedKillTarget: WarheadTarget | undefined;
    // An earlier hit can retire another target synchronously, e.g. a Slave
    // Miner removing its crew on destruction. Revalidate the snapshot here.
    for (const damagedTarget of damagedTargets)
      if (this.isDamageTargetPresent(damagedTarget)) {
        const hasMinimum = this.hasBuildingDamageMinimum(damage, damagedTarget);
        const defendedDamage = this.computeDefendedDamage(
          damage,
          damagedTarget,
          game,
          isLightningStrike || ignoreOverlayVerses,
        );
        const baseDamage = defendedDamage === undefined ? 0 : Math.trunc(defendedDamage);
        const alliedImmune = 0 < damage &&
            !this.rules.affectsAllies &&
            damagedTarget.isTechno() &&
            player &&
            (game.alliances.areAllied(player, damagedTarget.owner) ||
              damagedTarget.owner === player);
        if (defendedDamage !== undefined && !alliedImmune && (baseDamage || hasMinimum))
          for (const distance of distances.get(damagedTarget)!) {
            let appliedDamage = hasMinimum ? defendedDamage : baseDamage;
            if (
              (0 < radius &&
                Number.isFinite(appliedDamage) &&
                (appliedDamage = lerp(
                  appliedDamage,
                  percentAtMax * appliedDamage,
                  distance / radius,
                )),
              !hasMinimum && Math.abs(appliedDamage) < 1 &&
                (!radius || 0.25 <= appliedDamage / baseDamage) &&
                (appliedDamage = +Math.sign(appliedDamage)),
              (appliedDamage = hasMinimum
                ? Math.max(1, Math.trunc(appliedDamage))
                : Math.trunc(appliedDamage)),
              appliedDamage)
            ) {
              const healthTrait = damagedTarget.healthTrait;
              if (appliedDamage < 0) {
                if (!attacker)
                  throw new Error("Expected healer object to be set");
                if (
                  (healthTrait.healBy(-appliedDamage, attacker, game),
                  100 === healthTrait.health)
                )
                  break;
              } else {
                if (
                  (damagedTarget === targetReference.obj &&
                    distance < 1 &&
                    (delayedKillTarget = damagedTarget),
                  this.rules.causesDelayKill &&
                    damagedTarget.isBuilding() &&
                    damagedTarget.delayedKillTrait &&
                    (() => {
                      const hitPoints = healthTrait.getHitPoints();
                      return (
                        appliedDamage >= hitPoints &&
                        ((appliedDamage = hitPoints - 1),
                        damagedTarget.delayedKillTrait.isActive() ||
                          (() => {
                            const delayKillAtMax = this.rules.delayKillAtMax;
                            let delayKillFrames = this.rules.delayKillFrames;
                            ((delayKillFrames = lerp(
                              delayKillFrames,
                              delayKillAtMax * delayKillFrames,
                              distance / radius,
                            )),
                              damagedTarget.delayedKillTrait!.activate(
                                delayKillFrames,
                                attackerInfo,
                              ));
                          })())
                      );
                    })(),
                  this.inflictDamage(
                    appliedDamage,
                    damagedTarget,
                    attackerInfo,
                    game,
                    !delayedKillTarget,
                  ))
                )
                  break;
                if (
                  damagedTarget.isVehicle() &&
                  this.rules.rocker &&
                  0 < (appliedDamage = clamp(baseDamage / 300, 0, 1))
                ) {
                  const rockingDirection =
                    FacingUtil.fromMapCoords(
                      damagedTarget.position
                        .getMapPosition()
                        .clone()
                        .sub(Coords.vecWorldToGround(worldPosition)),
                    ) - damagedTarget.direction;
                  damagedTarget.applyRocking(rockingDirection, appliedDamage);
                }
              }
            }
          }
        else
          damagedTarget.isTechno() &&
            damagedTarget.invulnerableTrait.isActive() &&
            (nullified = true);
      }
    const radLevel = weapon.rules.radLevel;
    radLevel &&
      radius &&
      game.mapRadiationTrait.createRadSite(tile, radLevel, radius + 1);
    const explodeAnimation = skipExplodeAnimation
      ? undefined
      : nullified
        ? game.rules.audioVisual.weaponNullifyAnim
        : this.pickExplodeAnim(
            damage,
            delayedKillTarget,
            zone,
            game,
            isLightningStrike,
          );
    if (!nullified && zone === ZoneType.Ground) {
      const terrainEffect = new AnimTerrainEffect();
      (explodeAnimation &&
        terrainEffect.destroyOre(explodeAnimation, tile, game),
        smudgeAnimation &&
          terrainEffect.spawnSmudges(smudgeAnimation, tile, game),
        explodeAnimation &&
          terrainEffect.spawnSmudges(explodeAnimation, tile, game));
    }
    if (!nullified) CombatImpactLightEvent.emit(game.events, this.rules, worldPosition, damage);
    game.events.dispatch(
      new WarheadDetonateEvent(
        this,
        worldPosition,
        explodeAnimation,
        isLightningStrike,
      ),
    );
    return !nullified;
  }

  pickExplodeAnim(
    damage: number,
    delayedKillTarget: WarheadTarget | undefined,
    zone: ZoneType,
    game: Pick<WarheadGame, "rules" | "generateRandomInt">,
    isLightningStrike: boolean,
  ): string | undefined {
    if (damage) {
      if (isLightningStrike)
        return game.rules.audioVisual.weatherConBoltExplosion;
      if (
        this.rules.conventional &&
        zone === ZoneType.Water &&
        (!delayedKillTarget ||
          delayedKillTarget.isBuilding() ||
          (delayedKillTarget.isVehicle() && delayedKillTarget.submergibleTrait))
      ) {
        const splashList = game.rules.combatDamage.splashList;
        return splashList[
          clamp(Math.floor(damage / 50), 0, splashList.length - 1)
        ];
      }
      const animationCount = this.rules.animList.length;
      if (animationCount) {
        const animationIndex =
          game.rules.combatDamage.c4Warhead === this.rules.name
            ? animationCount - 1
            : this.rules.emEffect
              ? game.generateRandomInt(0, animationCount - 1)
              : clamp(Math.floor(damage / 25), 0, animationCount - 1);
        return this.rules.animList[animationIndex];
      }
    }
  }
}
((m.SPECIAL_WARHEAD_NAME = "Special"), (m.HE_WARHEAD_NAME = "HE"));
export const Warhead: typeof m = m;
export type Warhead = m;

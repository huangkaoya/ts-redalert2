import { PowerLevel } from '../player/trait/PowerTrait';
import { GameSpeed } from '../GameSpeed';
import { ObjectType } from '../../engine/type/ObjectType';
import { runtimePerformanceMonitor } from '../../util/RuntimePerformanceMonitor';
import { MapApi, type MapApiGame, type MapApiMap, type MapApiObject, type MapApiTile } from './MapApi';
import { RulesApi, type RulesApiSource } from './RulesApi';
import type { Vector2 } from '../math/Vector2';
import type { FactoryType } from '../rules/TechnoRules';
import { canToggleLandDeployment, type LandDeploymentMap } from '../order/LandDeployment';
import { permitsGarrisonOwner, type GarrisonAdmissionHouse } from '../garrison/GarrisonAdmission';
import { resolveYuriOccupyWeaponName, type YuriOccupyInfantryRules } from '../garrison/YuriOccupyWeapon';
import { BuildStatus } from '../gameobject/BuildStatus';
import { VeteranLevel } from '../gameobject/unit/VeteranLevel';
import type { SideType } from '../SideType';
import type { ParadropRules } from '../rules/general/ParadropRules';
import type { SpeedType } from '../type/SpeedType';
import { SuperWeaponType } from '../type/SuperWeaponType';
import { AttackOrder } from '../order/AttackOrder';
import type { AttackOrderGame, AttackOrderObject, AttackOrderSource, AttackOrderTarget } from '../order/AttackOrderTypes';
import { LosHelper } from '../gameobject/unit/LosHelper';
import { RangeHelper } from '../gameobject/unit/RangeHelper';
import { isYuriEngine } from '../yuri/isYuriEngine';
import { EventType } from '../event/EventType';
import type { InflictDamageEvent } from '../event/InflictDamageEvent';
import type { GameEvents } from '../GameContracts';

export type GameApiVisibleUnitRelation = 'self' | 'allied' | 'hostile' | 'enemy';

export interface GameApiTile extends MapApiTile {}

export interface GameApiObjectRules {
  name?: string;
  spawnsTiberium?: boolean;
  type?: unknown;
  isSelectableCombatant: boolean;
  deployToLand?: boolean;
}

export interface GameApiWeapon {
  cooldownTicks: number;
  maxRange: number;
  minRange: number;
  projectileRules: unknown;
  rules: unknown;
  speed: number;
  type: unknown;
  warheadRules: unknown;
}

export interface GameApiWeaponSource {
  getCooldownTicks(): number;
  maxRange: number;
  minRange: number;
  projectileRules: unknown;
  range: number;
  rules: unknown;
  speed: number;
  type: unknown;
  warhead: {
    rules: unknown;
  };
}

export interface GameApiObject<Tile extends GameApiTile = GameApiTile> extends MapApiObject<Tile> {
  getFoundation(): unknown;
  healthTrait?: {
    getHitPoints(): number;
    maxHitPoints: number;
  };
  id: number;
  isDestroyed: boolean;
  isTechno(): this is GameApiTechnoObject<Tile>;
  name: string;
  position: {
    worldPosition: {
      clone(): unknown;
    };
  };
  rules: GameApiObjectRules;
  tileElevation: number;
  type: unknown;
}

export interface GameApiTechnoObject<Tile extends GameApiTile = GameApiTile> extends GameApiObject<Tile> {
  armedTrait?: {
    deathWeapon?: GameApiWeaponSource;
  };
  attackTrait?: {
    attackState: unknown;
  };
  autoRepairTrait: {
    isDisabled(): boolean;
  };
  buildStatus: unknown;
  ammo: number;
  berserkTrait?: { isActive(): boolean };
  direction: unknown;
  dockTrait?: {
    getDockTile(dockNumber: number): Tile;
    getFirstAvailableDockNumber(): number | undefined;
    isValidUnitForDock(unit: GameApiTechnoObject<Tile>): boolean;
  };
  disguiseTrait?: {
    getDisguise(): GameApiTechnoObject<Tile> | undefined;
    isDisguised(): boolean;
  };
  deployerTrait?: { isDeployed(): boolean; landDeploymentFrame?: unknown };
  factoryTrait?: {
    deliveringUnit?: GameApiObject<Tile>;
    status: unknown;
    type?: FactoryType;
  };
  garrisonTrait?: {
    maxOccupants: number;
    units: GameApiObject<Tile>[];
    canBeOccupied(): boolean;
    occupyWeaponRange?: number;
    occupyDamageMultiplier?: number;
    occupyRofMultiplier?: number;
    canYuriOccupyFire?(): boolean;
    isOccupyRearming?(tick: number): boolean;
  };
  guardMode: unknown;
  harvesterTrait?: {
    gems: number;
    ore: number;
  };
  isAircraft(): boolean;
  isBuilding(): boolean;
  isInfantry(): boolean;
  isUnit(): boolean;
  isVehicle(): boolean;
  locomotorLiftTrait?: {
    getTarget(): { id: number } | undefined;
    isLifted(): boolean;
  };
  mindControllableTrait?: {
    getController(): GameApiObject<Tile> | undefined;
  };
  moveTrait: {
    isDisabled(): boolean;
    velocity: {
      clone(): unknown;
    };
  };
  onBridge: boolean;
  owner: GameApiPlayer<Tile>;
  poweredTrait?: {
    isPoweredOn(): boolean;
  };
  primaryWeapon?: GameApiWeaponSource;
  purchaseValue: number;
  rallyTrait?: {
    getRallyPoint(): unknown;
  };
  secondaryWeapon?: GameApiWeaponSource;
  sight: number;
  stance: unknown;
  tankBunkerTrait?: {
    bunkerWeaponRangeBonus: number;
    getOccupant(): { id: number } | undefined;
  };
  tntChargeTrait?: {
    getTicksLeft(): number;
  };
  transportTrait?: {
    getMaxCapacity(): number;
    getOccupiedCapacity(): number;
  };
  turretNo: number;
  turretTrait?: {
    facing: unknown;
  };
  unitOrderTrait: {
    hasTasks(): boolean;
  };
  veteranLevel: unknown;
  veteranTrait?: { getExperienceRank(): VeteranLevel };
  warpedOutTrait: {
    isActive(): boolean;
  };
  zone: unknown;
}

export interface GameApiPlayer<Tile extends GameApiTile = GameApiTile> {
  country: unknown;
  credits: number;
  defeated: boolean;
  getOwnedObjects(): GameApiTechnoObject<Tile>[];
  isAi: boolean;
  isCombatant(): boolean;
  isObserver: boolean;
  name: string;
  scenarioMultiplayPassive?: boolean;
  powerTrait?: {
    drain: number;
    level: PowerLevel;
    power: number;
  };
  production?: {
    getStolenTechSnapshot(): unknown[];
    getVeteranTypesSnapshot(): unknown[];
    getPrimaryFactory?(factoryType: FactoryType): { id: number } | undefined;
  };
  radarTrait?: {
    isDisabled(): boolean;
  };
  startLocation?: number;
  superWeaponsTrait: {
    getAll(): GameApiSuperWeapon[];
  };
  sharedDetectDisguiseTrait?: {
    has(object: GameApiTechnoObject<Tile>): boolean;
  };
}

export interface GameApiSuperWeapon {
  getTimerSeconds(): number;
  rules: {
    type: unknown;
  };
  status: unknown;
}

export interface GameApiBuildingRules {
  constructionYard: boolean;
}

export interface GameApiArtObject {
  foundation: unknown;
  foundationCenter: unknown;
}

export interface GameApiRules extends RulesApiSource {
  crateRules: {
    waterCrateImg: string;
  };
  general: unknown;
  getBuilding(name: string): GameApiBuildingRules;
}

/** Typed RulesApi over {@link GameApiRules} — `new RulesApi(game.rules)` assigns directly. */
export type GameApiRulesApi = RulesApi<GameApiRules>;

export interface GameApiMap<Tile extends GameApiTile = GameApiTile> extends MapApiMap<Tile, GameApiObject<Tile>> {
  technosByTile: {
    queryRange(area: unknown): GameApiObject<Tile>[];
  };
  tileOccupation: MapApiMap<Tile, GameApiObject<Tile>>['tileOccupation'] & {
    calculateTilesForGameObject(tile: Tile, object: GameApiObject<Tile>): Tile[];
  };
}

export interface GameApiCrate<Tile extends GameApiTile = GameApiTile> {
  id: number;
  name: string;
  tile: Tile;
  tileElevation: number;
}

export interface GameApiGame<Tile extends GameApiTile = GameApiTile, Player extends GameApiPlayer<Tile> = GameApiPlayer<Tile>> extends MapApiGame<Tile, GameApiObject<Tile>> {
  ai: {
    getIni(): unknown;
  };
  alliances: {
    areAllied(first: GameApiPlayer<Tile>, second: GameApiPlayer<Tile>): boolean;
  };
  art: {
    getIni(): unknown;
    getObject(name: string, type: ObjectType): GameApiArtObject;
  };
  crateGeneratorTrait: {
    crates: Set<{
      obj: GameApiCrate<Tile>;
    }>;
  };
  currentTick: number;
  currentTime: number;
  events?: GameEvents;
  gameOpts: {
    cratesAppear: boolean;
  };
  generateRandom(): number;
  generateRandomInt(min: number, max: number): number;
  getCombatants(): Player[];
  getCivilianPlayer(): Player;
  getConstructionWorker(player: Player): {
    canPlaceAt(name: string, tile: Tile, options: GameApiBuildingPlacementOptions): boolean;
  };
  getNonNeutralPlayers(): Player[];
  getObjectById(id: number): GameApiObject<Tile>;
  getPlayerByName(name: string): Player | undefined;
  getWorld(): {
    getAllObjects(): GameApiObject<Tile>[];
    hasObjectId(id: number): boolean;
  };
  map: GameApiMap<Tile> & LandDeploymentMap<Tile>;
  mapRadiationTrait: {
    getRadLevel(tile: Tile): number | undefined;
  };
  mapShroudTrait: {
    getPlayerShroud(player: Player): {
      isShrouded(tile: Tile, elevation: number): boolean;
    } | undefined;
  };
  rules: GameApiRules;
  speed: {
    value: number;
  };
}

export interface GameApiBuildingPlacementOptions {
  ignoreAdjacent?: boolean;
  normalizedTile: boolean;
  useCommandShroud?: boolean;
}

export interface GameApiBuildingPlacementData {
  foundation: unknown;
  foundationCenter: unknown;
}

export interface GameApiPlayerData {
  country: unknown;
  credits: number;
  infiltrationBonuses: {
    stolenTechSides: unknown[];
    veteranFactoryTypes: unknown[];
  };
  isAi: boolean;
  isCombatant: boolean;
  isObserver: boolean;
  name: string;
  power: {
    drain: number;
    isLowPower: boolean;
    total: number;
  };
  radarDisabled: boolean;
  startLocation: Vector2 | undefined;
}

export interface GameApiGameObjectData<Tile extends GameApiTile = GameApiTile> {
  foundation: unknown;
  hitPoints: number | undefined;
  id: number;
  maxHitPoints: number | undefined;
  name: string;
  owner: string | undefined;
  rules: GameApiObjectRules;
  tile: Tile;
  tileElevation: number;
  type: unknown;
  worldPosition: unknown;
}

export interface GameApiUnitData<Tile extends GameApiTile = GameApiTile> extends GameApiGameObjectData<Tile> {
  ammo: number | undefined;
  attackState: unknown;
  buildStatus: unknown;
  canMove: boolean | undefined;
  deathWeapon: GameApiWeapon | undefined;
  direction: unknown;
  deployed?: boolean;
  canDeploy?: boolean;
  disguise: {
    objectType: unknown;
    owner: string | undefined;
    rulesName: string | undefined;
  } | null;
  disguiseDetectedByPlayers: string[];
  factory: {
    deliveringUnit: number | undefined;
    status: unknown;
    isPrimary?: boolean;
  } | undefined;
  garrisonUnitCount: number | undefined;
  garrisonUnitsMax: number | undefined;
  garrisonCanOccupy?: boolean;
  guardMode: unknown;
  harvestedGems: number | undefined;
  harvestedOre: number | undefined;
  hasWrenchRepair: boolean;
  isIdle: boolean;
  isLocomotorLifted?: boolean;
  isBerserk?: boolean;
  isPoweredOn: boolean | undefined;
  isWarpedOut: boolean;
  liftedObjectId?: number;
  mindControlledBy: number | undefined;
  onBridge: boolean | undefined;
  owner: string;
  passengerSlotCount: number | undefined;
  passengerSlotMax: number | undefined;
  primaryWeapon: GameApiWeapon | undefined;
  purchaseValue: number;
  rallyPoint: unknown;
  secondaryWeapon: GameApiWeapon | undefined;
  sight: number;
  stance: unknown;
  tntTimer: number | undefined;
  turretFacing: unknown;
  turretNo: number | undefined;
  velocity: unknown;
  veteranLevel: unknown;
  zone: unknown;
}

export interface GameApiGarrisonSite<Tile extends GameApiTile = GameApiTile> {
  id: number;
  owner: string;
  hostile: boolean;
  tile: Tile;
  width: number;
  height: number;
  fireRange: number | undefined;
  canEnter: boolean;
  capacity: number;
  occupied: number;
  ownOccupants: readonly number[];
  hostileWeapons: readonly GameApiGarrisonWeapon[];
}

export interface GameApiGarrisonWeapon {
  range: number;
  isAntiGround: boolean;
  isAntiAir: boolean;
  verses: ReadonlyMap<number, number>;
  /** Nominal damage per simulation tick before applying the target's Verses. */
  damagePerTick?: number;
}

export interface GameApiTankBunkerData {
  occupantId?: number;
  hasFreeDock: boolean;
  rangeBonus: number;
}

export interface GameApiParadropPassenger {
  count: number;
  speedType: SpeedType;
  armor: number;
  occupyWeapon?: GameApiGarrisonWeapon;
  fieldWeapons?: readonly GameApiGarrisonWeapon[];
}

export interface GameApiAttackDamage {
  attackerId: number;
  targetId: number;
  fraction: number;
}

export interface GameApiVisibleCrate<Tile extends GameApiTile = GameApiTile> {
  id: number;
  name: string;
  tile: Tile;
  water: boolean;
}

export interface GameApiSuperWeaponData {
  playerName: string;
  status: unknown;
  timerSeconds: number;
  type: unknown;
}

export class GameApi<
  Tile extends GameApiTile = GameApiTile,
  Player extends GameApiPlayer<Tile> = GameApiPlayer<Tile>,
> {
  private readonly map: MapApi<Tile, GameApiObject<Tile>>;
  private readonly rules: GameApiRulesApi;
  private visibleUnitObjectsCacheTick = -1;
  private worldTechnos: GameApiTechnoObject<Tile>[] | undefined;
  private readonly visibleUnitObjectsCache = new Map<string, GameApiTechnoObject<Tile>[]>();
  private readonly visibleHostileObjectsCache = new Map<string, GameApiTechnoObject<Tile>[]>();
  private readonly visibleGameObjectDataCache = new Map<string, GameApiGameObjectData<Tile>[]>();
  private readonly visibleUnitDataCache = new Map<string, GameApiUnitData<Tile>[]>();
  private readonly visibleGarrisonSitesCache = new Map<string, GameApiGarrisonSite<Tile>[]>();

  constructor(
    private readonly game: GameApiGame<Tile, Player>,
    private readonly deterministic: boolean,
  ) {
    this.map = new MapApi(game);
    this.rules = new RulesApi(game.rules);
  }

  get mapApi(): MapApi<Tile, GameApiObject<Tile>> {
    return this.map;
  }

  get rulesApi(): GameApiRulesApi {
    return this.rules;
  }

  isPlayerDefeated(playerName: string): boolean {
    return this.game.getPlayerByName(playerName)!.defeated;
  }

  areAlliedPlayers(firstPlayerName: string, secondPlayerName: string): boolean {
    const first = this.game.getPlayerByName(firstPlayerName);
    if (!first) throw new Error(`Player "${firstPlayerName}" doesn't exist`);
    const second = this.game.getPlayerByName(secondPlayerName);
    if (!second) throw new Error(`Player "${secondPlayerName}" doesn't exist`);
    return this.game.alliances.areAllied(first, second);
  }

  canPlaceBuilding(playerName: string, buildingName: string, tile: Tile, options?: Omit<GameApiBuildingPlacementOptions, 'normalizedTile'>): boolean {
    const player = this.game.getPlayerByName(playerName);
    if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
    const placementOptions = options ?? {};
    placementOptions.ignoreAdjacent ??= this.rules.getBuilding(buildingName).constructionYard;
    return this.game.getConstructionWorker(player).canPlaceAt(buildingName, tile, {
      normalizedTile: true,
      ...placementOptions,
    });
  }

  getBuildingPlacementData(buildingName: string): GameApiBuildingPlacementData {
    const art = this.game.art.getObject(buildingName, ObjectType.Building);
    return {
      foundation: art.foundation,
      foundationCenter: art.foundationCenter,
    };
  }

  getPlayers(): string[] {
    return this.game.getNonNeutralPlayers().map((player) => player.name);
  }

  getPlayerData(playerName: string): GameApiPlayerData {
    const player = this.game.getPlayerByName(playerName);
    if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
    return {
      name: player.name,
      country: player.country,
      startLocation: this.map.getStartingLocations()[player.startLocation ?? 0],
      isObserver: player.isObserver,
      isAi: player.isAi,
      isCombatant: player.isCombatant(),
      credits: player.credits,
      power: {
        total: player.powerTrait?.power ?? 0,
        drain: player.powerTrait?.drain ?? 0,
        isLowPower: player.powerTrait?.level === PowerLevel.Low,
      },
      radarDisabled: !!player.radarTrait?.isDisabled(),
      infiltrationBonuses: {
        veteranFactoryTypes: player.production?.getVeteranTypesSnapshot() ?? [],
        stolenTechSides: player.production?.getStolenTechSnapshot() ?? [],
      },
    };
  }

  getAllTerrainObjects(): number[] {
    return this.game
      .getWorld()
      .getAllObjects()
      .filter((object) => object.isTerrain())
      .map((object) => object.id);
  }

  getAllUnits(predicate: (rules: GameApiObjectRules) => boolean = () => true): number[] {
    return this.game
      .getWorld()
      .getAllObjects()
      .filter((object) => object.isTechno() && predicate(object.rules))
      .map((object) => object.id);
  }

  getNeutralUnits(predicate: (rules: GameApiObjectRules) => boolean = () => true): number[] {
    return this.game
      .getCivilianPlayer()
      .getOwnedObjects()
      .filter((object) => predicate(object.rules))
      .map((object) => object.id);
  }

  getUnitsInArea(area: unknown): number[] {
    return this.game.map.technosByTile.queryRange(area).map((object) => object.id);
  }

  getVisibleUnits(playerName: string, relation: GameApiVisibleUnitRelation, predicate: (rules: GameApiObjectRules) => boolean = () => true): number[] {
    const visibleUnitsStartedAt = runtimePerformanceMonitor.begin('visibleUnits');
    runtimePerformanceMonitor.increment('visibleUnitQueries');
    try {
      return this.getVisibleUnitObjects(playerName, relation)
        .filter((object) => predicate(object.rules))
        .map((object) => object.id);
    } finally {
      runtimePerformanceMonitor.end('visibleUnits', visibleUnitsStartedAt);
    }
  }

  getVisibleUnitsData(playerName: string, relation: GameApiVisibleUnitRelation, predicate: (rules: GameApiObjectRules) => boolean = () => true): GameApiGameObjectData<Tile>[] {
    const visibleUnitsStartedAt = runtimePerformanceMonitor.begin('visibleUnits');
    runtimePerformanceMonitor.increment('visibleUnitQueries');
    try {
      const objects = this.getVisibleUnitObjects(playerName, relation);
      const observer = this.game.getPlayerByName(playerName);
      const cacheKey = this.visibleRelationCacheKey(observer!.name, relation);
      let projected = this.visibleGameObjectDataCache.get(cacheKey);
      if (!projected) {
        projected = objects.map((object) => this.projectGameObjectData(object));
        this.visibleGameObjectDataCache.set(cacheKey, projected);
      }
      return projected.filter((object) => predicate(object.rules));
    } finally {
      runtimePerformanceMonitor.end('visibleUnits', visibleUnitsStartedAt);
    }
  }

  getVisibleUnitData(playerName: string, relation: GameApiVisibleUnitRelation, predicate: (rules: GameApiObjectRules) => boolean = () => true): GameApiUnitData<Tile>[] {
    const visibleUnitsStartedAt = runtimePerformanceMonitor.begin('visibleUnits');
    runtimePerformanceMonitor.increment('visibleUnitQueries');
    try {
      const objects = this.getVisibleUnitObjects(playerName, relation);
      const observer = this.game.getPlayerByName(playerName);
      const cacheKey = this.visibleRelationCacheKey(observer!.name, relation);
      let projected = this.visibleUnitDataCache.get(cacheKey);
      if (!projected) {
        projected = objects.map((object) => this.projectUnitData(object));
        this.visibleUnitDataCache.set(cacheKey, projected);
      }
      return projected.filter((object) => predicate(object.rules));
    } finally {
      runtimePerformanceMonitor.end('visibleUnits', visibleUnitsStartedAt);
    }
  }

  getVisibleNeutralGarrisons(playerName: string): GameApiUnitData<Tile>[] {
    const player = this.game.getPlayerByName(playerName);
    if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
    return this.getVisibleHostileObjects(player).filter(object => {
      const house = object.owner;
      return object.isBuilding() && !house.isCombatant() &&
        permitsGarrisonOwner(house as GarrisonAdmissionHouse, player as GarrisonAdmissionHouse) &&
        object.garrisonTrait?.canBeOccupied() && !object.garrisonTrait.units.length;
    }).map(object => this.projectUnitData(object));
  }

  getParadropPayload(playerName: string, type: SuperWeaponType): GameApiParadropPassenger[] {
    const player = this.game.getPlayerByName(playerName);
    if (!player || (type !== SuperWeaponType.ParaDrop && type !== SuperWeaponType.AmerParaDrop)) return [];
    const country = player.country as { side: SideType } | undefined;
    const { paradrop } = this.game.rules.general as { paradrop: InstanceType<typeof ParadropRules> };
    const squads = type === SuperWeaponType.AmerParaDrop
      ? paradrop.amerParaDrop
      : country && paradrop.getParadropSquads(country.side);
    return (squads ?? []).flatMap(({ inf, num }) => {
      if (!this.rules.hasObject(inf, ObjectType.Infantry)) return [];
      const rules = this.rules.getObject(inf, ObjectType.Infantry) as YuriOccupyInfantryRules & {
        speedType: SpeedType;
        armor: number;
        occupier: boolean;
        secondary?: string;
      };
      return [{
        count: num,
        speedType: rules.speedType,
        armor: rules.armor,
        occupyWeapon: rules.occupier
          ? this.projectWeaponTargetProfile(resolveYuriOccupyWeaponName({ rules, veteranLevel: VeteranLevel.None }))
          : undefined,
        fieldWeapons: [rules.primary, rules.secondary].flatMap(name => {
          const weapon = this.projectWeaponTargetProfile(name);
          return weapon ? [weapon] : [];
        }),
      }];
    });
  }

  /** Subscribe to real applied damage from this player's attacks. No damage is inferred from shroud or orders. */
  subscribeAttackDamage(playerName: string, listener: (damage: GameApiAttackDamage) => void): () => void {
    const events = this.game.events!;
    return events.subscribe(EventType.InflictDamage, (event) => {
      const damage = event as unknown as InflictDamageEvent<Pick<GameApiObject<Tile>, 'id' | 'isTechno'>, {
        player?: { name: string };
        obj?: { id: number };
        firingOccupantId?: number;
      } | undefined>;
      const attackerId = damage.attacker?.firingOccupantId ?? damage.attacker?.obj?.id;
      if (damage.attacker?.player?.name === playerName && attackerId !== undefined && damage.target.isTechno()) {
        listener({
          attackerId,
          targetId: damage.target.id,
          fraction: (damage.prevHealth - damage.currentHealth) / 100,
        });
      }
    });
  }

  getVisibleGarrisonSites(playerName: string): GameApiGarrisonSite<Tile>[] {
    const player = this.game.getPlayerByName(playerName);
    if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
    this.refreshVisibleCachesIfNeeded();
    const cached = this.visibleGarrisonSitesCache.get(player.name);
    if (cached) return cached;
    const objects = [...player.getOwnedObjects(), ...this.getVisibleHostileObjects(player)];
    const sites = objects.flatMap(object => {
      const garrison = object.garrisonTrait;
      const rules = object.rules as { canOccupyFire?: boolean; legalTarget?: boolean; invisibleInGame?: boolean };
      if (!object.isBuilding() || !garrison || !rules.canOccupyFire || rules.legalTarget === false ||
        rules.invisibleInGame || object.isDestroyed) return [];
      const foundation = object.getFoundation() as { width: number; height: number } | undefined;
      if (!foundation) return [];
      const self = object.owner === player;
      const hostile = !self && object.owner.isCombatant() && !this.game.alliances.areAllied(player, object.owner);
      const canEnterHouse = self || (!object.owner.isCombatant() && permitsGarrisonOwner(
        object.owner as GarrisonAdmissionHouse, player as GarrisonAdmissionHouse,
      ));
      if (!canEnterHouse && !(hostile && garrison.units.length)) return [];
      const ownOccupants = self ? garrison.units.filter(unit => unit.isTechno() && unit.owner === player).map(unit => unit.id) : [];
      const active = object.buildStatus === BuildStatus.Ready && !object.warpedOutTrait.isActive();
      const canEnter = canEnterHouse && active &&
        this.game.map.mapBounds.isWithinBounds(object.tile) && garrison.canBeOccupied() &&
        ownOccupants.length === garrison.units.length && garrison.units.length < garrison.maxOccupants;
      const hostileWeapons = hostile && active
        ? garrison.units.flatMap(unit => {
          const weapon = unit.isTechno() && unit.isInfantry() ? this.getInfantryGarrisonWeapon(unit) : undefined;
          if (!weapon) return [];
          const occupancyRate = garrison.occupyRofMultiplier ?? 1;
          return [{ ...weapon, damagePerTick: (weapon.damagePerTick ?? 0) * (garrison.occupyDamageMultiplier ?? 1) *
            (occupancyRate > 0 ? occupancyRate : 1) }];
        })
        : [];
      return [{ id: object.id, owner: object.owner.name, hostile, tile: object.tile,
        width: foundation.width, height: foundation.height, fireRange: garrison.occupyWeaponRange,
        canEnter, capacity: garrison.maxOccupants, occupied: garrison.units.length, ownOccupants, hostileWeapons }];
    });
    this.visibleGarrisonSitesCache.set(player.name, sites);
    return sites;
  }

  getGarrisonWeapon(playerName: string, unitId: number): GameApiGarrisonWeapon | undefined {
    if (!this.game.getWorld().hasObjectId(unitId)) return;
    const object = this.game.getObjectById(unitId);
    if (!object.isTechno() || !object.isInfantry() || object.owner.name !== playerName ||
      !(object.rules as { occupier?: boolean }).occupier) return;
    return this.getInfantryGarrisonWeapon(object);
  }

  getTankBunkerData(playerName: string, bunkerId: number): GameApiTankBunkerData | undefined {
    const ready = this.getReadyOwnedTankBunker(playerName, bunkerId);
    if (!ready) return;
    return {
      occupantId: ready.trait.getOccupant()?.id,
      hasFreeDock: ready.dock.getFirstAvailableDockNumber() !== undefined,
      rangeBonus: ready.trait.bunkerWeaponRangeBonus,
    };
  }

  getTankBunkerApproach(playerName: string, bunkerId: number, unitId: number): Tile[] | undefined {
    const ready = this.getReadyOwnedTankBunker(playerName, bunkerId);
    if (!ready || !this.game.getWorld().hasObjectId(unitId)) return;
    const { bunker, dock } = ready;
    const unit = this.game.getObjectById(unitId);
    const slot = dock.getFirstAvailableDockNumber();
    if (slot === undefined || !unit.isTechno() || !unit.isVehicle() || unit.owner.name !== playerName ||
      unit.isDestroyed || !dock.isValidUnitForDock(unit)) return;
    const destination = dock.getDockTile(slot);
    if (unit.tile === destination && !unit.onBridge) return [destination];
    const speed = (unit.rules as { speedType?: SpeedType }).speedType;
    if (speed === undefined) return;
    // Match MoveToDockTask: the reservation allows crossing the footprint of
    // this bunker. Other buildings and the underlying terrain remain blockers.
    const options = { bestEffort: false, ignoredBlockers: [bunker], maxExpandedNodes: 512 };
    const path = this.game.map.terrain.computePath(speed, false, unit.tile, unit.onBridge, destination, false, options);
    if (path[0]?.tile === destination) return path.map(node => node.tile);
  }

  private getReadyOwnedTankBunker(playerName: string, bunkerId: number) {
    if (!this.game.getWorld().hasObjectId(bunkerId)) return;
    const bunker = this.game.getObjectById(bunkerId);
    if (!bunker.isTechno() || !bunker.isBuilding() || bunker.owner.name !== playerName || bunker.isDestroyed ||
      bunker.buildStatus !== BuildStatus.Ready || bunker.warpedOutTrait.isActive()) return;
    const { dockTrait: dock, tankBunkerTrait: trait } = bunker;
    if (dock && trait) return { bunker, dock, trait };
  }

  /** Finds visible targets the current occupant can legally fire on and the next shot's ready damage. */
  getGarrisonFireSolutions(playerName: string, buildingId: number): ReadonlyMap<number, number> | undefined {
    if (!isYuriEngine() || !this.game.getWorld().hasObjectId(buildingId)) return;
    const building = this.game.getObjectById(buildingId);
    if (!building.isTechno() || !building.isBuilding() || building.owner.name !== playerName ||
      building.isDestroyed || building.warpedOutTrait.isActive() || building.buildStatus !== BuildStatus.Ready) return;
    const garrison = building.garrisonTrait;
    if (!garrison?.canYuriOccupyFire?.()) return;
    const fireSolutions = new Map<number, number>();
    const game = this.game as GameApiGame<Tile, Player> & AttackOrderGame;
    const source = building as GameApiTechnoObject<Tile> & AttackOrderSource;
    const order = new AttackOrder(game);
    if (!source.attackTrait || source.attackTrait.isDisabled()) return fireSolutions;
    const line = new LosHelper(game.map.tiles, game.map.tileOccupation);
    const rearming = garrison.isOccupyRearming?.(this.game.currentTick);
    for (const object of this.getVisibleUnitObjects(playerName, 'enemy')) {
      const target = object as GameApiTechnoObject<Tile> & AttackOrderObject;
      const attackTarget = game.createTarget(target, target.tile) as AttackOrderTarget;
      order.set(source, attackTarget);
      if (!order.isValid()) continue;
      const weapon = source.attackTrait.selectWeaponVersus(source, attackTarget, game);
      if (!weapon || !line.hasLineOfSight(source, target, weapon)) continue;
      const warhead = weapon.warhead.rules as typeof weapon.warhead.rules & { verses: ReadonlyMap<number, number> };
      const effect = warhead.verses.get(target.rules.armor) ?? 0;
      const damage = weapon.rules.damage * effect * (garrison.occupyDamageMultiplier ?? 1);
      if (damage > 0) fireSolutions.set(target.id, rearming ? 0 : damage);
    }
    return fireSolutions;
  }

  /** Checks the ordinary attack's real range and visibility without starting a movement task. */
  canFireFromGroundTile(playerName: string, unitId: number, targetId: number, tile?: Tile, assumeDeployed?: boolean): boolean {
    const world = this.game.getWorld();
    if (!world.hasObjectId(unitId) || !world.hasObjectId(targetId)) return false;
    const object = this.game.getObjectById(unitId);
    const candidate = this.game.getObjectById(targetId);
    if (!object.isTechno() || !object.isUnit() || object.owner.name !== playerName || !candidate.isTechno() ||
      !this.getVisibleUnitObjects(playerName, 'enemy').includes(candidate)) return false;

    const game = this.game as GameApiGame<Tile, Player> & AttackOrderGame;
    const source = object as GameApiTechnoObject<Tile> & AttackOrderSource;
    const target = candidate as GameApiTechnoObject<Tile> & AttackOrderObject;
    if (!source.attackTrait || source.attackTrait.isDisabled()) return false;
    const order = new AttackOrder(game, { assumeDeployed });
    const attackTarget = game.createTarget(target, target.tile) as AttackOrderTarget;
    order.set(source, attackTarget);
    if (!order.isValid()) return false;
    const weapon = source.attackTrait.selectWeaponVersus(source, attackTarget, game, false, false, assumeDeployed);
    const map: AttackOrderGame['map'] = game.map;
    const firingTile = tile && tile !== source.tile ? map.tiles.getByMapCoords(tile.rx, tile.ry) : undefined;
    if (tile && tile !== source.tile && !firingTile) return false;
    return !!weapon && new RangeHelper(game.map.tileOccupation)
      .isInWeaponRange(source, target, weapon, game.rules, firingTile) &&
      new LosHelper(map.tiles, map.tileOccupation).hasLineOfSight(firingTile ?? source, target, weapon);
  }

  private getInfantryGarrisonWeapon(object: GameApiTechnoObject<Tile>): GameApiGarrisonWeapon | undefined {
    return this.projectWeaponTargetProfile(resolveYuriOccupyWeaponName({
      rules: object.rules as GameApiObjectRules & YuriOccupyInfantryRules, veteranLevel: object.veteranLevel as VeteranLevel,
      experienceRank: object.veteranTrait?.getExperienceRank(),
      primaryWeapon: object.primaryWeapon?.rules as { name: string } | undefined,
    }));
  }

  private projectWeaponTargetProfile(name: string | undefined): GameApiGarrisonWeapon | undefined {
    if (!name) return;
    const weapon = this.rules.getWeapon(name) as {
      range: number; damage: number; burst: number; rof: number; neverUse: boolean; projectile: string; warhead: string;
    };
    if (!weapon || weapon.neverUse || weapon.damage <= 0) return;
    const projectile = this.rules.getProjectile(weapon.projectile) as { isAntiGround: boolean; isAntiAir: boolean };
    const warhead = this.rules.getWarhead(weapon.warhead) as { verses: ReadonlyMap<number, number> };
    return { range: weapon.range, isAntiGround: projectile.isAntiGround, isAntiAir: projectile.isAntiAir,
      verses: warhead.verses, damagePerTick: weapon.damage * Math.max(1, weapon.burst) / Math.max(1, weapon.rof) };
  }

  getVisibleCrates(playerName: string): GameApiVisibleCrate<Tile>[] {
    const visibleCratesStartedAt = runtimePerformanceMonitor.begin('visibleCrates');
    runtimePerformanceMonitor.increment('visibleCrateQueries');
    try {
      const player = this.game.getPlayerByName(playerName);
      if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
      if (!this.game.gameOpts.cratesAppear) return [];
      const shroud = this.game.mapShroudTrait.getPlayerShroud(player);
      const waterCrateName = this.game.rules.crateRules.waterCrateImg;
      const crates = [...this.game.crateGeneratorTrait.crates]
        .map((entry) => entry.obj)
        .filter((crate) => this.game.getWorld().hasObjectId(crate.id) && !shroud?.isShrouded(crate.tile, crate.tileElevation))
        .sort((left, right) => left.id - right.id)
        .map((crate) => ({
          id: crate.id,
          name: crate.name,
          tile: crate.tile,
          water: crate.name === waterCrateName,
        }));
      runtimePerformanceMonitor.increment('visibleCratesReturned', crates.length);
      return crates;
    } finally {
      runtimePerformanceMonitor.end('visibleCrates', visibleCratesStartedAt);
    }
  }

  getVisibleRadiationLevel(playerName: string, x: number, y: number): number {
    const player = this.game.getPlayerByName(playerName);
    if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
    const tile = this.game.map.tiles.getByMapCoords(x, y);
    if (!tile) return 0;
    const shroud = this.game.mapShroudTrait.getPlayerShroud(player);
    if (shroud?.isShrouded(tile, 0)) return 0;
    return Math.max(0, this.game.mapRadiationTrait.getRadLevel(tile) ?? 0);
  }

  getGameObjectData(objectId: number): GameApiGameObjectData<Tile> | undefined {
    runtimePerformanceMonitor.increment('gameObjectDataQueries');
    if (this.game.getWorld().hasObjectId(objectId)) {
      return this.projectGameObjectData(this.game.getObjectById(objectId));
    }
    return undefined;
  }

  getUnitData(objectId: number): GameApiUnitData<Tile> | undefined {
    runtimePerformanceMonitor.increment('unitDataQueries');
    runtimePerformanceMonitor.increment('gameObjectDataQueries');
    if (!this.game.getWorld().hasObjectId(objectId)) return undefined;
    const object = this.game.getObjectById(objectId);
    if (!object.isTechno()) throw new Error(`Game object with id ${objectId} is not a Techno type`);
    return this.projectUnitData(object);
  }

  getLocomotorLiftTargetId(objectId: number): number | undefined {
    if (!this.game.getWorld().hasObjectId(objectId)) return undefined;
    const object = this.game.getObjectById(objectId);
    return object.isTechno() ? object.locomotorLiftTrait?.getTarget()?.id : undefined;
  }

  getAllSuperWeaponData(): GameApiSuperWeaponData[] {
    return this.game
      .getCombatants()
      .map((player) =>
        player.superWeaponsTrait.getAll().map((superWeapon) => ({
          playerName: player.name,
          type: superWeapon.rules.type,
          status: superWeapon.status,
          timerSeconds: superWeapon.getTimerSeconds(),
        })),
      )
      .flat();
  }

  getGeneralRules(): unknown {
    return this.game.rules.general;
  }

  getRulesIni(): unknown {
    return this.game.rules.getIni();
  }

  getArtIni(): unknown {
    return this.game.art.getIni();
  }

  getAiIni(): unknown {
    return this.game.ai.getIni();
  }

  generateRandomInt(min: number, max: number): number {
    if (this.deterministic) return this.game.generateRandomInt(min, max);
    return Math.floor(this.generateRandom() * (max - min + 1)) + min;
  }

  generateRandom(): number {
    return this.deterministic ? this.game.generateRandom() : Math.random();
  }

  getTickRate(): number {
    return this.game.speed.value * GameSpeed.BASE_TICKS_PER_SECOND;
  }

  getBaseTickRate(): number {
    return GameSpeed.BASE_TICKS_PER_SECOND;
  }

  getCurrentTick(): number {
    return this.game.currentTick;
  }

  getCurrentTime(): number {
    return this.game.currentTime / 1000;
  }

  private refreshVisibleCachesIfNeeded(): void {
    if (this.visibleUnitObjectsCacheTick === this.game.currentTick) return;
    this.visibleUnitObjectsCacheTick = this.game.currentTick;
    this.worldTechnos = undefined;
    this.visibleUnitObjectsCache.clear();
    this.visibleHostileObjectsCache.clear();
    this.visibleGameObjectDataCache.clear();
    this.visibleUnitDataCache.clear();
    this.visibleGarrisonSitesCache.clear();
  }

  private visibleRelationCacheKey(playerName: string, relation: GameApiVisibleUnitRelation): string {
    return playerName + '\u0000' + relation;
  }

  private getWorldTechnos(): GameApiTechnoObject<Tile>[] {
    this.refreshVisibleCachesIfNeeded();
    if (!this.worldTechnos) {
      const worldObjects = this.game.getWorld().getAllObjects();
      runtimePerformanceMonitor.increment('visibleWorldObjectsScanned', worldObjects.length);
      this.worldTechnos = worldObjects.filter((object): object is GameApiTechnoObject<Tile> =>
        object.isTechno() && !object.isDestroyed,
      );
    }
    return this.worldTechnos;
  }

  private getVisibleHostileObjects(observer: Player): GameApiTechnoObject<Tile>[] {
    this.refreshVisibleCachesIfNeeded();
    let hostile = this.visibleHostileObjectsCache.get(observer.name);
    if (hostile) return hostile;
    const shroud = this.game.mapShroudTrait.getPlayerShroud(observer);
    hostile = this.getWorldTechnos().filter(
      (object) =>
        this.game.map.tileOccupation
          .calculateTilesForGameObject(object.tile, object)
          .some((tile) => !shroud?.isShrouded(tile, object.tileElevation)) &&
        object.owner !== observer &&
        !this.game.alliances.areAllied(object.owner, observer),
    );
    this.visibleHostileObjectsCache.set(observer.name, hostile);
    return hostile;
  }

  private getVisibleUnitObjects(playerName: string, relation: GameApiVisibleUnitRelation): GameApiTechnoObject<Tile>[] {
    const player = this.game.getPlayerByName(playerName);
    if (!player) throw new Error(`Player "${playerName}" doesn't exist`);
    if (!['self', 'allied', 'hostile', 'enemy'].includes(relation)) throw new Error('Unexpected type ' + relation);
    this.refreshVisibleCachesIfNeeded();
    const cacheKey = this.visibleRelationCacheKey(player.name, relation);
    let visibleObjects = this.visibleUnitObjectsCache.get(cacheKey);
    if (visibleObjects) {
      runtimePerformanceMonitor.increment('visibleUnitCacheHits');
      return visibleObjects;
    }
    runtimePerformanceMonitor.increment('visibleUnitCacheMisses');
    if (relation === 'self') {
      visibleObjects = player.getOwnedObjects();
      runtimePerformanceMonitor.increment('visibleSelfObjectsScanned', visibleObjects.length);
    } else if (relation === 'allied') {
      visibleObjects = this.getWorldTechnos().filter(
        (object) => object.owner === player || this.game.alliances.areAllied(object.owner, player),
      );
    } else if (relation === 'hostile') {
      visibleObjects = this.getVisibleHostileObjects(player);
    } else {
      visibleObjects = this.getVisibleHostileObjects(player).filter((object) => object.owner.isCombatant());
    }
    this.visibleUnitObjectsCache.set(cacheKey, visibleObjects);
    return visibleObjects;
  }

  private projectGameObjectData(object: GameApiObject<Tile>): GameApiGameObjectData<Tile> {
    return {
      id: object.id,
      type: object.type,
      name: object.name,
      rules: object.rules,
      tile: object.tile,
      tileElevation: object.tileElevation,
      worldPosition: object.position.worldPosition.clone(),
      foundation: object.getFoundation(),
      hitPoints: object.healthTrait?.getHitPoints(),
      maxHitPoints: object.healthTrait?.maxHitPoints,
      owner: object.isTechno() ? object.owner.name : undefined,
    };
  }

  private projectUnitData(object: GameApiTechnoObject<Tile>): GameApiUnitData<Tile> {
    const data = this.projectGameObjectData(object);
    return {
      ...data,
      owner: object.owner.name,
      sight: object.sight,
      veteranLevel: object.veteranLevel,
      guardMode: object.guardMode,
      purchaseValue: object.purchaseValue,
      primaryWeapon: object.primaryWeapon ? this.getWeaponData(object.primaryWeapon) : undefined,
      secondaryWeapon: object.secondaryWeapon ? this.getWeaponData(object.secondaryWeapon) : undefined,
      deathWeapon: object.armedTrait?.deathWeapon ? this.getWeaponData(object.armedTrait.deathWeapon) : undefined,
      attackState: object.attackTrait?.attackState,
      direction: object.direction,
      deployed: object.deployerTrait?.isDeployed(),
      canDeploy: object.rules.deployToLand ? canToggleLandDeployment(object, this.game.map) : undefined,
      onBridge: object.isInfantry() || object.isVehicle() ? object.onBridge : undefined,
      zone: object.isUnit() ? object.zone : undefined,
      buildStatus: object.isBuilding() ? object.buildStatus : undefined,
      factory: object.isBuilding() && object.factoryTrait
        ? {
            deliveringUnit: object.factoryTrait.deliveringUnit?.id,
            status: object.factoryTrait.status,
            isPrimary: object.factoryTrait.type !== undefined && object.owner.production?.getPrimaryFactory
              ? object.owner.production.getPrimaryFactory(object.factoryTrait.type)?.id === object.id
              : undefined,
          }
        : undefined,
      rallyPoint: object.isBuilding() ? object.rallyTrait?.getRallyPoint() : undefined,
      isPoweredOn: object.isBuilding() && object.poweredTrait?.isPoweredOn(),
      hasWrenchRepair: object.isBuilding() && !object.autoRepairTrait.isDisabled(),
      turretFacing: object.isBuilding() || object.isVehicle() ? object.turretTrait?.facing : undefined,
      turretNo: object.isVehicle() ? object.turretNo : undefined,
      garrisonUnitCount: object.isBuilding() ? object.garrisonTrait?.units.length : undefined,
      garrisonUnitsMax: object.isBuilding() ? object.garrisonTrait?.maxOccupants : undefined,
      garrisonCanOccupy: object.isBuilding() ? object.garrisonTrait?.canBeOccupied() : undefined,
      passengerSlotCount: object.isVehicle() ? object.transportTrait?.getOccupiedCapacity() : undefined,
      passengerSlotMax: object.isVehicle() ? object.transportTrait?.getMaxCapacity() : undefined,
      isIdle: !object.unitOrderTrait.hasTasks(),
      canMove: object.isUnit() ? !object.moveTrait.isDisabled() : undefined,
      velocity: object.isUnit() ? object.moveTrait.velocity.clone() : undefined,
      stance: object.isInfantry() ? object.stance : undefined,
      harvestedOre: object.isVehicle() ? object.harvesterTrait?.ore : undefined,
      harvestedGems: object.isVehicle() ? object.harvesterTrait?.gems : undefined,
      ammo: object.isAircraft() ? object.ammo : undefined,
      isWarpedOut: object.warpedOutTrait.isActive(),
      isLocomotorLifted: object.locomotorLiftTrait?.isLifted(),
      isBerserk: object.berserkTrait?.isActive(),
      liftedObjectId: object.locomotorLiftTrait?.getTarget()?.id,
      mindControlledBy: object.mindControllableTrait?.getController()?.id,
      tntTimer: object.tntChargeTrait?.getTicksLeft(),
      disguise: object.disguiseTrait?.isDisguised()
        ? {
            rulesName: object.disguiseTrait.getDisguise()?.rules.name,
            objectType: object.disguiseTrait.getDisguise()?.rules.type,
            owner: object.disguiseTrait.getDisguise()?.owner?.name,
          }
        : null,
      disguiseDetectedByPlayers: object.disguiseTrait?.isDisguised()
        ? this.game
            .getCombatants()
            .filter((player) => player.sharedDetectDisguiseTrait?.has(object))
            .map((player) => player.name)
            .sort()
        : [],
    };
  }

  private getWeaponData(weapon: GameApiWeaponSource): GameApiWeapon {
    return {
      type: weapon.type,
      rules: weapon.rules,
      projectileRules: weapon.projectileRules,
      warheadRules: weapon.warhead.rules,
      minRange: weapon.minRange,
      maxRange: weapon.range,
      speed: weapon.speed,
      cooldownTicks: weapon.getCooldownTicks(),
    };
  }
}

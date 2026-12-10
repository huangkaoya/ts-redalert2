import type { ObjectType } from '../engine/type/ObjectType';
import type { AllianceStatus } from './Alliances';
import type { PlayerCountry } from './Player';
import type { OverlayBridgeType } from './map/BridgeOverlayTypes';
import type { ZoneType } from './gameobject/unit/ZoneType';
import type { TargetObject } from './Target';
import type { LandType } from './type/LandType';

type RuntimePlayer = InstanceType<typeof import('./Player').Player>;

/**
 * The Game surface that is populated by GameFactory while constructing a
 * match. Callers of the factory only install traits and register players
 * before Game.init runs, so this deliberately models that lifecycle phase.
 * GameFactory receives the trait instances through legacy module boundaries,
 * where their concrete type is not available yet; it only forwards them.
 */
export interface GameConstructionTraitCollection {
  add(trait: unknown): void;
}

export interface GameStatusMap {
  NotStarted: 0;
  Started: 1;
  Ended: 2;
  0: 'NotStarted';
  1: 'Started';
  2: 'Ended';
}

export type GameStatus = GameStatusMap['NotStarted' | 'Started' | 'Ended'];

export interface GameTile {
  rx: number;
  ry: number;
  dx: number;
  dy: number;
  z: number;
  landType: LandType;
  onBridgeLandType?: LandType;
  rampType: number;
}

export interface GameObjectPosition {
  tile: GameTile;
  tileElevation: number;
  subCell: number;
  worldPosition: ThreeVector3Like;
}

export interface GameObjectRules {
  distributedFire?: boolean;
  hospital: boolean;
  locomotor?: import('./type/LocomotorType').LocomotorType;
  insignificant: boolean;
  invisibleInGame: boolean;
  legalTarget: boolean;
  leaveRubble: boolean;
  needsEngineer: boolean;
  returnable: boolean;
  points: number;
  tiberium: boolean;
  wall?: boolean;
}

export interface GameObjectArt {
  art?: { getString(key: string): string };
  canHideThings: boolean;
  toOverlay?: string;
  foundation: { width: number; height: number };
  foundationCenter: { x: number; y: number };
}

export interface GameObjectLimboData {
  controlGroup?: number;
  inTransport?: boolean;
  boardedTransport?: object;
  /** YR: infantry is limbo'd inside a garrisonable building. */
  inGarrison?: boolean;
  selected: boolean;
}

export interface GameHealthTrait {
  health: number;
}

export interface GameVeteranTrait {
  setRelativeXP(value: number): void;
  setScenarioRelativeXP(value: number): void;
  setVeteranLevel(level: number): void;
  flushGarrisonPromotion?(game: unknown): void;
}

export interface GamePoweredTrait {
  setTurnedOn(value: boolean): void;
}

export interface GameBuildingTrait {
  bridgeSpec: GameBridgeSpec;
}

/** Weapon reference retained on spawned projectiles / kill attribution. */
export interface GameFromWeapon {
  warhead: { rules: { ivanBomb?: boolean; mindControl?: boolean } };
}

export interface GameTag {
  id: string | number;
}

/** Presence / evacuate surface used by occupy & deploy paths. */
export interface GameGarrisonTrait {
  canBeOccupied?(): boolean;
  canYuriOccupyFire?(): boolean;
  evacuate?(game: unknown, silent?: boolean): void;
  getKillCreditOccupant?(): GameTechnoObject | undefined;
  isOccupied?(): boolean;
  maxOccupants?: number;
  units: unknown[];
}

/** Wall presence bag (destroy/sell branches test truthiness). */
export interface GameWallTrait {
  linkedDamageHandled?: boolean;
  wallType?: number;
}

export interface GameObject {
  infDeathType?: import('./gameobject/infantry/InfDeathType').InfDeathType;
  mutationOwner?: GamePlayer;
  art: GameObjectArt;
  cachedTraits: { tick: unknown[] };
  deathType: number;
  direction: number;
  fromObject?: GameTechnoObject;
  fromPlayer?: GamePlayer;
  /** Loose until createProjectile params are typed end-to-end. */
  fromWeapon?: GameFromWeapon | object;
  healthTrait: GameHealthTrait;
  id: number;
  isCrashing: boolean;
  isDestroyed: boolean;
  isSpawned: boolean;
  locomotorLiftTrait?: { isLifted(): boolean };
  name: string;
  onBridge?: boolean;
  overlayId: number;
  position: GameObjectPosition;
  rules: GameObjectRules;
  stance?: import('./gameobject/infantry/StanceType').StanceType;
  tag?: GameTag;
  tile: GameTile;
  tileElevation: number;
  traits: Pick<GameTraits, 'filter'>;
  /** Loose until createProjectile/createTarget params are typed end-to-end. */
  target?: TargetObject | object;
  type: ObjectType;
  value: number;
  wallOwner?: GamePlayer;
  zone?: ZoneType;
  addTrait(trait: unknown): void;
  debugGetState(): unknown;
  dispose(): void;
  getHash(): number;
  isAircraft(): boolean;
  isBridge(): boolean;
  isBuilding(): this is GameBuildingObject;
  isDebris(): boolean;
  isHighBridge(): boolean;
  isInfantry(): boolean;
  isOverlay(): boolean;
  isProjectile(): this is GameProjectileObject;
  isSmudge(): boolean;
  isUnit(): boolean;
  isTechno(): this is GameTechnoObject;
  isTerrain(): boolean;
  isTiberium(): boolean;
  isVehicle(): boolean;
  isXBridge(): boolean;
  onDestroy(game: unknown, attacker: GameAttacker | undefined, silent: boolean): void;
  onOwnerChange(owner: GamePlayer, game: unknown): void;
  onSpawn(game: unknown): void;
  onUnspawn(game: unknown): void;
  update(game: unknown): void;
}

export interface GameTechnoObject extends GameObject {
  healthTrait: GameHealthTrait & { setMapUnitHealth(authoredHealth: number): void };
  limboData?: GameObjectLimboData;
  mindControllableTrait?: { getOriginalOwner(): GamePlayer | undefined };
  owner: GamePlayer;
  poweredTrait?: GamePoweredTrait;
  purchaseValue: number;
  rules: GameRulesObject;
  veteranTrait?: GameVeteranTrait;
}

export interface GameBuildingObject extends GameTechnoObject {
  readonly buildStatus: number;
  stockSecretProduction?: import('./player/production/StockSecretLab').StockSecretProduction;
  bridgeTrait?: GameBuildingTrait;
  c4ChargeTrait?: { hasCharge(): boolean };
  centerTile: GameTile;
  garrisonTrait?: GameGarrisonTrait;
  rules: GameBuildingRules;
  turretTrait?: { facing: number; desiredFacing: number };
  unitOrderTrait: {
    addTasks(tasks: unknown): void;
    cancelAllTasks(): void;
    [notification: symbol]: (...args: unknown[]) => void;
  };
  wallTrait?: GameWallTrait;
  setInitialBuildStatus(status: number): void;
}

export interface GameProjectileObject extends GameObject {
  fromObject: GameTechnoObject | undefined;
  fromPlayer: GamePlayer;
  fromWeapon: GameFromWeapon | object;
  isShrapnel: boolean;
  target: TargetObject | object;
}

export interface GameAttacker {
  obj?: GameTechnoObject;
  player: GamePlayer;
  weapon: unknown;
}

export interface GameCountry extends PlayerCountry {
  name: string;
}

export interface GamePlayer
  extends Omit<
    RuntimePlayer,
    'buildings' | 'country' | 'getOwnedObjects' | 'getOwnedObjectsByType' | 'removeOwnedObject'
  > {
  buildings: Set<GameBuildingObject>;
  country: GameCountry;
  scenarioHouseName: string | undefined;
  scenarioHouseId: number | undefined;
  scenarioAliases: string[];
  scenarioCredits: number | undefined;
  radarTrait: {
    isDisabled(): boolean;
    setDisabled(value: boolean): void;
  };
  startLocation: number;
  getOwnedObjects(includeLimbo?: boolean): GameTechnoObject[];
  getOwnedObjectsByType(type: ObjectType, includeLimbo?: boolean): GameTechnoObject[];
  removeOwnedObject(object: GameTechnoObject): void;
}

export interface GamePlayerList {
  addPlayer(player: GamePlayer): void;
  getAll(): GamePlayer[];
  getCivilian(): GamePlayer | undefined;
  getCombatants(): GamePlayer[];
  getNonNeutral(): GamePlayer[];
  getPlayerAt(index: number): GamePlayer | undefined;
  getPlayerByName(name: string): GamePlayer;
  getPlayerNumber(player: GamePlayer): number;
}

export interface GameAlliances {
  areAllied(first: GamePlayer, second: GamePlayer): boolean;
  getAllies(player: GamePlayer): GamePlayer[];
  getHash(): number;
  getHostilePlayers(): Array<{ first: GamePlayer; second: GamePlayer }>;
  setAlliance(first: GamePlayer, second: GamePlayer, status: number): unknown;
  debugGetState(): Array<{ first: GamePlayer; second: GamePlayer; status: AllianceStatus }>;
}

export interface GameUnitSelection {
  addToSelection(object: GameTechnoObject): void;
  addUnitsToGroup(group: number, objects: Iterable<GameTechnoObject>, replace: boolean): void;
  cleanupUnit(object: GameTechnoObject): void;
  resetUnitState(object: GameTechnoObject): void;
  deselectAll(): void;
  getSelectedUnits(): GameTechnoObject[];
  removeFromSelection(objects: Iterable<GameTechnoObject>): void;
  removeUnitsFromGroup(objects: Iterable<GameTechnoObject>): void;
}

export interface GameConstructionWorker {
  dispose(): void;
}

interface GameMapTechnoData {
  aiRecruitable?: boolean;
  direction: number;
  group?: number;
  health: number;
  name: string;
  mission?: string;
  onBridge: boolean;
  owner: string;
  rx: number;
  ry: number;
  tag?: string | number;
  recruitable?: boolean;
  veterancy?: number;
  isAircraft(): this is GameMapAircraftData;
  isInfantry(): this is GameMapInfantryData;
  isVehicle(): this is GameMapVehicleData;
}

export interface GameMapBuildingData extends GameMapTechnoData {
  poweredOn: boolean;
  type: ObjectType.Building;
}

export interface GameMapInfantryData extends GameMapTechnoData {
  subCell: number;
  type: ObjectType.Infantry;
}

export interface GameMapVehicleData extends GameMapTechnoData {
  type: ObjectType.Vehicle;
}

export interface GameMapAircraftData extends GameMapTechnoData {
  type: ObjectType.Aircraft;
}

export type GameMapObjectData =
  | GameMapAircraftData
  | GameMapBuildingData
  | GameMapInfantryData
  | GameMapVehicleData;

export interface GameOverlayData {
  id: number;
  rx: number;
  ry: number;
  value: number;
}

export interface GameMapInitialObjects {
  overlays: GameOverlayData[];
  smudges: Array<{ name: string; rx: number; ry: number }>;
  technos: GameMapObjectData[];
  terrains: Array<{ name: string; rx: number; ry: number }>;
}

export interface GameBridgeSpec {
  isHigh: boolean;
  isXBridge: boolean;
  start: GameTile;
  type: OverlayBridgeType;
}

export interface GameMap {
  mapFile: { fullSize: { width: number; height: number } };
  bridges: {
    findAllBridgeTiles(spec: GameBridgeSpec): GameTile[];
    findBridgePieces(spec: GameBridgeSpec): Array<{ obj: GameBuildingObject & { bridgeTrait: GameBuildingTrait } }>;
    findBridgeSpecsForHeadTiles(tiles: GameTile[]): GameBridgeSpec[];
    findMapHighBridgeHeadTiles(): Iterable<GameTile>;
    getBridgeSize(spec: GameBridgeSpec): { width: number; height: number };
    getPieceAtTile(tile: GameTile): { headType: number } | undefined;
    loadAuthoredOverlays(load: () => void): void;
  };
  mapBounds: {
    isWithinBounds(tile: GameTile): boolean;
  };
  startingLocations: Array<{ x: number; y: number }>;
  technosByTile: {
    updateObject(object: GameTechnoObject): void;
    add(object: GameTechnoObject): void;
    remove(object: GameTechnoObject): void;
  };
  terrain: {
    computeAllPassabilityGraphs(): void;
    getPassableSpeed(tile: GameTile, speedType: number, onBridge: boolean, forBuild: boolean): number;
    invalidateTiles(tiles: GameTile[]): void;
  };
  tileOcclusion: {
    addOccluder(object: GameObject): void;
    removeOccluder(object: GameObject): void;
  };
  tileOccupation: {
    calculateTilesForGameObject(tile: GameTile, object: GameObject): GameTile[];
    isTileOccupiedBy(tile: GameTile, object: GameObject): boolean;
    getBridgeOnTile(tile: GameTile): GameObject | undefined;
    onChange: {
      subscribe(listener: (event: { object: GameBuildingObject }) => void): void;
      unsubscribe(listener: (event: { object: GameBuildingObject }) => void): void;
    };
    occupyTileRange(tile: GameTile, object: GameObject): void;
    unoccupyTileRange(tile: GameTile, object: GameObject): void;
  };
  tiles: {
    getMapSize(): { width: number; height: number };
    getByMapCoords(rx: number, ry: number): GameTile | undefined;
    getPlaceholderTile(rx: number, ry: number): GameTile;
  };
  dispose(): void;
  getGroundObjectsOnTile(tile: GameTile): GameObject[];
  getInitialMapObjects(): GameMapInitialObjects;
  getObjectsOnTile(tile: GameTile): GameObject[];
  getTags(): Array<{ id: string | number }>;
  isWithinBounds(tile: GameTile): boolean;
}

export interface GameRulesObject extends GameObjectRules {
  allowedToStartInMultiplayer: boolean;
  buildLimit: number;
  cost: number;
  deployingAnim?: string;
  hospital: boolean;
  invisibleInGame: boolean;
  isAvailableTo(country: GameCountry): boolean;
  leaveRubble: boolean;
  name: string;
  naval: boolean;
  points: number;
  spawnsTiberium: boolean;
  techLevel: number;
  tiberium: boolean;
  tickTank?: boolean;
  trainable?: boolean;
  type: ObjectType;
  hasOwner(country: GameCountry): boolean;
}

export interface GameBuildingRules extends GameRulesObject {
  constructionYard?: boolean;
  factoryPlant?: boolean;
  undeploysInto?: string;
  ini?: import('../data/IniSection').IniSection;
  adjacent: number;
  baseNormal: boolean;
  eligibileForAllyBuilding: boolean;
  guardRange: number;
  soylent: number;
  unsellable: boolean;
  wall: boolean;
  waterBound: boolean;
}

export interface GameRules {
  ini?: import('../data/IniFile').IniFile;
  audioVisual?: { infantryVirus?: string; infantryMutate?: string };
  general: {
    animToInfantry?: string[];
    dominatorFirstAnim?: string;
    dominatorSecondAnim?: string;
    baseUnit: string[];
    harvesterUnit: string[];
    /** Seconds for building pack/unpack buildup wait ({@link PackBuildingTask}). */
    buildupTime: number;
    cloakDelay: number;
    veteran: { initialVeteran: boolean };
  };
  infantryRules: Map<string, GameRulesObject>;
  mpDialogSettings: {
    alliesAllowed: boolean;
    allyChangeAllowed: boolean;
    mustAlly: boolean;
    techLevel: number;
  };
  vehicleRules: Map<string, GameRulesObject>;
  getObject(name: string, type: ObjectType): GameRulesObject;
  getBuilding(name: string): GameBuildingRules;
  getLandRules(landType: LandType): {
    buildable: boolean;
    getSpeedModifier(speedType: number): number;
  };
  getOverlayName(id: number): string;
  getProjectile(name: string): GameProjectileRules;
  getSuperWeapon(name: string): GameSuperWeaponRules;
  getWarhead(name: string): GameWarheadRules;
  getWeapon(name: string): GameWeaponRules;
  hasObject(name: string, type: ObjectType): boolean;
}

export interface GameArt {
  getAnimation?(name: string): Pick<InstanceType<typeof import('./art/ObjectArt').ObjectArt>, 'art' | 'imageName'>;
  hasObject(name: string, type: ObjectType): boolean | undefined;
  getObject(name: string, type: ObjectType): GameObjectArt;
}

export type GameProjectileRules = import('./Weapon').WeaponProjectileRules;
export type GameSuperWeaponRules = InstanceType<typeof import('./rules/SuperWeaponRules').SuperWeaponRules>;
export type GameWarheadRules = InstanceType<typeof import('./rules/WarheadRules').WarheadRules>;
export type GameWeaponRules = InstanceType<typeof import('./rules/WeaponRules').WeaponRules>;

export interface GameObjectFactory {
  create(type: ObjectType, name: string, rules: GameRules, art: GameArt): GameObject;
}

export interface GameWorld {
  getAllObjects(): GameObject[];
  getObjectById(id: number): GameObject;
  removeObject(object: GameObject): void;
  spawnObject(object: GameObject): void;
}

export interface GamePrng {
  generateRandom(): number;
  generateRandomInt(min: number, max: number): number;
  getLastRandom(): number | undefined;
}

export interface GameCountdownTimer {
  update(game: unknown): void;
}

export interface GameEventDispatcher {
  asEvent(): unknown;
  dispatch(sender: unknown, payload?: object): void;
}

export interface GameEvents {
  dispatch(event: { type: PropertyKey }): void;
  subscribe(listener: (event: { target?: GameObject; type: PropertyKey }) => void): () => void;
  subscribe(type: PropertyKey, listener: (event: { target?: GameObject; type: PropertyKey }) => void): () => void;
}

export interface GameRuntimeTrait {
  [notification: symbol]: (...args: unknown[]) => void;
  debugGetState?(): unknown;
  getHash?(): number;
  dispose?(): void;
}

/** Unique trait collection — same as {@link import('./Traits').Traits}. */
export type GameTraits = import('./Traits').Traits;

export interface GameMapShroudTrait {
  getCommandShroud(player: GamePlayer): { isShrouded(tile: GameTile, elevation?: number): boolean } | undefined;
  getPlayerShroud(player: GamePlayer): {
    isShrouded(tile: GameTile, elevation?: number): boolean;
    revealAll(): void;
  } | undefined;
  init(game: unknown): void;
}

export interface GameCrateGeneratorTrait {
  init(game: unknown): void;
}

export interface GameSellTrait {
  computePurchaseValue(rules: GameRulesObject, player: GamePlayer): number;
  sellBack(building: GameBuildingObject): void;
}

export interface GameStalemateDetectTrait {
  getCountdownTicks(): number;
  isStale(): boolean;
}

export interface GameBotManager {
  dispose(): void;
  init(game: unknown): void;
  onGameStart(): void;
  update(game: unknown): void;
}

export interface GameTriggerManager {
  dispose(): void;
  init(game: unknown): void;
  update(game: unknown): void;
  toggleLocalVariable(id: string | number, value: boolean): void;
}

/** Ambient lighting trait installed during GameFactory construction. */
export interface GameMapLightingTrait {
  getAmbient(): { ambient: number };
  setLighting(lighting: import('../data/map/MapLighting').MapLighting): void;
  setAmbientChangeRate(rate: number): void;
  setAmbientChangeStep(step: number): void;
  setTargetAmbientIntensity(intensity: number): void;
}

/** Radiation field trait installed during GameFactory construction. */
export interface GameMapRadiationTrait {
  createRadSite?(tile: GameTile, radLevel: number, radius: number): void;
  getRadLevel?(tile: GameTile): number | undefined;
  getRadSiteLevel?(tile: GameTile): number | undefined;
}

export interface GameConstructionRuntime<PlayerInfo, Player = unknown> {
  crateGeneratorTrait: GameCrateGeneratorTrait;
  mapLightingTrait: GameMapLightingTrait;
  mapRadiationTrait: GameMapRadiationTrait;
  mapShroudTrait: GameMapShroudTrait;
  sellTrait: GameSellTrait;
  stalemateDetectTrait?: GameStalemateDetectTrait;
  traits: GameConstructionTraitCollection;
  addPlayer(player: Player): void;
  getAiPlayerName(player: PlayerInfo): string;
}

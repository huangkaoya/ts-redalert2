import { ObjectType } from '../../engine/type/ObjectType';
import { isNotNullOrUndefined } from '../../util/typeGuard';
import {
  MapShroud,
  ShroudFlag,
  type MapShroudObject as ShroudMapObject,
  type ShroudTile,
  type ShroudTileCollection,
} from '../map/MapShroud';
import { RadarEventType } from '../rules/general/RadarRules';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { NotifyAllianceChange } from './interface/NotifyAllianceChange';
import { NotifyElevationChange } from './interface/NotifyElevationChange';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyPower } from './interface/NotifyPower';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { RadarTrait } from './RadarTrait';

export interface MapShroudTile extends ShroudTile {}

export interface MapShroudObject<Tile extends MapShroudTile, Player> extends ShroudMapObject<Tile> {
  centerTile: Tile;
  owner: Player;
  isSpawned: boolean;
  isDestroyed?: boolean;
  zone?: ZoneType;
  /** Trigger-delivered campaign unit whose movement is visible to allied players. */
  scenarioRevealsToAllies?: boolean;
  rules: {
    revealToAll: boolean;
    spySat: boolean;
  };
  gapGeneratorTrait?: {
    radiusTiles: number;
    update(gameObject: MapShroudObject<Tile, Player>, game: unknown): void;
  };
  isTechno(): boolean;
}

export interface MapShroudPlayer<Tile extends MapShroudTile> {
  country?: { rules?: { multiplayPassive?: boolean } };
  defeated: boolean;
  isObserver: boolean;
  getOwnedObjects(): Iterable<MapShroudObject<Tile, MapShroudPlayer<Tile>>>;
  getOwnedObjectsByType(type: ObjectType.Building): MapShroudObject<Tile, MapShroudPlayer<Tile>>[];
}

export type MapShroudState<Tile extends MapShroudTile> = MapShroud<Tile>;
const unrestrictedCommandShroud = { isShrouded: () => false };

export interface MapShroudMap<Tile extends MapShroudTile> {
  tiles: ShroudTileCollection<Tile>;
  isWithinBounds?(tile: ShroudTile): boolean;
  tileOccupation: {
    onChange: {
      /** Listener change typed loosely so GameMap occupation events assign. */
      subscribe(listener: (change: MapShroudTileOccupationChange<Tile> | unknown) => void): void;
      unsubscribe(listener: (change: MapShroudTileOccupationChange<Tile> | unknown) => void): void;
    };
  };
}

export interface MapShroudTileOccupationChange<Tile extends MapShroudTile> {
  object: MapShroudObject<Tile, MapShroudPlayer<Tile>>;
  type: string;
}

export interface MapShroudAlliance<Player> {
  getAllies(player: Player): Player[];
  areAllied(first: Player, second: Player): boolean;
  haveSharedIntel?(first: Player, second: Player): boolean;
  haveSharedVision?(first: Player, second: Player): boolean;
}

export interface MapShroudGame<Tile extends MapShroudTile, Player extends MapShroudPlayer<Tile>> {
  alliances: MapShroudAlliance<Player>;
  localPlayer?: Player;
  getCombatants(): Iterable<Player>;
  map: {
    tileOccupation: MapShroudMap<Tile>['tileOccupation'];
  };
  rules?: { audioVisual?: { allyReveal?: boolean } };
  traits: {
    get(selector: object): {
      addEventForPlayer(type: RadarEventType, player: Player, tile: Tile, game: MapShroudGame<Tile, Player>): void;
    };
  };
}

export interface AllianceChange<Player> {
  players: {
    first: Player;
    second?: Player;
  };
}

export class MapShroudTrait<Tile extends MapShroudTile = MapShroudTile, Player extends MapShroudPlayer<Tile> = MapShroudPlayer<Tile>> {
  private allyReveal = false;
  private readonly gapGenerators = new Set<MapShroudObject<Tile, Player>>();
  private readonly revealedToAll = new Set<MapShroudObject<Tile, Player>>();
  private readonly shroudByPlayer = new Map<Player, MapShroudState<Tile>>();
  private readonly housesAwaitingDiscovery = new Set<Player>();
  private readonly discoveredHouses = new Set<Player>();
  private localObserver?: Player;
  private readonly handleTileOccupationUpdate = ({ object, type }: MapShroudTileOccupationChange<Tile>): void => {
    if (type !== 'removed' && object.isTechno()) {
      const gameObject = object as MapShroudObject<Tile, Player>;
      for (const player of this.viewersOf(gameObject)) this.shroudByPlayer.get(player)?.revealFrom(gameObject);
    }
  };

  constructor(
    private readonly map: MapShroudMap<Tile>,
    private readonly alliances: MapShroudAlliance<Player> | {
      getAllies(player: object): object[];
      areAllied(first: object, second: object): boolean;
      haveSharedIntel?(first: object, second: object): boolean;
      haveSharedVision?(first: object, second: object): boolean;
    },
    private readonly hasCommandVision?: (player: Player) => boolean,
  ) {}

  private alliesOf(player: Player): Player[] {
    return (this.alliances.getAllies(player) as Player[]).filter(
      (ally) => this.alliances.haveSharedVision?.(player, ally) ??
        this.alliances.haveSharedIntel?.(player, ally) !== false,
    );
  }

  /**
   * Diplomacy (MakeAlly / Allies= / lobby teams) is a targeting graph and
   * includes Neutral, Special, observers, and defeated Houses.
   * Shroud is a live-combatant surface only: `init` uses getCombatants(),
   * and the tick path drops defeated non-observers.
   * Vision merge is the intersection of those two graphs. A diplomacy party
   * that is not a fog owner is not an error and must not receive a dummy shroud.
   */
  private syncSharedVisionShrouds(player: Player): void {
    const shroud = this.getPlayerShroud(player);
    if (!shroud) return;
    const allyShrouds = this
      .alliesOf(player)
      .map((ally) => this.getPlayerShroud(ally))
      .filter(isNotNullOrUndefined);
    for (const allyShroud of allyShrouds) shroud.merge(allyShroud);
    shroud.invalidateFull();
    for (const allyShroud of allyShrouds) {
      allyShroud.copy(shroud);
      allyShroud.invalidateFull();
    }
  }

  /**
   * AllyReveal exposes an active ally's base without granting that House the
   * much broader shared-intelligence/control relationship. Campaign maps use
   * MultiplayPassive Houses as hidden staging buckets, so those must not lift
   * shroud merely because their one-way targeting alliance names the player.
   */
  private revealsAlliedBase(viewer: Player, owner: Player): boolean {
    return this.allyReveal &&
      viewer !== owner &&
      !viewer.defeated &&
      !owner.defeated &&
      viewer.country?.rules?.multiplayPassive !== true &&
      owner.country?.rules?.multiplayPassive !== true &&
      this.alliances.haveSharedIntel?.(viewer, owner) !== true &&
      this.alliances.areAllied(viewer, owner);
  }

  private viewersOf(gameObject: MapShroudObject<Tile, Player>): Player[] {
    const viewers = new Set<Player>([gameObject.owner, ...this.alliesOf(gameObject.owner)]);
    if (gameObject.isBuilding()) {
      for (const ally of this.alliances.getAllies(gameObject.owner) as Player[])
        if (this.revealsAlliedBase(ally, gameObject.owner)) viewers.add(ally);
    }
    return [...viewers];
  }

  getPlayerShroud(player: Player): MapShroudState<Tile> | undefined {
    return this.shroudByPlayer.get(player);
  }

  getCommandShroud(player: Player): Pick<MapShroudState<Tile>, 'isShrouded'> | undefined {
    return this.hasCommandVision?.(player) ? unrestrictedCommandShroud : this.getPlayerShroud(player);
  }

  watchHouseDiscovery(house: Player): void {
    if (this.discoveredHouses.has(house)) return;
    this.housesAwaitingDiscovery.add(house);
    this.updateHouseDiscovery();
  }

  wasHouseDiscovered(house: Player): boolean {
    return this.discoveredHouses.has(house);
  }

  private updateHouseDiscovery(): void {
    if (!this.housesAwaitingDiscovery.size || !this.localObserver) return;
    const shroud = this.getPlayerShroud(this.localObserver);
    if (!shroud) return;
    for (const house of this.housesAwaitingDiscovery) {
      for (const object of house.getOwnedObjects()) {
        if (!object.isSpawned || object.isDestroyed || !object.tile) continue;
        if (!shroud.canDiscoverAt(object.tile, object.zone === ZoneType.Air ? 0 : object.tileElevation)) continue;
        this.discoveredHouses.add(house);
        this.housesAwaitingDiscovery.delete(house);
        break;
      }
    }
  }

  init(game: MapShroudGame<Tile, Player>): void {
    this.allyReveal = game.rules?.audioVisual?.allyReveal === true;
    this.localObserver = game.localPlayer;
    game.map.tileOccupation.onChange.subscribe(this.handleTileOccupationUpdate);
    const baseShroud = new MapShroud<Tile>(tile => this.map.isWithinBounds?.(tile) !== false).fromTiles(this.map.tiles);
    for (const player of game.getCombatants()) {
      const shroud = baseShroud.clone();
      this.shroudByPlayer.set(player, shroud);
      this.revealObjects(shroud, player, game);
      shroud.update();
    }
  }

  [NotifyElevationChange.onElevationChange](gameObject: MapShroudObject<Tile, Player>, _game: MapShroudGame<Tile, Player>, previousElevation: number): void {
    if (Math.floor(gameObject.tileElevation) !== Math.floor(previousElevation))
      for (const player of this.viewersOf(gameObject)) this.shroudByPlayer.get(player)?.revealFrom(gameObject);
  }

  [NotifyTick.onTick](_game: MapShroudGame<Tile, Player>): void {
    for (const [player, shroud] of this.shroudByPlayer)
      if (player.defeated && !player.isObserver) this.shroudByPlayer.delete(player);
      else shroud.update();
    this.updateHouseDiscovery();
  }

  [NotifyOwnerChange.onChange](gameObject: MapShroudObject<Tile, Player>, previousOwner: Player, game: MapShroudGame<Tile, Player>): void {
    if (gameObject.isBuilding() && gameObject.rules.spySat) {
      this.revealMap(gameObject.owner, game);
      if (!previousOwner.getOwnedObjectsByType(ObjectType.Building).find((building) => building.rules.spySat)) this.resetShroud(previousOwner, game);
    }
    if (gameObject.isSpawned)
      for (const player of this.viewersOf(gameObject)) this.shroudByPlayer.get(player)?.revealFrom(gameObject);
  }

  [NotifyAllianceChange.onChange](alliance: AllianceChange<Player>, added: boolean, game: MapShroudGame<Tile, Player>): void {
    if (!added) return;
    const first = alliance.players.first;
    this.syncSharedVisionShrouds(first);
    // A scripted MakeAlly can occur after both bases already exist. Reveal the
    // building footprints at the moment the alliance forms, matching the same
    // AllyReveal rule used during scenario initialization and later spawns.
    // AllyReveal still runs per-party: the fog owner may be `first` or `second`.
    const shroud = this.getPlayerShroud(first);
    const newlyAllied = alliance.players.second;
    for (const ally of newlyAllied ? [newlyAllied] : this.alliances.getAllies(first) as Player[]) {
      if (shroud && this.revealsAlliedBase(first, ally))
        for (const building of ally.getOwnedObjectsByType(ObjectType.Building)) shroud.revealFrom(building);
      const allyShroud = this.getPlayerShroud(ally);
      if (allyShroud && this.revealsAlliedBase(ally, first))
        for (const building of first.getOwnedObjectsByType(ObjectType.Building)) allyShroud.revealFrom(building);
    }
  }

  [NotifySpawn.onSpawn](gameObject: MapShroudObject<Tile, Player>, game: MapShroudGame<Tile, Player>): void {
    if (!gameObject.isBuilding()) return;
    // Scenario objects can be registered after the shroud states are created.
    // Reveal every newly spawned base structure to the same viewers used by
    // initialization/occupation updates, including active AllyReveal partners.
    for (const player of this.viewersOf(gameObject)) this.shroudByPlayer.get(player)?.revealFrom(gameObject);
    if (gameObject.rules.spySat) this.revealMap(gameObject.owner, game);
    if (gameObject.rules.revealToAll) {
      this.revealedToAll.add(gameObject);
      for (const player of game.getCombatants())
        if (player !== gameObject.owner && !game.alliances.areAllied(gameObject.owner, player)) {
          const shroud = this.shroudByPlayer.get(player);
          if (shroud) this.revealPublicObject(shroud, player, gameObject);
          game.traits.get(RadarTrait).addEventForPlayer(RadarEventType.EnemyObjectSensed, player, gameObject.centerTile, game);
        }
    }
    if (gameObject.gapGeneratorTrait) this.gapGenerators.add(gameObject);
  }

  [NotifyUnspawn.onUnspawn](gameObject: MapShroudObject<Tile, Player>, game: MapShroudGame<Tile, Player>): void {
    if (!gameObject.isBuilding()) return;
    if (gameObject.rules.spySat && !gameObject.owner.getOwnedObjectsByType(ObjectType.Building).find((building) => building.rules.spySat))
      this.resetShroud(gameObject.owner, game);
    if (gameObject.rules.revealToAll) this.revealedToAll.delete(gameObject);
    if (gameObject.gapGeneratorTrait) this.gapGenerators.delete(gameObject);
  }

  [NotifyPower.onPowerLow](player: Player, game: MapShroudGame<Tile, Player>): void {
    this.updateGaps(game, player);
  }

  [NotifyPower.onPowerRestore](player: Player, game: MapShroudGame<Tile, Player>): void {
    this.updateGaps(game, player);
  }

  [NotifyPower.onPowerChange](_player: Player, _game: MapShroudGame<Tile, Player>): void {}

  revealMap(player: Player, game: MapShroudGame<Tile, Player>): void {
    this.shroudByPlayer.get(player)?.revealAll();
    this.markOwnGapTiles(game, player);
    this.updateGaps(game);
  }

  resetShroud(player: Player, game: MapShroudGame<Tile, Player>): void {
    const shroud = this.shroudByPlayer.get(player);
    if (shroud) {
      shroud.reset();
      this.markOwnGapTiles(game, player);
      this.revealObjects(shroud, player, game);
    }
  }

  revealObjects(shroud: MapShroudState<Tile>, player: Player, game: MapShroudGame<Tile, Player>): void {
    const visibleObjects = new Set<MapShroudObject<Tile, Player>>([
      ...(player.getOwnedObjects() as Iterable<MapShroudObject<Tile, Player>>),
      ...this
        .alliesOf(player)
        .map((ally) => [...(ally.getOwnedObjects() as Iterable<MapShroudObject<Tile, Player>>)])
        .flat(),
    ]);
    if (this.allyReveal) {
      for (const ally of this.alliances.getAllies(player) as Player[]) {
        if (!this.revealsAlliedBase(player, ally)) continue;
        for (const building of ally.getOwnedObjectsByType(ObjectType.Building) as MapShroudObject<Tile, Player>[])
          visibleObjects.add(building);
      }
    }
    for (const gameObject of visibleObjects) shroud.revealFrom(gameObject);
    for (const gameObject of this.revealedToAll) this.revealPublicObject(shroud, player, gameObject);
  }

  private revealPublicObject(shroud: MapShroudState<Tile>, player: Player, object: MapShroudObject<Tile, Player>): void {
    shroud.revealObject(object);
    // RevealToAll also invokes normal sight for the local observer. Native
    // Techno sight skips sources outside the current playable area (0x006D5C30).
    if (player === this.localObserver && this.map.isWithinBounds?.(object.tile)) shroud.revealFrom(object);
  }

  updateGaps(game: MapShroudGame<Tile, Player>, player?: Player): void {
    for (const gameObject of this.gapGenerators)
      if (!player || gameObject.owner === player) gameObject.gapGeneratorTrait!.update(gameObject, game);
  }

  markOwnGapTiles(game: MapShroudGame<Tile, Player>, player: Player): void {
    for (const gameObject of this.gapGenerators)
      if (gameObject.owner === player || game.alliances.areAllied(gameObject.owner, player))
        this.getPlayerShroud(player)?.toggleFlagsAround(gameObject.tile, gameObject.gapGeneratorTrait!.radiusTiles, ShroudFlag.Darken, true);
  }

  dispose(): void {
    this.map.tileOccupation.onChange.unsubscribe(this.handleTileOccupationUpdate);
  }
}

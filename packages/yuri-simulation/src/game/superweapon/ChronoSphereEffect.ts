import { DeathType } from '../gameobject/common/DeathType';
import { StanceType } from '../gameobject/infantry/StanceType';
import { ZoneType } from '../gameobject/unit/ZoneType';
import { RadialTileFinder } from '../map/tileFinder/RadialTileFinder';
import { MovementZone } from '../type/MovementZone';
import { SpeedType } from '../type/SpeedType';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import type { DockManager, DockTile as SharedDockTile, DockableUnit as SharedDockableUnit } from '../gameobject/trait/DockTypes';

interface ChronoTile extends SharedDockTile {}

interface ChronoOwner {}

type ChronoDockTrait = Pick<
  DockManager<ChronoGameObject, ChronoTile>,
  'getAllDockTiles' | 'getDockNumberByTile' | 'hasReservedDockAt' | 'undockUnitAt' | 'dockUnitAt'
>;

interface ChronoGameObject extends SharedDockableUnit {
  tile: ChronoTile;
  onBridge: boolean;
  tileElevation: number;
  stance: StanceType;
  isDisposed: boolean;
  isSpawned: boolean;
  owner: ChronoOwner;
  deathType: DeathType;
  rules: {
    organic: boolean;
    teleporter: boolean;
    name: string;
    speedType: SpeedType;
    movementZone: MovementZone;
  };
  invulnerableTrait: { isActive(): boolean };
  warpedOutTrait: {
    isActive(): boolean;
    setActive(active: boolean, fromChronosphere: boolean, game: ChronoGame): void;
    setTimed(delay: number, fromChronosphere: boolean, game: ChronoGame): void;
  };
  moveTrait: {
    teleportUnitToTile(tile: ChronoTile, bridge: unknown, teleported: boolean, preserveMoveTask: boolean, game: ChronoGame): void;
  };
  helipadTrait?: unknown;
  dockTrait?: ChronoDockTrait;
  isUnit(): boolean;
  isInfantry(): boolean;
  isBuilding(): boolean;
}

interface ChronoGame {
  rules: {
    general: {
      chronoDelay: number;
      padAircraft: string[];
    };
  };
  map: {
    tiles: {
      getByMapCoords(rx: number, ry: number): ChronoTile | undefined;
    };
    mapBounds: {
      isWithinBounds(tile: ChronoTile): boolean;
    };
    tileOccupation: {
      getBridgeOnTile(tile: ChronoTile): unknown;
    };
    terrain: {
      getPassableSpeed(tile: ChronoTile, speed: SpeedType, infantry: boolean, onBridge: boolean, unknown?: unknown, ignoreOccupants?: boolean): number;
      findObstacles(position: { tile: ChronoTile; onBridge: boolean }, unit: ChronoGameObject): unknown[];
    };
    getGroundObjectsOnTile(tile: ChronoTile): ChronoGameObject[];
    getTileZone(tile: ChronoTile): ZoneType;
  };
  destroyObject(object: ChronoGameObject, context: { player: ChronoOwner; obj?: ChronoGameObject }): void;
}

interface ChronoTeleportTarget {
  obj: ChronoGameObject;
  destTile: ChronoTile;
}

let __export_ChronoSphereEffect: typeof r;
class r extends SuperWeaponEffect<unknown, ChronoOwner, ChronoTile, ChronoGame> {
  tile2: ChronoTile;
  objectsToTeleport: ChronoTeleportTarget[];
  delayTicks: number | undefined;

  constructor(type: unknown, owner: ChronoOwner, tile: ChronoTile, tile2: ChronoTile) {
    (super(type, owner, tile), (this.tile2 = tile2), (this.objectsToTeleport = []));
  }

  onStart(game: ChronoGame): void {
    this.delayTicks = game.rules.general.chronoDelay;
    const tiles = game.map.tiles;
    for (let offsetX = -1; offsetX <= 1; offsetX++)
      for (let offsetY = -1; offsetY <= 1; offsetY++) {
        const tile = tiles.getByMapCoords(this.tile.rx + offsetX, this.tile.ry + offsetY);
        if (tile) {
          const onBridge = !!tile.onBridgeLandType;
          const destTile = tiles.getByMapCoords(this.tile2.rx + offsetX, this.tile2.ry + offsetY);
          for (const object of game.map.getGroundObjectsOnTile(tile))
            !object.isUnit() ||
              object.tile !== tile ||
              object.onBridge !== onBridge ||
              (object.isInfantry() && object.stance === StanceType.Paradrop && 2 < object.tileElevation) ||
              object.isDisposed ||
              object.invulnerableTrait.isActive() ||
              ((object.rules.organic && !object.rules.teleporter) || !destTile
                ? game.destroyObject(object, {
                    player: this.owner,
                  })
                : object.warpedOutTrait.isActive() ||
                  (object.warpedOutTrait.setActive(!0, !0, game),
                  this.objectsToTeleport.push({
                    obj: object,
                    destTile,
                  })));
        }
      }
  }

  onTick(game: ChronoGame): boolean {
    if ((0 < this.delayTicks! && this.delayTicks!--, this.delayTicks)) return !1;
    for (let { obj: object, destTile } of this.objectsToTeleport)
      if (object.isSpawned) {
        let buildingAtTarget = !1;
        let bridge = destTile ? game.map.tileOccupation.getBridgeOnTile(destTile) : void 0;
        let objectsOnTarget = game.map.getGroundObjectsOnTile(destTile);
        const building = objectsOnTarget.find((target) => target.isBuilding());
        const hasPadAircraft = objectsOnTarget.some((target) => game.rules.general.padAircraft.includes(target.rules.name));
        let isOwnedHelipadDock: boolean | number =
          game.rules.general.padAircraft.includes(object.rules.name) &&
          !!building?.helipadTrait &&
          !!building.dockTrait?.getAllDockTiles().includes(destTile) &&
          !building.dockTrait.hasReservedDockAt(building.dockTrait.getDockNumberByTile(destTile)!) &&
          building.owner === object.owner;
        let destroyed = !1;
        let speed = object.rules.speedType;
        const infantry = object.isInfantry();
        object.rules.movementZone === MovementZone.Fly && (speed = SpeedType.Wheel);
        let withinBounds = game.map.mapBounds.isWithinBounds(destTile);
        if (!(isOwnedHelipadDock || (game.map.terrain.getPassableSpeed(destTile, speed, infantry, !!bridge) && withinBounds))) {
          let foundAlternative = !1;
          if (!hasPadAircraft && (0 < game.map.terrain.getPassableSpeed(destTile, speed, infantry, !!bridge, void 0, !0) || !withinBounds)) {
            building && (buildingAtTarget = !0);
            const finder = new RadialTileFinder(
              game.map.tiles,
              game.map.mapBounds,
              destTile,
              {
                width: 1,
                height: 1,
              },
              1,
              15,
              (tile) =>
                0 < game.map.terrain.getPassableSpeed(tile, speed, infantry, !!tile.onBridgeLandType) &&
                !game.map.terrain.findObstacles(
                  {
                    tile,
                    onBridge: !!tile.onBridgeLandType,
                  },
                  object,
                ).length,
            );
            const alternative = finder.getNextTile();
            alternative &&
              ((destTile = alternative),
              (bridge = game.map.tileOccupation.getBridgeOnTile(destTile)),
              (objectsOnTarget = game.map.getGroundObjectsOnTile(destTile)),
              (foundAlternative = !0));
          }
          foundAlternative ||
            (object.moveTrait.teleportUnitToTile(destTile, bridge, !0, !1, game),
            object.warpedOutTrait.setActive(!1, !0, game),
            game.map.getTileZone(destTile) === ZoneType.Water && (object.deathType = DeathType.Sink),
            game.destroyObject(object, {
              player: this.owner,
            }),
            (destroyed = !0));
        }
        for (const target of objectsOnTarget)
          target.isDisposed ||
            (target.isUnit() &&
              (this.objectsToTeleport.some(({ obj }) => obj === target) ||
                (target.onBridge !== !!bridge && target.tile === destTile) ||
                2 < Math.abs(target.tileElevation - object.tileElevation) ||
                (target.isInfantry() && target.stance !== StanceType.Paradrop && (target.deathType = DeathType.Crush),
                game.destroyObject(target, {
                  player: this.owner,
                  obj: object,
                }))));
        if (!destroyed) {
          if ((object.moveTrait.teleportUnitToTile(destTile, bridge, !0, !1, game), isOwnedHelipadDock && building?.dockTrait)) {
            isOwnedHelipadDock = building!.dockTrait!.getAllDockTiles().indexOf(destTile);
            if ((building!.dockTrait!.undockUnitAt(isOwnedHelipadDock), building!.dockTrait!.hasReservedDockAt(isOwnedHelipadDock)))
              throw new Error('Target building dock is already reserved by another unit');
            building!.dockTrait!.dockUnitAt(object, isOwnedHelipadDock);
          }
          buildingAtTarget
            ? object.warpedOutTrait.setTimed(game.rules.general.chronoDelay, !1, game)
            : object.warpedOutTrait.setActive(!1, !0, game);
        }
      }
    return !0;
  }
}
__export_ChronoSphereEffect = r;
export { __export_ChronoSphereEffect as ChronoSphereEffect };

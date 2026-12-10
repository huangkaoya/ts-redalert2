import { RadialTileFinder } from '../../map/tileFinder/RadialTileFinder';
import { MovementZone } from '../../type/MovementZone';
import { SpeedType } from '../../type/SpeedType';
import { LocomotorType } from '../../type/LocomotorType';

export interface MovePositionTile {
  onBridgeLandType?: unknown;
  rx: number;
  ry: number;
  z: number;
}

export interface MovePositionBridge {
  isHighBridge?(): boolean;
  tileElevation?: number;
}

export interface MovePositionGroundObject {
  isOverlay(): boolean;
  isTechno(): boolean;
  isTerrain(): boolean;
  wallTrait?: unknown;
}

export interface MovePositionObjectRules {
  airportBound: boolean;
  balloonHover: boolean;
  hoverAttack: boolean;
  locomotor: LocomotorType;
  movementZone: MovementZone;
  undeploysInto?: unknown;
}

export interface MovePositionObject<Tile extends MovePositionTile = MovePositionTile> {
  isBuilding(): boolean;
  isInfantry(): boolean;
  isUnit(): boolean;
  moveTrait: {
    isMoving(): boolean;
  };
  rules: MovePositionObjectRules;
  tile: Tile;
}

export interface MovePositionMap<Tile extends MovePositionTile = MovePositionTile> {
  mapBounds: {
    isWithinBounds(tile: Tile): boolean;
  };
  terrain: {
    /** Required for findPositions; optional for isEligibleTile-only callers (Scatter/MoveAside). */
    getPassableSpeed?(tile: Tile, speedType: SpeedType, infantry: boolean, onBridge: boolean): number;
  };
  tileOccupation: {
    getBridgeOnTile(tile: Tile): MovePositionBridge | undefined;
    /** Required for findPositions/tileHasRoom; optional for isEligibleTile-only callers. */
    getGroundObjectsOnTile?(tile: Tile): MovePositionGroundObject[];
  };
  tiles: {
    getByMapCoords(rx: number, ry: number): Tile | undefined;
  };
}

export class MovePositionHelper<Tile extends MovePositionTile = MovePositionTile, Object extends MovePositionObject<Tile> = MovePositionObject<Tile>> {
  private readonly map: MovePositionMap<Tile>;
  /** Full {@link MovePositionMap} for find*; structural duck OK for isEligibleTile-only callers. */
  constructor(map: MovePositionMap<Tile> | object) {
    this.map = map as MovePositionMap<Tile>;
  }

  findPositions(objects: Object[], targetTile: Tile, sourceBridge?: MovePositionBridge, allowBalloonHover?: boolean): Map<Object, Tile> {
    const objectsByTargetTile = new Map<Tile, Object[]>();
    const clusters = this.clusterObjects(objects);
    if (!clusters.length) throw new Error('We should have found at least one cluster');
    const largestCluster = clusters.reduce((largest, cluster) => (cluster.objects.size > largest.objects.size ? cluster : largest), clusters[0]);
    clusters.splice(clusters.indexOf(largestCluster), 1);
    const unplacedObjects: Object[] = [];
    const centerTile = this.findCenterTile([...largestCluster.objects]);
    largestCluster.objects.forEach((object) => {
      const tile = this.map.tiles.getByMapCoords(targetTile.rx + object.tile.rx - centerTile.rx, targetTile.ry + object.tile.ry - centerTile.ry);
      const bridge = tile?.onBridgeLandType ? this.map.tileOccupation.getBridgeOnTile(tile) : undefined;
      if (
        !this.shouldStackObject(object) &&
        tile &&
        this.map.mapBounds.isWithinBounds(tile) &&
        this.tileHasRoom(tile, object, objectsByTargetTile.get(tile)) &&
        (object.rules.movementZone === MovementZone.Fly
          ? object.rules.airportBound ||
            (allowBalloonHover && object.rules.balloonHover && !object.rules.hoverAttack) ||
            this.map.terrain.getPassableSpeed!(tile, SpeedType.Amphibious, false, !!bridge)
          : this.isEligibleTile(tile, bridge, sourceBridge, targetTile))
      ) {
        let objectsOnTile = objectsByTargetTile.get(tile);
        if (objectsOnTile === undefined) {
          objectsOnTile = [];
          objectsByTargetTile.set(tile, objectsOnTile);
        }
        objectsOnTile.push(object);
      } else unplacedObjects.push(object);
    });
    clusters.forEach((cluster) => unplacedObjects.push(...cluster.objects));
    const finder = new RadialTileFinder(
      this.map.tiles,
      this.map.mapBounds,
      targetTile,
      { width: 1, height: 1 },
      0,
      5,
      () => true,
    );
    let tile = finder.getNextTile();
    while (unplacedObjects.length && tile) {
      const object = unplacedObjects[0];
      const bridge = this.map.tileOccupation.getBridgeOnTile(tile);
      if (
        this.tileHasRoom(tile, object, objectsByTargetTile.get(tile)) &&
        (object.rules.movementZone === MovementZone.Fly
          ? object.rules.airportBound || this.map.terrain.getPassableSpeed!(tile, SpeedType.Amphibious, false, !!bridge)
          : this.isEligibleTile(tile, bridge, sourceBridge, targetTile))
      ) {
        let objectsOnTile = objectsByTargetTile.get(tile);
        if (objectsOnTile === undefined) {
          objectsOnTile = [];
          objectsByTargetTile.set(tile, objectsOnTile);
        }
        objectsOnTile.push(unplacedObjects.shift()!);
      } else tile = finder.getNextTile();
    }
    const positions = new Map<Object, Tile>();
    objectsByTargetTile.forEach((objectsOnTile, destinationTile) => {
      objectsOnTile.forEach((object) => positions.set(object, destinationTile));
    });
    unplacedObjects.forEach((object) => positions.set(object, targetTile));
    if (positions.size !== objects.length)
      throw new Error('We should have computed a number of positions equal to the number of input objects');
    return positions;
  }

  shouldStackObject(object: Object): boolean {
    return (
      object.isBuilding() ||
      (object.isUnit() &&
        object.moveTrait.isMoving() &&
        object.rules.movementZone === MovementZone.Fly &&
        object.rules.locomotor === LocomotorType.Jumpjet)
    );
  }

  tileHasRoom(tile: Tile, object: Object, objectsOnTile?: Object[]): boolean {
    if (object.isBuilding())
      return (
        !!object.rules.undeploysInto ||
        !this.map.tileOccupation
          .getGroundObjectsOnTile!(tile)
          .some((groundObject) => groundObject.isTerrain() || groundObject.isTechno() || (groundObject.isOverlay() && groundObject.wallTrait))
      );
    if (!objectsOnTile) return true;
    if (this.shouldStackObject(object)) return objectsOnTile.length < 3;
    if (object.isInfantry()) {
      if (objectsOnTile.find((other) => !other.isInfantry())) return false;
      const maxOccupants = object.rules.movementZone === MovementZone.Fly ? 1 : 3;
      return objectsOnTile.filter((other) => other.isInfantry()).length < maxOccupants;
    }
    return !objectsOnTile.length;
  }

  isEligibleTile(tile: Tile, bridge: MovePositionBridge | undefined, sourceBridge: MovePositionBridge | undefined, sourceTile: Tile): boolean {
    return sourceBridge?.isHighBridge() || bridge?.isHighBridge()
      ? tile.z + (bridge?.tileElevation ?? 0) === sourceTile.z + (sourceBridge?.tileElevation ?? 0)
      : !(!sourceBridge && !bridge) || Math.abs(tile.z - sourceTile.z) < 2;
  }

  clusterObjects(objects: Object[]): Array<{ objects: Set<Object> }> {
    const objectsByTile = new Map<string, Object[]>();
    objects.forEach((object) => {
      const key = object.tile.rx + '_' + object.tile.ry;
      objectsByTile.set(key, [...(objectsByTile.get(key) || []), object]);
    });
    const clusters: Array<{ objects: Set<Object> }> = [];
    const unclusteredObjects = new Set(objects);
    while (unclusteredObjects.size) {
      const clusterObjects = new Set<Object>();
      const queue: Object[] = [];
      const firstTile = [...unclusteredObjects][0].tile;
      objectsByTile.get(firstTile.rx + '_' + firstTile.ry)!.forEach((object) => {
        queue.push(object);
      });
      while (queue.length) {
        const object = queue.shift()!;
        clusterObjects.add(object);
        unclusteredObjects.delete(object);
        for (let x = -1; x <= 1; x++)
          for (let y = -1; y <= 1; y++)
            if (x || y) {
              const neighbours = objectsByTile.get(object.tile.rx + x + '_' + (object.tile.ry + y));
              if (neighbours && neighbours.length)
                neighbours.forEach((neighbour) => {
                  if (unclusteredObjects.has(neighbour)) {
                    unclusteredObjects.delete(neighbour);
                    queue.push(neighbour);
                  }
                });
            }
      }
      clusters.push({ objects: clusterObjects });
    }
    return clusters;
  }

  findCenterTile(objects: Object[]): Tile {
    let rx = 0;
    let ry = 0;
    objects.forEach((object) => {
      rx += object.tile.rx;
      ry += object.tile.ry;
    });
    rx = Math.round(rx / objects.length);
    ry = Math.round(ry / objects.length);
    let tile = this.map.tiles.getByMapCoords(rx, ry);
    if (!tile) {
      tile = objects.find((object) => Math.abs(object.tile.rx - rx) <= 1 && Math.abs(object.tile.ry - ry) <= 1)?.tile;
      if (!tile) throw new Error('At least one adjacent object should have been found');
    }
    return tile;
  }
}

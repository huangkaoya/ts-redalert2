import { MovePositionHelper } from '../../unit/MovePositionHelper';
import { StanceType } from '../../infantry/StanceType';
import { CollisionState, MoveState } from '../../trait/MoveTrait';
import { MovementZone } from '../../../type/MovementZone';
import { rotateVec2 } from '../../../math/geometry';
import type { Vector2 } from '../../../math/Vector2';
import { Task } from '../system/Task';
import { WaitTicksTask } from '../system/WaitTicksTask';
import * as MoveTaskModule from './MoveTask';
import type { MapTilePosition } from '../../../map/TileTypes';
import type { MoveTaskGame } from './MoveTaskTypes';

export type MoveAsideTile = MapTilePosition & { z: number };

export interface MoveAsideBridge {
  isHighBridge?(): boolean;
  tileElevation?: number;
}

export interface MoveAsideUnit {
  deployerTrait?: { isDeployed(): boolean; setDeployed(deployed: boolean): void };
  isAircraft(): boolean;
  isInfantry(): boolean;
  isSpawned: boolean;
  isUnit(): boolean;
  missileSpawnTrait?: unknown;
  moveTrait: { collisionState: CollisionState; isDisabled(): boolean; moveState: MoveState };
  onBridge: boolean;
  owner: unknown;
  rules: { movementZone: MovementZone };
  stance: StanceType;
  tile: MoveAsideTile;
  unitOrderTrait: { addTask(task: unknown): void; hasTasks(): boolean };
}

export interface MoveAsideMap {
  mapBounds: { isWithinBounds(tile: MoveAsideTile): boolean };
  terrain: {
    findObstacles(
      node: {
        tile: MoveAsideTile;
        onBridge?: MoveAsideBridge | { tileElevation?: number; isHighBridge?(): boolean } | boolean;
      },
      unit: MoveAsideUnit | object,
    ): unknown[];
  };
  tileOccupation: {
    getBridgeOnTile(tile: MoveAsideTile): MoveAsideBridge | undefined;
    getGroundObjectsOnTile(tile: MoveAsideTile): MoveAsideUnit[];
  };
  tiles: { getByMapCoords(rx: number, ry: number): MoveAsideTile | undefined };
}

export interface MoveAsideGame extends MoveTaskGame {
  map: MoveAsideMap & MoveTaskGame['map'];
}

// Lazy read: MoveTask imports MoveAsideTask (cycle). Typed export makes construction work without castBridge.
const getMoveTask = () => MoveTaskModule.MoveTask;

let __export_MoveAsideTask: typeof m;
class m extends Task<MoveAsideUnit> {
  game: MoveAsideGame;
  fromDirection: Vector2;
  resolved: boolean;
  chainPushIssued: boolean;
  timeoutTicks: number | undefined;

  constructor(game: MoveAsideGame, fromDirection: Vector2) {
    (super(), (this.game = game), (this.fromDirection = fromDirection), (this.resolved = false), (this.chainPushIssued = false));
  }

  onEnd(unit: MoveAsideUnit): void {
    unit.moveTrait.collisionState = CollisionState.Resolved;
  }

  onTick(unit: MoveAsideUnit): boolean {
    if (((this.timeoutTicks = this.timeoutTicks === undefined ? 0 : this.timeoutTicks + 1), 40 < this.timeoutTicks || this.resolved || this.isCancelling())) return true;
    const map = this.game.map;
    const positionHelper = new MovePositionHelper(map);
    const fromBridge = unit.onBridge ? map.tileOccupation.getBridgeOnTile(unit.tile) : undefined;
    let destination: MoveAsideTile | undefined;
    let destinationBridge: MoveAsideBridge | undefined;
    for (let degrees = 0; degrees < 360; degrees += 45)
      if ((0 !== degrees || this.chainPushIssued) && 180 !== degrees) {
        const direction = rotateVec2(this.fromDirection.clone(), degrees).round();
        const tile = map.tiles.getByMapCoords(unit.tile.rx + Math.sign(direction.x), unit.tile.ry + Math.sign(direction.y));
        if (
          tile &&
          map.mapBounds.isWithinBounds(tile) &&
          ((destinationBridge = map.tileOccupation.getBridgeOnTile(tile)),
          unit.rules.movementZone === MovementZone.Fly ||
            (!map.terrain.findObstacles({ tile, onBridge: destinationBridge }, unit).length &&
              positionHelper.isEligibleTile(tile, destinationBridge, fromBridge, unit.tile)))
        ) {
          destination = tile;
          break;
        }
      }
    if (destination)
      return (
        (this.resolved = true),
        unit.isInfantry() && unit.deployerTrait && unit.deployerTrait.isDeployed() && unit.deployerTrait.setDeployed(false),
        !!unit.moveTrait.isDisabled() ||
          (this.children.push(
            new (getMoveTask())(this.game, destination, !!destinationBridge, {
              closeEnoughTiles: 0,
              strictCloseEnough: true,
            }),
          ),
          false)
      );
    if (this.chainPushIssued) return (this.children.push(new WaitTicksTask(5)), false);
    const forwardTile = map.tiles.getByMapCoords(
      unit.tile.rx + Math.sign(this.fromDirection.x),
      unit.tile.ry + Math.sign(this.fromDirection.y),
    );
    if (!forwardTile || !map.mapBounds.isWithinBounds(forwardTile)) return true;
    destinationBridge = map.tileOccupation.getBridgeOnTile(forwardTile);
    const blockers = map.tileOccupation
      .getGroundObjectsOnTile(forwardTile)
      .filter(
        (blocker) =>
          blocker.isUnit() &&
          blocker.owner === unit.owner &&
          blocker.tile === forwardTile &&
          blocker.onBridge === !!destinationBridge &&
          !(blocker.isInfantry() && blocker.stance === StanceType.Paradrop) &&
          !(blocker.isAircraft() && blocker.missileSpawnTrait),
      );
    return blockers.find((blocker) => blocker.moveTrait.collisionState === CollisionState.Waiting || blocker.unitOrderTrait.hasTasks())
      ? (this.children.push(new WaitTicksTask(5)),
        (unit.moveTrait.collisionState = CollisionState.Waiting),
        (unit.moveTrait.moveState = MoveState.PlanMove),
        false)
      : (blockers.forEach((blocker) => {
          blocker.unitOrderTrait.addTask(new m(this.game, this.fromDirection));
        }),
        this.children.push(new WaitTicksTask(1)),
        (unit.moveTrait.collisionState = CollisionState.Waiting),
        (unit.moveTrait.moveState = MoveState.PlanMove),
        !(this.chainPushIssued = true));
  }
}
__export_MoveAsideTask = m;
export { __export_MoveAsideTask as MoveAsideTask };

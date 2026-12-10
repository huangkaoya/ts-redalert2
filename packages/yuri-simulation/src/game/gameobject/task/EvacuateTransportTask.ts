import { LeaveTransportEvent } from '../../event/LeaveTransportEvent';
import { GameSpeed } from '../../GameSpeed';
import { FacingUtil } from '../unit/FacingUtil';
import { MovePositionHelper } from '../unit/MovePositionHelper';
import { MoveTask } from './move/MoveTask';
import { ScatterTask } from './ScatterTask';
import { Task, type TaskChildSlot } from './system/Task';
import { TurnTask } from './TurnTask';
import { WaitMinutesTask } from './system/WaitMinutesTask';
import { WaitTicksTask } from './system/WaitTicksTask';
import { ZoneType } from '../unit/ZoneType';
import { CallbackTask } from './system/CallbackTask';
import type {
  EvacBridge,
  EvacGame,
  EvacNode,
  EvacTarget,
  EvacTile,
  EvacTransport,
  EvacTransportedUnit,
} from './EvacuateTransportTaskTypes';
enum EvacState {
  None,
  OnlyPassengers,
  All,
}

const evacuationWaitTicks = 2 * GameSpeed.BASE_TICKS_PER_SECOND;

function refreshAbsorbPower(transport: EvacTransport, game: EvacGame): void {
  if (!(transport.rules.extraPower || transport.rules.power)) return;
  if (transport.warpedOutTrait?.isActive()) return;
  transport.owner?.powerTrait?.updateFrom(transport, 'update', game);
}

let __export_EvacuateTransportTask: typeof m;
class m extends Task<EvacTransport> {
  declare game: EvacGame;
  declare soft: boolean;
  declare onEvacuated: ((unit: EvacTransportedUnit) => void) | undefined;
  declare evacState: EvacState;
  declare evacTries: number;
  declare turnPerformed: boolean;

  constructor(game: EvacGame, soft: boolean, onEvacuated?: (unit: EvacTransportedUnit) => void) {
    (super(),
      (this.game = game),
      (this.soft = soft),
      (this.onEvacuated = onEvacuated),
      (this.evacState = EvacState.None),
      (this.evacTries = 0),
      (this.turnPerformed = !1),
      (this.preventLanding = !1));
  }
  forceEvac(): void {
    this.evacState = EvacState.All;
  }
  onStart(transport: EvacTransport): void {
    if (!transport.transportTrait) throw new Error(`Object "${transport.name}" is not a valid transport`);
    const transportTrait = transport.transportTrait;
    0 < transportTrait.units.length &&
      (this.evacState =
        (this.evacState !== EvacState.OnlyPassengers && 1 !== transportTrait.units.length) || !transport.rules.gunner
          ? EvacState.OnlyPassengers
          : EvacState.All);
  }
  private pushChild(task: TaskChildSlot): void {
    this.children.push(task);
  }
  onTick(transport: EvacTransport): boolean {
    if (this.isCancelling() || this.evacState === EvacState.None) return !0;
    if (transport.zone === ZoneType.Air)
      return (this.pushChild(new CallbackTask<EvacTransport>(() => transport.zone !== ZoneType.Air)), !1);
    const units = transport.transportTrait!.units;
    if (!units.length || (transport.rules.gunner && 1 === units.length && this.evacState !== EvacState.All)) return !0;
    const unit = units[units.length - 1];
    const target = this.findValidEvacTarget(transport, unit);
    // InfantryAbsorb buildings have no locomotor — do not TurnTask before eject.
    if (target && !this.turnPerformed && !transport.isBuilding?.()) {
      this.turnPerformed = !0;
      const direction = (target.dir + 180) % 360;
      if (transport.direction !== direction)
        return (this.pushChild(new TurnTask(direction)), !1);
    } else if (transport.isBuilding?.()) {
      this.turnPerformed = !0;
    }
    return this.evacuateUnit(unit, transport, target)
      ? (units.pop(),
        refreshAbsorbPower(transport, this.game),
        this.pushChild(new WaitMinutesTask(1 / 60)),
        !1)
      : !(++this.evacTries <= 3) || (this.pushChild(new WaitMinutesTask(0.05)), !1);
  }
  evacuateUnit(unit: EvacTransportedUnit, transport: EvacTransport, target: EvacTarget | undefined): boolean {
    if (!target)
      return (
        !this.soft &&
        ((unit.position.tile = transport.tile),
        (unit.position.tileElevation = transport.tileElevation),
        (unit.onBridge = transport.onBridge),
        (unit.zone = transport.zone),
        this.game.destroyObject(unit, {
          player: unit.owner,
        }),
        !0)
      );
    const { spawnNode, moveNode } = target;
    return (
      (unit.position.tileElevation = spawnNode.onBridge?.tileElevation ?? 0),
      (unit.onBridge = !!spawnNode.onBridge),
      (unit.zone = this.game.map.getTileZone(spawnNode.tile, !spawnNode.onBridge)),
      this.game.unlimboObject(unit, spawnNode.tile),
      this.onEvacuated?.(unit),
      unit.unitOrderTrait.unmarkNextQueuedOrder(),
      moveNode
        ? unit.unitOrderTrait.addTask(new MoveTask(this.game, moveNode.tile, !!moveNode.onBridge))
        // ScatterTask's 2nd arg is required-but-undefined for "scatter in place".
        // Scatter facet (ScatterTaskGame) diverges from EvacGame bridge/map ducks.
        : unit.unitOrderTrait.addTask(new ScatterTask(this.game, undefined)),
      unit.unitOrderTrait.addTask(new WaitTicksTask(evacuationWaitTicks)),
      this.game.events.dispatch(new LeaveTransportEvent(transport)),
      !0
    );
  }
  findValidEvacTarget(transport: EvacTransport, unit: EvacTransportedUnit): EvacTarget | undefined {
    const map = this.game.map;
    const helper = new MovePositionHelper(map);
    const sourceBridge = transport.onBridge ? map.tileOccupation.getBridgeOnTile(transport.tile) : void 0;
    const baseDirection = (transport.direction + 180) % 360;
    let fallback: EvacTarget | undefined;
    for (let angle = 0; angle <= 180; angle += 45)
      for (const direction of angle && angle < 180 ? [baseDirection + angle, baseDirection - angle] : [baseDirection + angle]) {
        const directionVector = FacingUtil.toMapCoords(direction);
        let previousTile = transport.tile;
        let previousBridge = sourceBridge;
        let spawnNode: EvacNode | undefined;
        for (let distance = 1; distance <= 2; distance++) {
          if (2 === distance) {
            if (!spawnNode) break;
            ((previousTile = spawnNode.tile), (previousBridge = spawnNode.onBridge));
          }
          const rx = transport.tile.rx + Math.sign(directionVector.x) * distance;
          const ry = transport.tile.ry + Math.sign(directionVector.y) * distance;
          const tile = map.tiles.getByMapCoords(rx, ry);
          if (!tile || !map.mapBounds.isWithinBounds(tile)) break;
          const bridges: Array<EvacBridge | undefined> = [map.tileOccupation.getBridgeOnTile(tile)];
          bridges[0] && bridges.push(void 0);
          for (const bridge of bridges)
            if (
              0 < map.terrain.getPassableSpeed(tile, unit.rules.speedType, unit.isInfantry(), !!bridge) &&
              helper.isEligibleTile(tile, bridge, previousBridge, previousTile) &&
              !map.terrain.findObstacles(
                {
                  tile,
                  onBridge: bridge,
                },
                unit,
              ).length
            ) {
              if (1 !== distance)
                return {
                  spawnNode: spawnNode!,
                  moveNode: {
                    tile,
                    onBridge: bridge,
                  },
                  dir: direction,
                };
              ((spawnNode = {
                tile,
                onBridge: bridge,
              }),
                (fallback = {
                  spawnNode,
                  moveNode: void 0,
                  dir: direction,
                }));
            }
        }
      }
    if (fallback) return fallback;
  }
}
__export_EvacuateTransportTask = m;
export { __export_EvacuateTransportTask as EvacuateTransportTask };

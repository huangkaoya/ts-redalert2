import { DataStream } from "../../data/DataStream";
import { Action } from "./Action";
import { OrderType } from "../order/OrderType";
import { orderPriorities } from "../order/orderPriorities";
import { MoveOrder } from "../order/MoveOrder";
import { MovePositionHelper } from "../gameobject/unit/MovePositionHelper";
import { DeployOrder } from "../order/DeployOrder";
import { CheerEvent } from "../event/CheerEvent";
import { DeployNotAllowedEvent } from "../event/DeployNotAllowedEvent";
import { isNotNullOrUndefined } from "../../util/typeGuard";
import { ScatterPositionHelper } from "../gameobject/unit/ScatterPositionHelper";
import { ActionType } from "./ActionType";
import { selectDeploySelectedOrders } from "./selectDeploySelectedOrders";
import type { ObjectType } from "../../engine/type/ObjectType";
import type { TickTankRules } from "../gameobject/tickTank";
import type { TileCollectionTile } from "../map/TileCollection";
import type {
  RuntimeWaypoint,
  RuntimeWaypointPath,
} from "../../engine/renderable/entity/WaypointLinesTypes";
import type {
  MovePositionBridge,
  MovePositionMap,
  MovePositionObject,
  MovePositionObjectRules,
  MovePositionTile,
} from "../gameobject/unit/MovePositionHelper";
import type {
  ScatterPosition,
  ScatterPositionMap,
  ScatterTaskGame,
  ScatterTaskObject,
  ScatterTile,
} from "../gameobject/unit/ScatterPositionTypes";
import type { MoveTaskGame } from "../gameobject/task/move/MoveTaskTypes";

export const ORDER_UNIT_LIMIT = 128;

export interface OrderUnitsPayloadTarget {
  tile: { rx: number; ry: number };
  objectId?: number;
}

export interface OrderUnitsPayload {
  orderType: OrderType;
  queue?: boolean;
  target?: OrderUnitsPayloadTarget;
}
type OrderTile = TileCollectionTile & MovePositionTile & ScatterTile;
interface OrderBridge extends MovePositionBridge {
  id: number;
  name: string;
}
export interface OrderTarget {
  tile: OrderTile;
  obj?: OrderObject;
  equals(target: OrderTarget): boolean;
  getBridge(): OrderBridge | undefined;
}
/** Merged move/scatter unit face — field unions instead of dual `extends` (conflicting moveTrait/rules). */
type OrderObject = Omit<MovePositionObject<OrderTile>, 'moveTrait' | 'rules' | 'tile'> &
  Omit<ScatterTaskObject, 'moveTrait' | 'rules' | 'tile'> & {
    id: number;
    name: string;
    isCrashing: boolean;
    isDestroyed: boolean;
    isDisposed: boolean;
    owner: OrderPlayer;
    rules: MovePositionObjectRules & {
      spawned: boolean;
      deploysInto?: string;
      tickTank?: boolean;
    };
    tile: OrderTile;
    tileElevation: number;
    warpedOutTrait: { isActive(): boolean };
    locomotorLiftTrait?: { isLifted(): boolean };
    deployerTrait?: { isDeployed(): boolean };
    isVehicle(): boolean;
    moveTrait: {
      isDisabled(): boolean;
      isMoving(): boolean;
    };
    unitOrderTrait: {
      addOrder(order: Order, queue: boolean): void;
      waypointPath?: WaypointPath;
    };
  };
interface Order {
  orderType: OrderType;
  sourceObject: OrderObject;
  target?: OrderTarget;
  singleSelectionRequired: boolean;
  targetOptional: boolean;
  terminal: boolean;
  set(source: OrderObject, target: OrderTarget | undefined): void;
  isAllowed(): boolean;
  isValid(): boolean;
}
interface OrderFactory {
  create(orderType: OrderType, selection: OrderSelection): Order;
}
type Waypoint = RuntimeWaypoint<OrderTarget>;
type WaypointPath = RuntimeWaypointPath<OrderObject, OrderTarget>;
interface OrderPlayer {
  cheerCooldownTicks: number;
  name?: string;
  scenarioHouseName?: string;
  isControlledBy(controller: OrderPlayer): boolean;
}
interface OrderSelection {
  getSelectedUnits(): OrderObject[];
}
interface OrderActionContext {
  getOrCreateSelection(player: OrderPlayer): OrderSelection;
}
type OrderMap = Omit<MovePositionMap<OrderTile>, 'terrain' | 'tileOccupation' | 'tiles' | 'mapBounds'> &
  Omit<ScatterPositionMap, 'terrain' | 'tileOccupation' | 'tiles' | 'mapBounds'> & {
    mapBounds: MovePositionMap<OrderTile>['mapBounds'] & ScatterPositionMap['mapBounds'];
    tiles: MovePositionMap<OrderTile>['tiles'] & ScatterPositionMap['tiles'];
    terrain: MovePositionMap<OrderTile>['terrain'] & ScatterPositionMap['terrain'];
    tileOccupation: MovePositionMap<OrderTile>['tileOccupation'] &
      ScatterPositionMap['tileOccupation'] &
      MoveTaskGame['map']['tileOccupation'] & {
        calculateTilesForGameObject(tile: OrderTile, object: OrderObject): OrderTile[];
      };
  };
type OrderGame = Omit<ScatterTaskGame, 'map'> & {
  alliances: unknown;
  createTarget(object: unknown, tile: OrderTile): OrderTarget;
  events: { dispatch(event: unknown): void };
  generateRandomInt(min: number, max: number): number;
  getObjectById(id: number): OrderObject;
  getWorld(): { hasObjectId(id: number): boolean };
  map: OrderMap;
  mapShroudTrait: {
    getCommandShroud(
      player: OrderPlayer,
    ): { isShrouded(tile: OrderTile, elevation: number): boolean } | undefined;
  };
  rules: {
    general: { maximumCheerRate: number };
    hasObject(name: string, type: ObjectType): boolean | undefined;
    getObject(name: string, type: ObjectType): TickTankRules;
  };
};
class r extends Action {
  declare game: OrderGame;
  declare map: OrderMap;
  declare orderActionContext: OrderActionContext;
  declare orderFactory: OrderFactory;
  declare player: OrderPlayer;
  declare queue: boolean;
  declare isInvalid: boolean;
  declare orderType: OrderType;
  declare target: OrderTarget | undefined;
  constructor(
    game: OrderGame,
    map: OrderMap,
    orderActionContext: OrderActionContext,
    orderFactory: OrderFactory,
  ) {
    super(ActionType.OrderUnits);
    ((this.game = game),
      (this.map = map),
      (this.orderActionContext = orderActionContext),
      (this.orderFactory = orderFactory),
      (this.queue = false),
      (this.isInvalid = false));
  }
  static decodePayload(bytes: Uint8Array): OrderUnitsPayload {
    const stream = new DataStream(bytes);
    const orderType = stream.readUint8() as OrderType;
    const flags = stream.readUint8();
    if (flags === 0) return { orderType };
    const rx = stream.readUint16();
    const ry = stream.readUint16();
    let queue: boolean | undefined;
    if (flags > 2) queue = Boolean(stream.readUint8());
    let objectId: number | undefined;
    if (flags > 3) objectId = stream.readUint32();
    return {
      orderType,
      queue,
      target: {
        tile: { rx, ry },
        objectId,
      },
    };
  }
  static encodePayload(payload: OrderUnitsPayload): Uint8Array {
    const stream = new DataStream(11);
    stream.dynamicSize = false;
    stream.writeUint8(payload.orderType);
    let flags = 0;
    stream.writeUint8(flags);
    const target = payload.target;
    if (target) {
      stream.writeUint16(target.tile.rx);
      stream.writeUint16(target.tile.ry);
      flags += 2;
      if (payload.queue || target.objectId !== undefined) {
        stream.writeUint8(Number(payload.queue));
        flags += 1;
      }
      if (target.objectId !== undefined) {
        stream.writeUint32(target.objectId);
        flags += 1;
      }
    }
    const length = stream.position;
    if (flags > 0) {
      stream.seek(1);
      stream.writeUint8(flags);
    }
    return new Uint8Array(stream.buffer, stream.byteOffset, length);
  }
  unserialize(bytes: Uint8Array): void {
    const payload = r.decodePayload(bytes);
    this.orderType = payload.orderType;
    if (payload.queue !== undefined) this.queue = payload.queue;
    if (payload.target) {
      let object: OrderObject | undefined;
      if (payload.target.objectId !== undefined) {
        if (!this.game.getWorld().hasObjectId(payload.target.objectId)) {
          this.isInvalid = true;
          return;
        }
        object = this.game.getObjectById(payload.target.objectId);
      }
      const tile = this.map.tiles.getByMapCoords(payload.target.tile.rx, payload.target.tile.ry);
      tile ? (this.target = this.game.createTarget(object, tile)) : (this.isInvalid = true);
    }
  }
  serialize(): Uint8Array {
    return r.encodePayload({
      orderType: this.orderType,
      queue: this.queue,
      target: this.target
        ? {
            tile: { rx: this.target.tile.rx, ry: this.target.tile.ry },
            objectId: (this.target.obj || this.target.getBridge())?.id,
          }
        : undefined,
    });
  }
  print(): string {
    return this.isInvalid
      ? ""
      : OrderType[this.orderType] +
          " order " +
          (this.target
            ? `[obj: ${(this.target.obj || this.target.getBridge())?.name || "<none>"}, tile: ${this.target.tile.rx},${this.target.tile.ry}]` +
              (this.queue ? "(queue)" : "")
            : "");
  }
  process(): void {
    if (this.isInvalid) return;
    const player = this.player as OrderPlayer;
    const shroud = this.game.mapShroudTrait.getCommandShroud(player);
    if (!shroud) return;
    const targetObject = this.target?.obj;
    if (targetObject) {
      const tiles = this.game.map.tileOccupation.calculateTilesForGameObject(
        targetObject.tile,
        targetObject,
      );
      if (
        !tiles.find(
          (tile) => !shroud.isShrouded(tile, targetObject.tileElevation),
        )
      )
        return;
    }
    const orders = this.validateOrders(player).slice(0, ORDER_UNIT_LIMIT);
    if (new URLSearchParams(globalThis.location?.search).has('campaignE2e')) {
      const debugTarget = globalThis as typeof globalThis & {
        __ra2webCampaignOrderDebug?: Record<string, unknown>;
      };
      debugTarget.__ra2webCampaignOrderDebug = {
        orderType: OrderType[this.orderType],
        player: player.scenarioHouseName ?? player.name,
        selected: this.orderActionContext.getOrCreateSelection(player).getSelectedUnits().map((unit) => ({
          id: unit.id,
          name: unit.name,
          owner: unit.owner.scenarioHouseName ?? unit.owner.name,
        })),
        targetId: this.target?.obj?.id,
        targetName: this.target?.obj?.name,
        validated: orders.map((order) => ({
          id: order.sourceObject.id,
          name: order.sourceObject.name,
          owner: order.sourceObject.owner.scenarioHouseName ?? order.sourceObject.owner.name,
          orderType: OrderType[order.orderType],
        })),
      };
    }
    const normal: Order[] = [],
      moves: Order[] = [],
      scatters: Order[] = [],
      deploys: Order[] = [],
      cheers: Order[] = [];
    orders.forEach((order) =>
      (order instanceof MoveOrder
        ? moves
        : order.orderType === OrderType.Scatter
          ? scatters
          : order.orderType === OrderType.DeploySelected
            ? deploys
            : order.orderType === OrderType.Cheer
              ? cheers
              : normal
      ).push(order),
    );
    if (moves.length && this.target) {
      const move = moves[0];
      if (!(move instanceof MoveOrder) || move.isEnemyBuildingBlock() || move.isFollowMove())
        moves.forEach((order) => normal.push(order));
      else {
        const bridge = this.target.getBridge();
        const positions = new MovePositionHelper(this.map).findPositions(
          moves.map((order) => order.sourceObject),
          this.target.tile,
          bridge,
          move.forceMove,
        );
        moves.forEach((order) => {
          const tile = positions.get(order.sourceObject)!;
          const targetBridge =
            !bridge || bridge.isHighBridge()
              ? this.map.tileOccupation.getBridgeOnTile(tile)
              : bridge;
          order.target = this.game.createTarget(targetBridge, tile as OrderTile);
          normal.push(order);
        });
      }
    }
    if (scatters.length) {
      const units = scatters
        .map((order) => order.sourceObject)
        .filter((object) => object.isInfantry() || object.isVehicle());
      const positions = new ScatterPositionHelper(this.game).findPositions(
        units,
      ) as Map<OrderObject, ScatterPosition>;
      scatters.forEach((order) => {
        const position = positions.get(order.sourceObject);
        position &&
          ((order.target = this.game.createTarget(
            position.onBridge,
            position.tile as OrderTile,
          )),
          normal.push(order));
      });
    }
    if (deploys.length) {
      selectDeploySelectedOrders(deploys, this.game.rules).forEach((order) =>
        normal.push(order),
      );
    }
    if (cheers.length && !player.cheerCooldownTicks) {
      player.cheerCooldownTicks = this.game.rules.general.maximumCheerRate;
      normal.push(...cheers);
      this.game.events.dispatch(new CheerEvent(player));
    }
    normal.forEach((order) =>
      order.sourceObject.unitOrderTrait.addOrder(order, this.queue),
    );
    this.updateWaypointPaths(normal);
  }
  validateOrders(player: OrderPlayer): Order[] {
    // The UI resolves a clicked occupying vehicle to the building before
    // serializing. Keep the commanded building fixed as units move.
    if (this.orderType === OrderType.RepeatCapture && !this.target?.obj?.isBuilding()) return [];
    const selection = this.orderActionContext.getOrCreateSelection(player),
      units = selection.getSelectedUnits();
    const prototype = this.orderFactory.create(this.orderType, selection);
    prototype.target = this.target;
    const orders: Order[] = [];
    for (const unit of units) {
      if (
        !unit.owner.isControlledBy(player) ||
        unit.rules.spawned ||
        unit.isDestroyed ||
        unit.isCrashing ||
        unit.isDisposed ||
        unit.warpedOutTrait.isActive() ||
        unit.locomotorLiftTrait?.isLifted() ||
        // Native techno_player_controllable: enslaved units refuse player commands.
        !!(unit as { slaveOwner?: unknown }).slaveOwner
      )
        continue;
      prototype.sourceObject = unit;
      if (
        prototype instanceof DeployOrder &&
        prototype.isValid() &&
        !prototype.isAllowed()
      )
        this.game.events.dispatch(new DeployNotAllowedEvent(unit));
      if (
        !(prototype.singleSelectionRequired && units.length > 1) &&
        prototype.isValid() &&
        prototype.isAllowed()
      ) {
        const order = this.orderFactory.create(this.orderType, selection);
        order.set(unit, this.target);
        orders.push(order);
        continue;
      }
      if (this.orderType === OrderType.RepeatCapture) continue;
      let found = false;
      for (const orderType of orderPriorities) {
        if (orderType === OrderType.RepeatCapture) continue;
        const order = this.orderFactory.create(orderType, selection);
        order.set(unit, this.target);
        if (
          !(order.singleSelectionRequired && units.length > 1) &&
          order.targetOptional === !this.target &&
          order.isValid() &&
          order.isAllowed()
        ) {
          orders.push(order);
          found = true;
          break;
        }
      }
      if (!found && this.target && this.orderType !== OrderType.Deploy) {
        const order = this.orderFactory.create(OrderType.Move, selection);
        order.set(unit, this.target);
        order.isValid() && order.isAllowed() && orders.push(order);
      }
    }
    return orders;
  }
  updateWaypointPaths(orders: Order[]): void {
    if (this.queue && this.target) {
      const units = orders.map((order) => order.sourceObject);
      const paths = [
        ...new Set(
          units
            .map((unit) => unit.unitOrderTrait.waypointPath)
            .filter(isNotNullOrUndefined),
        ),
      ];
      if (paths.length <= 1) {
        const waypoint: Waypoint = {
          orderType: this.orderType,
          target: this.target,
          terminal: orders.some((order) => order.terminal),
          next: undefined,
        };
        if (paths.length === 0) {
          const path: WaypointPath = { units, waypoints: [waypoint] };
          units.forEach((unit) => {
            unit.unitOrderTrait.waypointPath = path;
          });
        } else {
          const path = paths[0];
          path.waypoints[path.waypoints.length - 1].next = waypoint;
          path.waypoints.push(waypoint);
        }
      }
    }
  }
}
export const OrderUnitsAction: typeof r = r;

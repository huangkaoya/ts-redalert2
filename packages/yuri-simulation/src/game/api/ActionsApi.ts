import { DebugCommand, DebugCommandType, type AnyDebugCommand } from '../action/DebugAction';
import { ActionType } from '../action/ActionType';
import { UpdateType } from '../action/UpdateQueueAction';
import type { ParadropDeliveryObserver } from '../superweapon/ParadropEffect';

export interface ActionsApiTile {
  rx: number;
  ry: number;
}

export interface ActionsApiObject<Tile extends ActionsApiTile = ActionsApiTile> {
  tile: Tile;
}

export interface ActionsApiBot {
  getDebugMode(): boolean;
  name: string;
}

export interface ActionsApiPlayer {
  name?: string;
}

export interface ActionsApiAction<Player extends ActionsApiPlayer | undefined = ActionsApiPlayer | undefined> {
  buildingId?: number;
  buildingRules?: unknown;
  command?: AnyDebugCommand;
  item?: unknown;
  objectId?: number;
  orderType?: unknown;
  paradropObserver?: ParadropDeliveryObserver;
  player?: Player;
  quantity?: number;
  queueType?: unknown;
  superWeaponType?: unknown;
  target?: unknown;
  tile?: { x: number; y: number };
  tile2?: { x: number; y: number } | undefined;
  toPlayer?: Player;
  toggle?: boolean;
  type: ActionType;
  unitIds?: number[];
  updateType?: UpdateType;
}

export interface ActionsApiActionFactory<Action extends Omit<ActionsApiAction, 'type'>> {
  create(type: ActionType): Action;
}

export interface ActionsApiGame<Tile extends ActionsApiTile = ActionsApiTile, Object extends ActionsApiObject<Tile> = ActionsApiObject<Tile>, Player extends ActionsApiPlayer = ActionsApiPlayer> {
  createTarget(object: Object | undefined, tile: Tile): unknown;
  getObjectById(id: number): Object;
  getPlayerByName(name: string): Player | undefined;
  getWorld(): {
    hasObjectId(id: number): boolean;
  };
  map: {
    tileOccupation: {
      getBridgeOnTile(tile: Tile): Object | undefined;
    };
    tiles: {
      getByMapCoords(x: number, y: number): Tile | undefined;
    };
  };
  rules: {
    getBuilding(name: string): unknown;
    getObject(name: string, type: unknown): unknown;
  };
}

export interface ActionsApiChat {
  sayAll(playerName: string, message: string): void;
}

export interface BotActionGate {
  canOrder(unitId: number): boolean;
  canChangeQueue(queueType: unknown): boolean;
}

export class ActionsApi<
  Tile extends ActionsApiTile = ActionsApiTile,
  Object extends ActionsApiObject<Tile> = ActionsApiObject<Tile>,
  Player extends ActionsApiPlayer = ActionsApiPlayer,
  // Factories select the action by type. The API only reads and writes the payload fields.
  Action extends Omit<ActionsApiAction<Player | undefined>, 'type'> = ActionsApiAction<Player | undefined>,
> {
  constructor(
    private readonly game: ActionsApiGame<Tile, Object, Player>,
    private readonly actionFactory: ActionsApiActionFactory<Action>,
    private readonly actionQueue: { push(...actions: Action[]): void },
    private readonly bot: ActionsApiBot,
    private readonly chat?: ActionsApiChat,
    private readonly gate?: BotActionGate,
  ) {}

  placeBuilding(buildingName: string, x: number, y: number): void {
    this.add(ActionType.PlaceBuilding, (action) => {
      action.buildingRules = this.game.rules.getBuilding(buildingName);
      action.tile = { x, y };
    });
  }

  sellObject(objectId: number): void {
    this.add(ActionType.SellObject, (action) => {
      action.objectId = objectId;
    });
  }

  sellBuilding(objectId: number): void {
    this.sellObject(objectId);
  }

  toggleRepairWrench(buildingId: number): void {
    this.add(ActionType.ToggleRepair, (action) => {
      action.buildingId = buildingId;
    });
  }

  toggleAlliance(playerName: string, toggle: boolean): void {
    this.add(ActionType.ToggleAlliance, (action) => {
      action.toPlayer = this.game.getPlayerByName(playerName);
      action.toggle = toggle;
    });
  }

  pauseProduction(queueType: unknown): void {
    if (this.gate && !this.gate.canChangeQueue(queueType)) return;
    this.add(ActionType.UpdateQueue, (action) => {
      action.queueType = queueType;
      action.updateType = UpdateType.Pause;
    });
  }

  resumeProduction(queueType: unknown): void {
    if (this.gate && !this.gate.canChangeQueue(queueType)) return;
    this.add(ActionType.UpdateQueue, (action) => {
      action.queueType = queueType;
      action.updateType = UpdateType.Resume;
    });
  }

  queueForProduction(queueType: unknown, objectName: string, objectType: unknown, quantity: number): void {
    if (this.gate && !this.gate.canChangeQueue(queueType)) return;
    const item = this.game.rules.getObject(objectName, objectType);
    this.add(ActionType.UpdateQueue, (action) => {
      action.queueType = queueType;
      action.updateType = UpdateType.Add;
      action.item = item;
      action.quantity = quantity;
    });
  }

  unqueueFromProduction(queueType: unknown, objectName: string, objectType: unknown, quantity: number): void {
    if (this.gate && !this.gate.canChangeQueue(queueType)) return;
    const item = this.game.rules.getObject(objectName, objectType);
    this.add(ActionType.UpdateQueue, (action) => {
      action.queueType = queueType;
      action.updateType = UpdateType.Cancel;
      action.item = item;
      action.quantity = quantity;
    });
  }

  activateSuperWeapon(superWeaponType: unknown, tile: ActionsApiTile, tile2?: ActionsApiTile,
    paradropObserver?: ParadropDeliveryObserver): void {
    this.add(ActionType.ActivateSuperWeapon, (action) => {
      action.superWeaponType = superWeaponType;
      action.tile = { x: tile.rx, y: tile.ry };
      action.tile2 = tile2 ? { x: tile2.rx, y: tile2.ry } : undefined;
      if (paradropObserver) action.paradropObserver = paradropObserver;
    });
  }

  orderUnits(unitIds: number[], orderType: unknown, targetObjectIdOrX?: number, targetY?: number, onBridge?: boolean): void {
    if (this.gate) {
      unitIds = unitIds.filter(id => this.gate!.canOrder(id));
      if (!unitIds.length) return;
    }
    this.add(ActionType.SelectUnits, (action) => {
      action.unitIds = unitIds;
    });
    let target: unknown;
    if (targetObjectIdOrX !== undefined) {
      let object: Object | undefined;
      let targetTile: Tile;
      if (targetY !== undefined) {
        const mapTile = this.game.map.tiles.getByMapCoords(targetObjectIdOrX, targetY);
        if (!mapTile) {
          console.warn(`Ignored AI order from ${this.bot.name}: no tile found at rx,ry=${targetObjectIdOrX},${targetY}`, { orderType, unitCount: unitIds.length });
          return;
        }
        object = undefined;
        targetTile = mapTile;
        if (onBridge) object = this.game.map.tileOccupation.getBridgeOnTile(mapTile);
      } else {
        if (!this.game.getWorld().hasObjectId(targetObjectIdOrX)) return;
        object = this.game.getObjectById(targetObjectIdOrX);
        targetTile = object.tile;
      }
      target = this.game.createTarget(object, targetTile);
    }
    this.add(ActionType.OrderUnits, (action) => {
      action.orderType = orderType;
      action.target = target;
    });
  }

  sayAll(message: string): void {
    this.chat?.sayAll(this.bot.name, message);
  }

  setGlobalDebugText(text: string | undefined): void {
    if (this.bot.getDebugMode())
      this.add(ActionType.DebugCommand, (action) => {
        action.command = new DebugCommand(DebugCommandType.SetGlobalDebugText, { text: text || '' });
      });
  }

  setUnitDebugText(unitId: number, label: string | undefined): void {
    if (this.bot.getDebugMode())
      this.add(ActionType.DebugCommand, (action) => {
        action.command = new DebugCommand(DebugCommandType.SetUnitDebugText, { unitId, label });
      });
  }

  quitGame(): void {
    this.add(ActionType.ResignGame);
  }

  private add(type: ActionType, initializer?: (action: Action) => void): void {
    const action = this.actionFactory.create(type);
    action.player = this.game.getPlayerByName(this.bot.name);
    initializer?.(action);
    this.actionQueue.push(action);
  }
}

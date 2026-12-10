import { DataStream } from '../../data/DataStream';
import { ObjectType } from '../../engine/type/ObjectType';
import { QueueStatus, QueueType } from '../player/production/ProductionQueue';
import { Action } from './Action';
import { ActionType } from './ActionType';

export enum UpdateType {
  Add,
  Cancel,
  Pause,
  Resume,
  AddNext,
}

export interface UpdateQueueRules {
  index: number;
  type: number;
  name: string;
  buildLimit: number;
  cost: number;
}

export interface UpdateQueueItem<Rules> {
  rules: Rules;
  quantity: number;
  creditsSpent: number;
}

export interface UpdateQueue<Rules> {
  status: number;
  maxSize: number;
  currentSize: number;
  maxItemQuantity: number;
  getFirst(): UpdateQueueItem<Rules> | undefined;
  find(rules: Rules): UpdateQueueItem<Rules>[];
  push(rules: Rules, quantity: number, creditsEach: number): void;
  insertAfterFirst(rules: Rules, quantity: number, creditsEach: number): void;
  pop(rules: Rules, quantity: number): void;
}

export interface UpdateQueueProduction<Rules> {
  getQueue(queueType: number): UpdateQueue<Rules>;
  isAvailableForProduction(rules: Rules): boolean;
  getObjectCost?(rules: Rules): number;
}

export interface UpdateQueuePlayer<Rules> {
  production: UpdateQueueProduction<Rules>;
  getOwnedObjectsByType(objectType: number, includeDeployed: boolean): Array<{ name: string }>;
  getLimitedUnitsBuilt(rulesName: string): number;
  refundProductionCredits(credits: number): void;
}

export interface UpdateQueueGame<Rules> {
  rules: { getTechnoByInternalId(index: number, objectType: number): Rules };
}

let __export_UpdateQueueAction: typeof a;
class a<Rules extends UpdateQueueRules = UpdateQueueRules, Player extends UpdateQueuePlayer<Rules> = UpdateQueuePlayer<Rules>> extends Action {
  game: UpdateQueueGame<Rules>;
  player!: Player;
  queueType!: number;
  updateType!: UpdateType;
  item!: Rules;
  quantity: number | undefined;

  constructor(game: UpdateQueueGame<Rules>) {
    (super(ActionType.UpdateQueue), (this.game = game));
  }

  static decodePayload(data: Uint8Array): {
    queueType: number;
    updateType: UpdateType;
    item?: { id: number; type: number; quantity: number };
  } {
    const stream = new DataStream(data);
    const payload: {
      queueType: number;
      updateType: UpdateType;
      item?: { id: number; type: number; quantity: number };
    } = {
      queueType: stream.readUint8(),
      updateType: stream.readUint8(),
    };
    if (payload.updateType === UpdateType.Add || payload.updateType === UpdateType.Cancel || payload.updateType === UpdateType.AddNext) {
      payload.item = {
        id: stream.readUint32(),
        type: stream.readUint8(),
        quantity: stream.readUint16(),
      };
    }
    return payload;
  }

  static encodePayload(payload: {
    queueType: number;
    updateType: UpdateType;
    item?: { id: number; type: number; quantity: number };
  }): Uint8Array {
    const stream = new DataStream(9);
    stream.dynamicSize = false;
    stream.writeUint8(payload.queueType);
    stream.writeUint8(payload.updateType);
    if (payload.updateType === UpdateType.Add || payload.updateType === UpdateType.Cancel || payload.updateType === UpdateType.AddNext) {
      if (!payload.item) throw new Error('Missing quantity');
      if (65535 < payload.item.quantity) throw new Error('Maximum quantity exceeded');
      stream.writeUint32(payload.item.id);
      stream.writeUint8(payload.item.type);
      stream.writeUint16(payload.item.quantity);
    }
    return new Uint8Array(stream.buffer, stream.byteOffset, stream.position);
  }

  unserialize(data: Uint8Array): void {
    const payload = a.decodePayload(data);
    ((this.queueType = payload.queueType),
      (this.updateType = payload.updateType),
      payload.item &&
        ((this.item = this.game.rules.getTechnoByInternalId(payload.item.id, payload.item.type)),
        (this.quantity = payload.item.quantity)));
  }

  serialize(): Uint8Array {
    return a.encodePayload({
      queueType: this.queueType,
      updateType: this.updateType,
      item:
        this.item && this.quantity !== undefined
          ? {
              id: this.item.index,
              type: this.item.type,
              quantity: this.quantity,
            }
          : undefined,
    });
  }

  print(): string {
    return this.updateType === UpdateType.Resume
      ? 'Resume queue ' + QueueType[this.queueType]
      : this.updateType === UpdateType.Add
        ? `Add to queue ${this.item.name} x ` + this.quantity
        : this.updateType === UpdateType.AddNext
          ? `Add next in queue ${this.item.name} x ` + this.quantity
          : this.updateType === UpdateType.Pause
            ? `Put queue ${QueueType[this.queueType]} on hold.`
            : this.updateType === UpdateType.Cancel
              ? `Cancel ${this.item.name} x ` + this.quantity
              : 'Unhandled queue update type ' + this.updateType;
  }

  process(): void {
    const player = this.player;
    const item = this.item;
    const queue = player.production.getQueue(this.queueType);
    if (this.updateType === UpdateType.Resume) queue.status === QueueStatus.OnHold && (queue.status = QueueStatus.Active);
    else if (this.updateType === UpdateType.Add || this.updateType === UpdateType.AddNext) {
      const matchingItems = queue.find(item);
      if (
        queue.status === QueueStatus.Active ||
        queue.status === QueueStatus.Idle ||
        (queue.status === QueueStatus.OnHold && matchingItems[0] !== queue.getFirst()) ||
        (queue.status === QueueStatus.Ready && item.type !== ObjectType.Building)
      ) {
        let remainingBuildLimit: number;
        const queuedQuantity = matchingItems.reduce((sum, queuedItem) => sum + queuedItem.quantity, 0);
        if (Number.isFinite(item.buildLimit)) {
          const alreadyBuilt =
            0 <= item.buildLimit
              ? player.getOwnedObjectsByType(item.type, true).filter((object) => object.name === item.name).length
              : player.getLimitedUnitsBuilt(item.name);
          remainingBuildLimit = Math.max(0, Math.abs(item.buildLimit) - (alreadyBuilt + queuedQuantity));
        } else remainingBuildLimit = Number.POSITIVE_INFINITY;
        if (remainingBuildLimit && player.production.isAvailableForProduction(item)) {
          const capacity = Math.min(
            queue.maxSize - queue.currentSize,
            queue.maxItemQuantity - queuedQuantity,
            remainingBuildLimit,
          );
          const quantityToAdd = Math.min(this.quantity!, capacity);
          if (quantityToAdd > 0) {
            const cost = player.production.getObjectCost?.(item) ?? item.cost;
            this.updateType === UpdateType.AddNext
              ? queue.insertAfterFirst(item, quantityToAdd, cost)
              : queue.push(item, quantityToAdd, cost);
          }
        }
      }
    } else if (this.updateType === UpdateType.Cancel) {
      if ([QueueStatus.Ready, QueueStatus.OnHold, QueueStatus.Active].includes(queue.status)) {
        const matchingItems = queue.find(item);
        if (matchingItems.length) {
          const queuedQuantity = matchingItems.reduce((sum, queuedItem) => sum + queuedItem.quantity, 0);
          const quantityToCancel = Math.min(queuedQuantity, this.quantity!);
          0 < quantityToCancel &&
            (queue.pop(item, quantityToCancel),
            quantityToCancel === queuedQuantity && player.refundProductionCredits(matchingItems[0].creditsSpent));
        }
      }
    } else this.updateType === UpdateType.Pause && queue.status === QueueStatus.Active && (queue.status = QueueStatus.OnHold);
  }
}
__export_UpdateQueueAction = a;
export { __export_UpdateQueueAction as UpdateQueueAction };

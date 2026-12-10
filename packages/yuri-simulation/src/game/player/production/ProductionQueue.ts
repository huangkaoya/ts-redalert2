import { EventDispatcher, type EventLike } from '../../../util/event';

export enum QueueType {
  Structures,
  Armory,
  Infantry,
  Vehicles,
  Aircrafts,
  Ships,
}

export enum QueueStatus {
  Idle,
  Active,
  OnHold,
  Ready,
}

export interface ProductionQueueRules {
  name: string;
}

export const NATIVE_FACTORY_STAGES = 54;

export interface NativeFactoryProgress {
  factoryId?: number;
  startedFrame?: number;
  rate?: number;
  stage: number;
  nextFrame?: number;
  stalled: boolean;
}

export interface ProductionQueueItem<Rules extends ProductionQueueRules = ProductionQueueRules> {
  creditsEach: number;
  creditsSpent: number;
  creditsSpentLeftover: number;
  /** A paid ground vehicle is waiting for the factory exit to clear. */
  deliveryBlocked?: boolean;
  progress: number;
  quantity: number;
  rules: Rules;
  nativeFactory?: NativeFactoryProgress;
  /** House BaseNode items ignore the sidebar tech/prereq gate. */
  scriptedBaseNode?: boolean;
}

export class ProductionQueue<Rules extends ProductionQueueRules = ProductionQueueRules> {
  readonly type: QueueType;
  maxItemQuantity: number;
  items: ProductionQueueItem<Rules>[] = [];
  private _maxSize: number;
  private size = 0;
  private _queuedNominalCredits = 0;
  private _status = QueueStatus.Idle;
  private readonly _onUpdate = new EventDispatcher<undefined, ProductionQueue<Rules>>();

  constructor(type: QueueType, maxSize: number, maxItemQuantity: number) {
    this.type = type;
    this._maxSize = maxSize;
    this.maxItemQuantity = maxItemQuantity;
  }

  get onUpdate(): EventLike<undefined, ProductionQueue<Rules>> {
    return this._onUpdate.asEvent();
  }

  get status(): QueueStatus {
    return this._status;
  }

  set status(status: QueueStatus) {
    const previousStatus = this._status;
    if ((this._status = status) !== previousStatus) this._onUpdate.dispatch(this);
  }

  get maxSize(): number {
    return this._maxSize;
  }

  setNativeConstructionCapacity(factories: number): void {
    this.maxItemQuantity = Math.max(1, factories);
    this.maxSize = Math.max(this.currentSize, this.maxItemQuantity);
  }

  set maxSize(maxSize: number) {
    const previousSize = this.size;
    this.size = Math.min(maxSize, this.size);
    let itemQuantity = 0;
    let itemIndex = 0;
    for (; itemQuantity <= this.size && itemIndex < this.items.length; ) {
      const item = this.items[itemIndex];
      itemQuantity += item.quantity;
      if (itemQuantity > this.size) item.quantity -= itemQuantity - this.size;
      if (item.quantity > 0) itemIndex++;
    }
    this._maxSize = maxSize;
    if (this.items[itemIndex]) this.items.splice(itemIndex);
    this._queuedNominalCredits = this.items.reduce((credits, item) => credits + item.creditsEach * item.quantity, 0);
    if (previousSize !== this.size) {
      if (!this.size) this._status = QueueStatus.Idle;
      this._onUpdate.dispatch(this);
    }
  }

  get currentSize(): number {
    return this.size;
  }

  get queuedNominalCredits(): number {
    return this._queuedNominalCredits;
  }

  get queuedPaidCredits(): number {
    return this.items.reduce((paid, item) => paid + item.creditsSpent, 0);
  }

  get queuedRemainingCredits(): number {
    return this.queuedNominalCredits - this.queuedPaidCredits;
  }

  find(rules: Rules): ProductionQueueItem<Rules>[] {
    return this.items.filter((item) => item.rules === rules);
  }

  getFirst(): ProductionQueueItem<Rules> | undefined {
    return this.items[0];
  }

  getAll(): ProductionQueueItem<Rules>[] {
    return [...this.items];
  }

  getNativeFactoryJob(factoryId: number): ProductionQueueItem<Rules> | undefined {
    return this.items.find((item) => item.nativeFactory?.factoryId === factoryId);
  }

  reserveNativeFactoryJob(factoryId: number, canProduce: (item: ProductionQueueItem<Rules>) => boolean): ProductionQueueItem<Rules> | undefined {
    if (this._status === QueueStatus.OnHold) return;
    const index = this.items.findIndex((item) => item.nativeFactory?.factoryId === undefined && canProduce(item));
    if (index === -1) return;
    const item = this.items[index];
    if (item.quantity > 1) {
      this.items.splice(index + 1, 0, { ...item,
        quantity: item.quantity - 1, nativeFactory: undefined, creditsSpent: 0, creditsSpentLeftover: 0, progress: 0 });
      item.quantity = 1;
    }
    item.nativeFactory = { factoryId, stage: 0, stalled: false };
    return item;
  }

  releaseNativeFactoryJob(factoryId: number): ProductionQueueItem<Rules> | undefined {
    return this.releaseNativeJobAt(this.items.findIndex((item) => item.nativeFactory?.factoryId === factoryId));
  }

  releaseUnassignedNativeFactoryJob(item: ProductionQueueItem<Rules>): void {
    if (item.nativeFactory?.factoryId === undefined) this.releaseNativeJobAt(this.items.indexOf(item));
  }

  private releaseNativeJobAt(index: number): ProductionQueueItem<Rules> | undefined {
    if (index === -1) return;
    const [item] = this.items.splice(index, 1);
    this._queuedNominalCredits -= item.creditsEach * item.quantity;
    this.size -= item.quantity;
    this.notifyNativeProgress();
    return item;
  }

  notifyNativeProgress(): void {
    if (this._status !== QueueStatus.OnHold || !this.size) {
      this._status = !this.size ? QueueStatus.Idle
        : this.getFirst()?.nativeFactory?.stage === NATIVE_FACTORY_STAGES ? QueueStatus.Ready : QueueStatus.Active;
    }
    this.notifyUpdated();
  }

  push(rules: Rules, quantity: number, creditsEach: number,
    options?: { scriptedBaseNode?: boolean; separate?: boolean },
  ): ProductionQueueItem<Rules> | undefined {
    quantity = Math.min(this.maxSize - this.size, quantity);
    const queuedQuantity = this.find(rules).reduce((total, item) => total + item.quantity, 0);
    if ((quantity = Math.min(this.maxItemQuantity - queuedQuantity, quantity))) {
      const lastItem = this.items[this.items.length - 1];
      const merge = !options?.separate && lastItem?.rules === rules && lastItem.nativeFactory?.factoryId === undefined;
      const itemCredits = merge ? lastItem.creditsEach : creditsEach;
      if (merge) lastItem.quantity += quantity;
      else
        this.items.push({
          rules,
          quantity,
          creditsEach,
          creditsSpent: 0,
          creditsSpentLeftover: 0,
          progress: 0,
          scriptedBaseNode: options?.scriptedBaseNode === true,
        });
      this._queuedNominalCredits += itemCredits * quantity;
      this.size += quantity;
      if (this._status === QueueStatus.Idle) this._status = QueueStatus.Active;
      this._onUpdate.dispatch(this);
      return this.items.at(-1);
    }
  }

  insertAfterFirst(rules: Rules, quantity: number, creditsEach: number): void {
    quantity = Math.min(this.maxSize - this.size, quantity);
    const queuedQuantity = this.find(rules).reduce((total, item) => total + item.quantity, 0);
    if ((quantity = Math.min(this.maxItemQuantity - queuedQuantity, quantity))) {
      if (this.items.length) {
        const firstItem = this.items[0];
        const firstItemQuantity = firstItem.quantity;
        const remainingFirstItemQuantity = Math.max(0, firstItemQuantity - 1);
        firstItem.quantity = 1;
        const items = [firstItem];
        const remainingItems = this.items.slice(1);
        items.push({
          rules,
          quantity,
          creditsEach,
          creditsSpent: 0,
          creditsSpentLeftover: 0,
          progress: 0,
        });
        if (remainingFirstItemQuantity > 0)
          items.push({
            rules: firstItem.rules,
            quantity: remainingFirstItemQuantity,
            creditsEach: firstItem.creditsEach,
            creditsSpent: 0,
            creditsSpentLeftover: 0,
            progress: 0,
          });
        items.push(...remainingItems);
        this.items = items;
        this._queuedNominalCredits += creditsEach * quantity;
        this.size += quantity;
        if (this._status === QueueStatus.Idle) this._status = QueueStatus.Active;
        this._onUpdate.dispatch(this);
      } else this.push(rules, quantity, creditsEach);
    }
  }

  pop(rules: Rules, quantity: number): void {
    this.remove(rules, quantity, false);
  }

  shift(rules: Rules, quantity: number): void {
    this.remove(rules, quantity, true);
  }

  private remove(rules: Rules, quantity: number, fromFirst: boolean): void {
    const items = this.find(rules);
    if (!items.length) throw new Error(`Can't remove non-existent item ${rules.name} from queue ` + QueueType[this.type]);
    if (items.reduce((total, item) => total + item.quantity, 0) < quantity)
      throw new Error(`Attempted to remove a quantity larger than the one in queue (${rules.name})`);
    let remainingQuantity = quantity;
    let removedCredits = 0;
    while (remainingQuantity > 0) {
      const item = fromFirst ? items.shift()! : items.pop()!;
      const removedQuantity = Math.min(item.quantity, remainingQuantity);
      removedCredits += item.creditsEach * removedQuantity;
      if (item.quantity <= remainingQuantity) {
        const isFirst = this.getFirst() === item;
        this.items.splice(this.items.indexOf(item), 1);
        if (isFirst) this._status = QueueStatus.Active;
        remainingQuantity -= item.quantity;
      } else {
        if (fromFirst && item === this.getFirst() && item.nativeFactory?.stage === NATIVE_FACTORY_STAGES) {
          item.nativeFactory = undefined;
        }
        item.quantity -= remainingQuantity;
        remainingQuantity = 0;
      }
    }
    this._queuedNominalCredits -= removedCredits;
    this.size -= quantity;
    if (quantity) {
      if (!this.size) this._status = QueueStatus.Idle;
      this._onUpdate.dispatch(this);
    }
  }

  notifyUpdated(): void {
    this._onUpdate.dispatch(this);
  }
}

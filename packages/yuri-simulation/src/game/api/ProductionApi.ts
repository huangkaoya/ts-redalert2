import type { ProductionQueueItem } from '../player/production/ProductionQueue';

export interface ProductionRule {
  name: string;
}

export type ProductionQueueDataItem<Rule extends ProductionRule = ProductionRule> = Pick<
  ProductionQueueItem<Rule>,
  'rules' | 'quantity' | 'creditsEach' | 'creditsSpent' | 'progress'
>;

export interface ProductionQueueData<Rule extends ProductionRule = ProductionRule> {
  size: number;
  maxSize: number;
  status: number;
  type: number;
  queuedNominalCredits: number;
  queuedPaidCredits: number;
  queuedRemainingCredits: number;
  items: ProductionQueueDataItem<Rule>[];
}

export interface ProductionEconomyData {
  credits: number;
  creditsGained: number;
  productionCreditsSpent: number;
  productionCreditsRefunded: number;
  repairCreditsSpent: number;
  queuedNominalCredits: number;
  queuedPaidCredits: number;
  queuedRemainingCredits: number;
}

interface ProductionQueue<Rule extends ProductionRule> {
  currentSize: number;
  maxSize: number;
  status: number;
  type: number;
  queuedNominalCredits: number;
  queuedPaidCredits: number;
  queuedRemainingCredits: number;
  getAll(): Array<ProductionQueueItem<Rule>>;
}

interface ProductionPlayer {
  credits: number;
  creditsGained: number;
  productionCreditsSpent: number;
  productionCreditsRefunded: number;
  repairCreditsSpent: number;
}

export interface ProductionContract<Rule extends ProductionRule = ProductionRule> {
  player: ProductionPlayer | undefined;
  isAvailableForProduction(rule: Rule): boolean;
  getAvailableObjects(): Rule[];
  getQueueTypeForObject(rule: Rule): number;
  getQueue(queueType: number): ProductionQueue<Rule>;
  getQueueCreditTotals(): Pick<
    ProductionEconomyData,
    'queuedNominalCredits' | 'queuedPaidCredits' | 'queuedRemainingCredits'
  >;
}

let __export_ProductionApi: typeof i;
class i<Rule extends ProductionRule = ProductionRule> {
  #production: ProductionContract<Rule>;
  #availabilitySnapshot?: { all?: Rule[]; byQueue: Map<number, Rule[]> };

  constructor(production: ProductionContract<Rule>) {
    this.#production = production;
  }

  isAvailableForProduction(rule: Rule): boolean {
    return this.#production.isAvailableForProduction(rule);
  }

  withAvailabilitySnapshot<T>(read: () => T): T {
    if (this.#availabilitySnapshot) return read();
    this.#availabilitySnapshot = { byQueue: new Map() };
    try {
      return read();
    } finally {
      this.#availabilitySnapshot = undefined;
    }
  }

  getAvailableObjects(queueType?: number): Rule[] {
    const snapshot = this.#availabilitySnapshot;
    if (!snapshot) {
      const objects = this.#production.getAvailableObjects();
      return queueType === undefined ? objects :
        objects.filter(rule => this.getQueueTypeForObject(rule) === queueType);
    }

    const objects = snapshot.all ??= this.#production.getAvailableObjects();
    if (queueType === undefined) return objects.slice();
    let queuedObjects = snapshot.byQueue.get(queueType);
    if (!queuedObjects) {
      queuedObjects = objects.filter(rule => this.getQueueTypeForObject(rule) === queueType);
      snapshot.byQueue.set(queueType, queuedObjects);
    }
    return queuedObjects.slice();
  }

  getQueueTypeForObject(rule: Rule): number {
    return this.#production.getQueueTypeForObject(rule);
  }

  getQueueData(queueType: number): ProductionQueueData<Rule> {
    const queue = this.#production.getQueue(queueType);
    return {
      size: queue.currentSize,
      maxSize: queue.maxSize,
      status: queue.status,
      type: queue.type,
      queuedNominalCredits: queue.queuedNominalCredits,
      queuedPaidCredits: queue.queuedPaidCredits,
      queuedRemainingCredits: queue.queuedRemainingCredits,
      // For a grouped item, paid credits and progress describe its current first copy; the remaining quantity is
      // still represented by creditsEach * quantity in the queue totals.
      items: queue.getAll().map((item) => ({
        rules: item.rules,
        quantity: item.quantity,
        creditsEach: item.creditsEach,
        creditsSpent: item.creditsSpent,
        progress: item.progress,
      })),
    };
  }

  getEconomyData(): ProductionEconomyData {
    const production = this.#production;
    const player = production.player;
    const queueTotals = production.getQueueCreditTotals();
    if (!player) throw new Error('Production API is disposed');
    return {
      credits: player.credits,
      creditsGained: player.creditsGained,
      productionCreditsSpent: player.productionCreditsSpent,
      productionCreditsRefunded: player.productionCreditsRefunded,
      repairCreditsSpent: player.repairCreditsSpent,
      ...queueTotals,
    };
  }
}
__export_ProductionApi = i;
export { __export_ProductionApi as ProductionApi };

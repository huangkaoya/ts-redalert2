import { CallbackTask } from '../task/system/CallbackTask';
import { Task, type TaskChildSlot, type TaskTarget } from '../task/system/Task';
import { TaskRunner } from '../task/system/TaskRunner';
import { TaskStatus } from '../task/system/TaskStatus';
import { WaitTicksTask } from '../task/system/WaitTicksTask';
import { NotifyOrder } from './interface/NotifyOrder';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyTeleport } from './interface/NotifyTeleport';
import { NotifyTick } from './interface/NotifyTick';
export interface UnitOrderTarget extends TaskTarget {
  berserkTrait?: { isActive(): boolean };
  resetGuardModeToIdle(): void;
  locomotorLiftTrait?: { isLifted(): boolean };
  unitOrderTrait: {
    currentWaypoint?: UnitOrderWaypoint;
    waypointPath?: UnitOrderWaypointPath<UnitOrderTarget>;
  };
  traits: {
    filter(selector: object): Array<{ [key: symbol]: (gameObject: UnitOrderTarget, orderType: unknown) => void }>;
  };
}

export interface UnitOrder<Target extends UnitOrderTarget> {
  orderType: unknown;
  isAllowed(): boolean;
  isValid(): boolean;
  onAdd(tasks: Task<Target>[], queued: boolean): boolean | void;
  process(): Task<Target>[] | undefined;
}

export interface UnitOrderWaypoint {
  next?: UnitOrderWaypoint;
}

export interface UnitOrderWaypointPath<Target extends UnitOrderTarget = UnitOrderTarget> {
  units: Target[];
  waypoints: UnitOrderWaypoint[];
}

export class UnitOrderTrait<Target extends UnitOrderTarget = UnitOrderTarget> {
  controlRevision = 0;
  currentWaypoint: UnitOrderWaypoint | undefined;
  gameObject: Target | undefined;
  orders: UnitOrder<Target>[] = [];
  queuedOrders = new Set<UnitOrder<Target>>();
  targetLinesConfig: unknown;
  targetLinesTask: TaskChildSlot | undefined;
  tasks: Task<Target>[] = [];
  readonly taskRunner = new TaskRunner<Target>();
  waypointPath: UnitOrderWaypointPath<Target> | undefined;

  constructor(gameObject: Target) {
    this.gameObject = gameObject;
  }

  [NotifyTick.onTick](gameObject: Target, _game: unknown): void {
    if (!gameObject.isSpawned || gameObject.locomotorLiftTrait?.isLifted()) return;
    const hadTasks = this.hasTasks();
    const activeTask = this.tasks.find((task) => !task.isCancelling());
    if (hadTasks) this.taskRunner.tick(this.tasks, gameObject);
    if (!gameObject.isSpawned) return;
    const orderCount = this.orders.length;
    if (orderCount && (!hadTasks || !activeTask)) {
      let processedOrder = false;
      let order: UnitOrder<Target> | undefined;
      while ((order = this.orders[0])) {
        if (order.isValid() && order.isAllowed()) {
          const createdTasks = order.process();
          if (createdTasks) {
            if (this.queuedOrders.has(order)) {
              this.tasks.push(new WaitTicksTask<Target>(5));
              this.tasks.push(
                new CallbackTask<Target>(() => {
                  gameObject.resetGuardModeToIdle();
                }),
              );
            }
            this.tasks.push(...createdTasks);
            if (!hadTasks) this.taskRunner.tick(this.tasks, gameObject);
          }
          processedOrder = true;
        }
        this.orders.shift();
        this.queuedOrders.delete(order);
        if (!gameObject.isSpawned) return;
        if (this.waypointPath) {
          if (this.currentWaypoint) {
            this.cleanupWaypoint(this.currentWaypoint, this.waypointPath);
            this.currentWaypoint = this.currentWaypoint.next;
          } else this.currentWaypoint = this.waypointPath.waypoints[0];
          if (!this.currentWaypoint) this.cleanupWaypointPath();
        }
        if (processedOrder) break;
      }
    }
    if (!orderCount && !hadTasks && this.waypointPath && this.currentWaypoint) {
      this.cleanupWaypoint(this.currentWaypoint, this.waypointPath);
      this.cleanupWaypointPath();
    }
    let targetLinesTask: TaskChildSlot | undefined = activeTask;
    while (targetLinesTask?.useChildTargetLines) {
      const child = targetLinesTask.children.find((candidate) => !candidate.isCancelling());
      if (!child) break;
      targetLinesTask = child;
    }
    if (this.targetLinesTask !== targetLinesTask) {
      this.targetLinesTask = targetLinesTask;
      this.targetLinesConfig = targetLinesTask?.getTargetLinesConfig(this.gameObject!);
    }
  }

  [NotifyOwnerChange.onChange](): void {
    this.clearOrders();
    this.cancelAllTasks();
  }

  [NotifyTeleport.onBeforeTeleport](_gameObject: Target, _game: unknown, teleported: boolean, warpedOut: boolean): void {
    if (teleported && !warpedOut) {
      this.clearOrders();
      this.tasks.length = 0;
    }
  }

  addOrder(order: UnitOrder<Target>, queued = false): void {
    // Native techno_player_controllable: SlaveOwner set → refuse player orders.
    // Manager AI uses addTask, not addOrder.
    if ((this.gameObject as { slaveOwner?: unknown } | undefined)?.slaveOwner) return;
    if (this.gameObject?.locomotorLiftTrait?.isLifted() || this.gameObject?.berserkTrait?.isActive()) return;
    if (order.onAdd(this.tasks, queued) !== false) {
      if (!queued) {
        this.clearOrders();
        this.tasks = this.tasks.filter((task) => task.status !== TaskStatus.NotStarted);
        this.tasks.forEach((task) => task.cancel());
      }
      this.orders.push(order);
      if (queued) this.queuedOrders.add(order);
      this.gameObject!.traits.filter(NotifyOrder).forEach((trait) => {
        trait[NotifyOrder.onPush](this.gameObject!, order.orderType);
      });
    } else this.targetLinesTask = undefined;
  }

  clearOrders(): void {
    this.orders.length = 0;
    this.queuedOrders.clear();
    if (this.currentWaypoint && this.waypointPath) this.cleanupWaypoint(this.currentWaypoint, this.waypointPath);
    this.cleanupWaypointPath();
    this.gameObject!.resetGuardModeToIdle();
  }

  unmarkNextQueuedOrder(): void {
    if (this.orders.length) this.queuedOrders.delete(this.orders[0]);
  }

  hasTasks(): boolean {
    return !!this.tasks.length;
  }

  isIdle(): boolean {
    return !this.orders.length && !this.tasks.length;
  }

  getCurrentTask(): Task<Target> | undefined {
    return this.tasks[0];
  }

  resetForLocomotorOverride(): void {
    this.clearOrders();
    this.taskRunner.interruptAll(this.tasks, this.gameObject!);
    this.targetLinesTask = undefined;
    this.targetLinesConfig = undefined;
  }

  /** Drop the old controller's orders while a compulsory physical action finishes. */
  resetForControlTransfer(): boolean {
    this.controlRevision++;
    const currentTask = this.getCurrentTask();
    const continuation = currentTask && (!currentTask.cancellable ||
      currentTask.finishCommittedMoveOnControlTransfer(this.gameObject!)) ? this.tasks.shift() : undefined;
    this.resetForLocomotorOverride();
    if (!continuation) return false;
    continuation.onControlTransfer();
    this.tasks.push(continuation);
    return true;
  }

  cancelAllTasks(except?: TaskChildSlot): void {
    for (const task of this.tasks) {
      if (task !== except) task.cancel();
    }
  }

  addTask(task: Task<Target>): void {
    this.tasks.push(task);
  }

  addTasks(...tasks: Task<Target>[]): void {
    tasks.forEach((task) => this.addTask(task));
  }

  addTaskToFront(task: Task<Target>): void {
    this.tasks.unshift(task);
  }

  addTaskNext(task: Task<Target>): void {
    this.tasks.splice(1, 0, task);
  }

  getTasks(): Task<Target>[] {
    return [...this.tasks];
  }

  dispose(): void {
    this.clearOrders();
    this.tasks.length = 0;
    this.gameObject = undefined;
  }

  cleanupWaypointPath(): void {
    if (this.waypointPath && this.gameObject) {
      const unit = this.gameObject;
      this.waypointPath.units.splice(this.waypointPath.units.indexOf(unit), 1);
      if (!this.waypointPath.units.length) {
        this.waypointPath.waypoints.forEach((waypoint) => {
          waypoint.next = undefined;
        });
        this.waypointPath.waypoints.length = 0;
      }
      this.waypointPath = undefined;
    }
    this.currentWaypoint = undefined;
  }

  cleanupWaypoint(waypoint: UnitOrderWaypoint, path: UnitOrderWaypointPath<Target>): void {
    if (
      !path.units.find(
        (unit) =>
          unit !== this.gameObject &&
          (unit.unitOrderTrait.currentWaypoint ?? unit.unitOrderTrait.waypointPath?.waypoints[0]) === waypoint,
      ) &&
      !path.waypoints.find((candidate) => candidate.next === waypoint)
    ) {
      const index = path.waypoints.indexOf(waypoint);
      if (index === -1) throw new Error('Given waypoint not found in waypoint path');
      path.waypoints.splice(index, 1);
    }
  }
}

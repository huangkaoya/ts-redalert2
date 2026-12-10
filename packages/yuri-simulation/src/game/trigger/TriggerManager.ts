import * as __dep0 from '../../data/map/tag/TagRepeatType';
import * as __dep1 from './TriggerExecutorFactory';
import * as __dep2 from './TriggerConditionFactory';
import * as __dep3 from '../../util/disposable/CompositeDisposable';
import * as __dep4 from '../../data/map/Variable';
import { TriggerEventType } from '../../data/map/trigger/TriggerEventType';
import { runtimePerformanceMonitor } from '../../util/RuntimePerformanceMonitor';
import { EventType } from '../event/EventType';
import {
  createTriggerEventIndex,
  eventsForCondition,
  getObjectLossSubject,
  isTriggerRuntimeEvent,
  shouldSkipEventDrivenTrigger,
  type TriggerEventIndex,
  type TriggerRuntimeEvent,
} from './triggerRuntimeEvents';
type Target = object;
type TriggerEvent = { type: number; triggerId: string | number; eventIndex: number; params: string[] };
type TriggerAction = { type: number; triggerId: string | number; index: number; params: string[] };
type TriggerDifficulty = 'easy' | 'medium' | 'hard';
type TriggerDefinition = {
  id: string | number;
  tag?: { id: string | number; repeatType: number };
  disabled: boolean;
  difficulties?: Record<TriggerDifficulty, boolean>;
  events: TriggerEvent[];
  actions: TriggerAction[];
  name: string;
  houseName?: string;
};
type ManagedCondition = {
  blocking: boolean;
  eventDriven: boolean;
  neededEventTypes: readonly EventType[];
  canSkipWithoutRelevantEvents(): boolean;
  setTargets(targets: Target[]): void;
  init(game: ManagerGame): void;
  check(game: ManagerGame, events: readonly TriggerRuntimeEvent[]): boolean | Target[];
  reset?(): void;
};
type ManagedExecutor = { execute(game: ManagerGame, targets: Target[]): void };
type ConditionFactory = { create(event: TriggerEvent, trigger: TriggerDefinition): ManagedCondition };
type ExecutorFactory = { create(action: TriggerAction, trigger: TriggerDefinition): ManagedExecutor };
type VariableValue = { value: boolean; clone(): VariableValue };
type TaggedTarget = {
  name: string;
  type: unknown;
  tag?: { id: string | number };
};
type TriggerInstance = {
  trigger: TriggerDefinition;
  conditions: ManagedCondition[];
  targets: Target[];
  remainingTargets: Set<Target>;
  difficultyEnabled: boolean;
  disabled: boolean;
  executionCount: number;
  finished: boolean;
  lastExecutedTick?: number;
  eventDriven: boolean;
};
type ManagerGame = {
  currentTick?: number;
  map: {
    getInitialMapObjects(): { technos: Array<{ tag?: string | number; rx: number; ry: number; name: string; type: unknown }> };
    tiles: { getByMapCoords(x: number, y: number): Target | undefined };
    getObjectsOnTile(tile: Target): TaggedTarget[];
    getCellTags(): Array<{ coords: { x: number; y: number }; tagId: string | number }>;
    getVariables(): Iterable<[string | number, VariableValue]>;
    getTriggers(): Iterable<TriggerDefinition>;
  };
  events: { subscribe(listener: (event: unknown) => void): { dispose(): void } };
  gameOpts?: { campaignDifficulty?: TriggerDifficulty };
};
type TriggerManagerConstructor = new () => TriggerManagerInstance;
type TriggerManagerInstance = {
  getDebugState(ids?: Array<string | number>): Record<string, unknown>[];
  getDebugVariables(ids?: Array<string | number>): Record<string, unknown>[];
  init(game: ManagerGame): void;
  update(game: ManagerGame): void;
  toggleLocalVariable(id: string | number, value: boolean): void;
  addTargetToTag(id: string | number, target: Target): void;
  attachTargetToTag(id: string | number, target: Target): void;
  detachTargetFromTag(id: string | number, target: Target): void;
  removeTargetFromTag(id: string | number, target: Target): void;
  dispose(): void;
};
let __export_TriggerManager: TriggerManagerConstructor;
var c: typeof __dep0, i: typeof __dep1, r: typeof __dep2, s: typeof __dep3, a: typeof __dep4, n: TriggerManagerConstructor;
(function (e) {
  c = e;
})(__dep0);
(function (e) {
  i = e;
})(__dep1);
(function (e) {
  r = e;
})(__dep2);
(function (e) {
  s = e;
})(__dep3);
(function (e) {
  a = e;
})(__dep4);
__export_TriggerManager = n = class {
  disposables: InstanceType<typeof s.CompositeDisposable>;
  triggerInstances: Map<string | number, TriggerInstance>;
  targetsByTag: Map<string | number, Target[]>;
  attachedTagByTarget: WeakMap<Target, string | number>;
  conditionFactory: ConditionFactory;
  executorFactory: ExecutorFactory;
  pendingGameEvents: TriggerRuntimeEvent[];
  private readonly activeTags = new Set<string | number>();
  private readonly deliveredEntries = new WeakMap<TriggerRuntimeEvent, ReadonlySet<TriggerInstance>>();
  globalVariables: Map<string | number, VariableValue>;
  localVariables: Map<string | number, VariableValue>;
  constructor() {
    ((this.disposables = new s.CompositeDisposable()),
      (this.triggerInstances = new Map()),
      (this.targetsByTag = new Map()),
      (this.attachedTagByTarget = new WeakMap()),
      (this.conditionFactory = new r.TriggerConditionFactory() as ConditionFactory),
      (this.executorFactory = new i.TriggerExecutorFactory() as ExecutorFactory),
      (this.pendingGameEvents = []),
      (this.globalVariables = new Map()),
      (this.localVariables = new Map()));
  }
  getDebugState(ids: Array<string | number> = []): Record<string, unknown>[] {
    const requested = new Set(ids);
    return [...this.triggerInstances.values()]
      .filter((instance) => !requested.size || requested.has(instance.trigger.id))
      .map((instance) => ({
        id: instance.trigger.id,
        name: instance.trigger.name,
        disabled: instance.disabled,
        difficultyEnabled: instance.difficultyEnabled,
        finished: instance.finished,
        executionCount: instance.executionCount,
        lastExecutedTick: instance.lastExecutedTick,
        targetCount: instance.targets.length,
      }));
  }
  getDebugVariables(ids: Array<string | number> = []): Record<string, unknown>[] {
    const requested = new Set(ids.map(String));
    return [...this.localVariables].filter(([id]) => !requested.size || requested.has(String(id)))
      .map(([id, variable]) => ({ id, value: variable.value }));
  }
  init(t: ManagerGame) {
    var i,
      e,
      r,
      s,
      a = t.map.getInitialMapObjects()['technos'];
    for (let l of a)
      if (l.tag) {
        let e = this.targetsByTag.get(l.tag);
        e || ((e = []), this.targetsByTag.set(l.tag, e));
        var n = t.map.tiles.getByMapCoords(l.rx, l.ry);
        if (!n) continue;
        // Several RA2 missions stack identical tagged infantry in one cell. Bind each
        // map entry to a distinct runtime object instead of repeatedly taking the first.
        const target = t.map.getObjectsOnTile(n).find((candidate) =>
          candidate.name === l.name &&
          candidate.type === l.type &&
          candidate.tag?.id === l.tag &&
          !e!.includes(candidate),
        );
        if (target) {
          e.push(target);
          this.attachedTagByTarget.set(target, l.tag);
        }
      }
    for (i of t.map.getCellTags()) {
      var o = t.map.tiles.getByMapCoords(i.coords.x, i.coords.y);
      if (o) {
        let e = this.targetsByTag.get(i.tagId);
        (e || ((e = []), this.targetsByTag.set(i.tagId, e)), e.push(o));
      } else console.warn(`CellTag out of bounds at (${i.coords.x}, ${i.coords.y}). Skipping.`);
    }
    for ([e, r] of t.map.getVariables()) this.localVariables.set(e, r.clone());
    for (s of t.map.getTriggers()) this.triggerInstances.set(s.id, this.createTriggerInstance(s, t));
    this.disposables.add(
      t.events.subscribe((event) => {
        if (!isTriggerRuntimeEvent(event)) return;
        if (event.type === EventType.BuildingSaleCompleting) {
          this.deliverBuildingSale(event, t);
          return;
        }
        if (this.deliverObjectEntry(event, t)) return;
        const subject = getObjectLossSubject(event);
        const tag = subject && this.attachedTagByTarget.get(subject);
        // Native Tag dispatch happens before script cleanup can detach the subject.
        // Tag::Raise_Event also rejects callbacks nested inside that same Tag.
        this.pendingGameEvents.push(tag === undefined ? event : { ...event, lossTag: this.activeTags.has(tag) ? null : tag });
      }),
    );
  }
  private deliverBuildingSale(event: TriggerRuntimeEvent, game: ManagerGame): void {
    const subject = getObjectLossSubject(event) as { isSpawned: boolean; isDestroyed: boolean } | undefined;
    if (!subject) return;

    // Sale completion calls RecordKill(NULL) before Limbo (gamemd 0x0044A1F9).
    // This raises 48 and 29 on the live attachment, without a combat-destruction event.
    const delivered = new Set<TriggerInstance>();
    for (const kind of [TriggerEventType.DestroyedByAnything, TriggerEventType.DestroyedOrCaptured]) {
      const tag = this.attachedTagByTarget.get(subject);
      if (!subject.isSpawned || subject.isDestroyed || tag === undefined || this.activeTags.has(tag)) return;
      const events = createTriggerEventIndex([...this.pendingGameEvents, { ...event, lossTag: tag }]);
      for (const instance of this.triggerInstances.values()) {
        if (instance.trigger.tag?.id !== tag || delivered.has(instance) ||
            !instance.trigger.events.some(condition => condition.type === kind)) continue;
        const previousExecutionCount = instance.executionCount;
        this.runTrigger(instance, game, events);
        if (instance.executionCount !== previousExecutionCount) delivered.add(instance);
        if (!subject.isSpawned || subject.isDestroyed || this.attachedTagByTarget.get(subject) !== tag) break;
      }
    }
  }
  private deliverObjectEntry(event: TriggerRuntimeEvent, game: ManagerGame): boolean {
    if (event.type !== EventType.EnterObject || !('target' in event) ||
        !event.target || typeof event.target !== 'object') return false;
    const tag = this.attachedTagByTarget.get(event.target);
    if (tag === undefined) return false;
    if (this.activeTags.has(tag)) return true;

    // RA2 raises EnteredBy on the building's Tag before the engineer transfers
    // ownership (0x0050135D, then 0x00501397). The entry actions can disable
    // linked loss triggers before ChangeOwner raises its own events.
    const candidates = [...this.triggerInstances.values()].filter((instance) =>
      instance.trigger.tag?.id === tag &&
      !instance.finished && instance.difficultyEnabled && !instance.disabled &&
      instance.conditions.some((condition) => condition.neededEventTypes.includes(EventType.EnterObject)),
    );
    // Compound triggers may need another discrete event in the same tick
    // (for example, building losses plus entry on the ALL02 airfield tag).
    const immediate = candidates.filter(({ conditions }) => conditions.every((condition) =>
      !condition.eventDriven || condition.neededEventTypes.includes(EventType.EnterObject),
    ));
    const eventIndex = createTriggerEventIndex([event]);
    for (const instance of immediate) this.runTrigger(instance, game, eventIndex);
    if (immediate.length === candidates.length) return true;
    if (immediate.length) this.deliveredEntries.set(event, new Set(immediate));
    return false;
  }
  createTriggerInstance(i: TriggerDefinition, r: ManagerGame): TriggerInstance {
    let s = i.tag ? this.targetsByTag.get(i.tag.id) ?? [] : [];
    const difficulty = r.gameOpts?.campaignDifficulty;
    const difficultyEnabled = !difficulty || i.difficulties?.[difficulty] !== false;
    const conditions = i.events
      .map((e) => {
        let t = this.conditionFactory.create(e, i);
        return (t.setTargets(s), t.init(r), t);
      })
      .sort((e, t) => Number(t.blocking) - Number(e.blocking));
    return {
      trigger: i,
      conditions,
      targets: s,
      remainingTargets: new Set(i.tag?.repeatType === c.TagRepeatType.OnceAll ? s : []),
      difficultyEnabled,
      disabled: i.disabled,
      executionCount: 0,
      finished: !1,
      eventDriven: conditions.some((condition) => condition.eventDriven),
    };
  }
  update(i: ManagerGame): void {
    const eventIndex = createTriggerEventIndex(this.pendingGameEvents.splice(0, this.pendingGameEvents.length));
    runtimePerformanceMonitor.increment('triggerEvents', eventIndex.size);
    // Snapshot runnable triggers before executing any actions. RA2 does not let
    // EnableTrigger make a later INI entry execute in the same scenario tick;
    // ALL02 relies on that one-tick boundary while two engineers change House
    // before their capture TeamTypes are created.
    const candidates = [...this.triggerInstances.values()]
      .filter((instance) => !instance.finished && instance.difficultyEnabled && !instance.disabled)
      // Discrete entry/capture/destroy events belong to the transaction that
      // produced the new state. Resolve them before polling state predicates
      // such as BuildingNotExists, independent of INI serialization order.
      .map((instance, index) => ({ instance, index }))
      .sort((left, right) =>
        Number(right.instance.eventDriven) - Number(left.instance.eventDriven) || left.index - right.index)
      .map(({ instance }) => instance);
    for (const instance of candidates) this.runTrigger(instance, i, eventIndex);
  }
  private runTrigger(instance: TriggerInstance, game: ManagerGame, eventIndex: TriggerEventIndex): void {
    const { trigger, conditions } = instance;
    if (this.triggerInstances.get(trigger.id) !== instance ||
        instance.finished || !instance.difficultyEnabled || instance.disabled) return;
    if (eventIndex.of(EventType.EnterObject).some((event) => this.deliveredEntries.get(event)?.has(instance))) {
      eventIndex = createTriggerEventIndex(eventIndex.all.filter((event) => !this.deliveredEntries.get(event)?.has(instance)));
    }
    if (shouldSkipEventDrivenTrigger(conditions, eventIndex)) {
      runtimePerformanceMonitor.increment('triggersSkipped');
      return;
    }
    runtimePerformanceMonitor.increment('triggersChecked');
    let matches = true;
    const matchedTargets: Target[] = [];
    for (const condition of conditions) {
      const result = condition.check(game, eventsForCondition(condition, eventIndex));
      if (typeof result === 'boolean') matches &&= result;
      else if (result.length) matchedTargets.push(...result);
      else matches = false;
      if (condition.blocking && !matches) break;
    }
    if (!matches) return;

    conditions.forEach((condition) => condition.reset?.());
    const repeatType = trigger.tag?.repeatType ?? c.TagRepeatType.OnceAny;
    let targets = instance.targets;
    if (repeatType === c.TagRepeatType.OnceAll) {
      for (const target of matchedTargets) instance.remainingTargets.delete(target);
      if (instance.remainingTargets.size) return;
      const lastTarget = matchedTargets.at(-1);
      targets = lastTarget ? [lastTarget] : [];
    }
    instance.executionCount++;
    instance.lastExecutedTick = game.currentTick;
    this.executeTagActions(trigger, targets, game);
    if (repeatType !== c.TagRepeatType.Repeat) instance.finished = true;
  }
  private executeTagActions(trigger: TriggerDefinition, targets: Target[], game: ManagerGame): void {
    const tag = trigger.tag?.id;
    if (tag === undefined) {
      this.executeActions(trigger, targets, game);
      return;
    }
    this.activeTags.add(tag);
    try {
      this.executeActions(trigger, targets, game);
    } finally {
      this.activeTags.delete(tag);
    }
  }
  executeActions(t: TriggerDefinition, i: Target[], r: ManagerGame): void {
    for (var s of t.actions) {
      let e = this.executorFactory.create(s, t);
      e.execute(r, i);
    }
  }
  setTriggerEnabled(e: string | number, t: boolean): void {
    let i = this.triggerInstances.get(e);
    if (!i) return;
    i.disabled = !t;
    if (!t || !i.finished) return;

    // Action 53 can rearm a completed one-shot trigger after that trigger was
    // disabled. Keeping `finished` set makes the later Enable Trigger action a
    // no-op. Re-enable the TriggerClass itself while retaining cumulative
    // diagnostics, and restore OnceAll's target barrier for the next
    // activation. Repeat tags (including SOV05's BuildInfantry handoff loop)
    // remain repeatable through their tag policy and do not need this branch.
    i.finished = false;
    i.conditions.forEach((condition) => condition.reset?.());
    if (i.trigger.tag?.repeatType === c.TagRepeatType.OnceAll) {
      i.remainingTargets = new Set(i.targets);
    }
  }
  forceTrigger(e: string | number, t: ManagerGame): void {
    var i = this.triggerInstances.get(e);
    if (i?.difficultyEnabled) {
      i.executionCount++;
      i.lastExecutedTick = t.currentTick;
      this.executeActions(i.trigger, i.targets, t);
    }
  }
  destroyTrigger(e: string | number): void {
    this.triggerInstances.delete(e);
  }
  destroyTag(e: string | number): void {
    let t = [];
    for (var [i, r] of this.triggerInstances) r.trigger.tag?.id === e && t.push(i);
    for (var s of t) this.destroyTrigger(s);
  }
  getGlobalVariable(e: string | number): boolean {
    return !!this.globalVariables.get(e)?.value;
  }
  toggleGlobalVariable(e: string | number, t: boolean): void {
    let i = this.globalVariables.get(e);
    void 0 === i ? this.globalVariables.set(e, new a.Variable('No name', t)) : (i.value = t);
  }
  getLocalVariable(e: string | number): boolean {
    return !!this.localVariables.get(e)?.value;
  }
  toggleLocalVariable(e: string | number, t: boolean): void {
    let i = this.localVariables.get(e);
    void 0 === i ? this.localVariables.set(e, new a.Variable('No name', t)) : (i.value = t);
  }
  addTargetToTag(id: string | number, target: Target): void {
    let targets = this.targetsByTag.get(id);
    if (!targets) {
      targets = [];
      this.targetsByTag.set(id, targets);
    }
    if (targets.includes(target)) return;
    targets.push(target);
    for (const instance of this.triggerInstances.values()) {
      if (instance.trigger.tag?.id !== id) continue;
      if (instance.targets !== targets) {
        instance.targets = targets;
        instance.conditions.forEach((condition) => condition.setTargets(targets!));
      }
      if (instance.trigger.tag?.repeatType === c.TagRepeatType.OnceAll) instance.remainingTargets.add(target);
    }
  }
  /**
   * Attaches an object's single native Tag slot. TeamClass recruitment uses
   * ObjectClass::Attach_Trigger, which replaces an older object or TeamType
   * trigger instead of leaving the object in several unrelated Tags.
   */
  attachTargetToTag(id: string | number, target: Target): void {
    const previous = this.attachedTagByTarget.get(target);
    if (previous !== undefined && previous !== id) this.removeTargetFromTag(previous, target);
    this.addTargetToTag(id, target);
    this.attachedTagByTarget.set(target, id);
  }
  detachTargetFromTag(id: string | number, target: Target): void {
    if (this.attachedTagByTarget.get(target) !== id) return;
    this.removeTargetFromTag(id, target);
    this.attachedTagByTarget.delete(target);
  }
  removeTargetFromTag(id: string | number, target: Target): void {
    const targets = this.targetsByTag.get(id);
    if (!targets) return;
    const index = targets.indexOf(target);
    if (index !== -1) targets.splice(index, 1);
    for (const instance of this.triggerInstances.values()) {
      if (instance.trigger.tag?.id === id) instance.remainingTargets.delete(target);
    }
  }
  dispose(): void {
    this.disposables.dispose();
  }
};
export { __export_TriggerManager as TriggerManager };

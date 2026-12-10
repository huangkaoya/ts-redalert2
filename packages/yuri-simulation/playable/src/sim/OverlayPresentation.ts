import { EventDispatcher } from '../util/event';
import { ObjectType } from '../engine/type/ObjectType';
import { LightingType } from '../engine/type/LightingType';
import { DeathType } from '../game/gameobject/common/DeathType';
import { HealthTrait } from '../game/gameobject/trait/HealthTrait';
import { WallTrait } from '../game/gameobject/trait/WallTrait';
import { OreOverlayTypes } from '../game/map/OreOverlayTypes';
import { BridgeOverlayTypes } from '../game/map/BridgeOverlayTypes';
import type { Rules } from '../game/rules/Rules';
import type { Art } from '../game/art/Art';
import type { PresentationTile } from './SmudgePresentation';

import { overlayPresentationTileFields as fields, validateOverlayPresentationRow as row,
  validateOverlayPresentationBootstrap as validateBootstrap, validateOverlayPresentationBatch as validateBatch } from './OverlayPresentationProtocol';
import type { OverlayPresentationRow, RejectedOverlay, OverlayPresentationBootstrap,
  OverlayPresentationBatch, OverlayPresentationSession } from './OverlayPresentationProtocol';
export { parseOverlayPresentationBootstrap, parseOverlayPresentationBatch } from './OverlayPresentationProtocol';
export type { OverlayPresentationRow, RejectedOverlay, OverlayPresentationBootstrap,
  OverlayPresentationBatch, OverlayPresentationSession } from './OverlayPresentationProtocol';
function copyRow(row: OverlayPresentationRow): OverlayPresentationRow {
  return { ...row, position: [...row.position], traitPresence: { ...row.traitPresence },
    tile: { ...row.tile, identity: { ...row.tile.identity } } };
}

/** Ordinary ore render identity. A real descriptor does not authorize functional TS simulation traits. */
export class OverlayPresentationObject {
  readonly rules;
  readonly art;
  readonly traits = { find: <T>(selector: unknown): T | undefined => {
    if (selector !== HealthTrait && selector !== WallTrait) throw new Error('Ore Overlay capability does not expose this functional trait');
    return undefined;
  }, get: (): never => { throw new Error('Ore Overlay capability does not expose functional traits'); } };
  readonly position = { worldPosition: new THREE.Vector3(),
    onPositionChange: new EventDispatcher<{ tileChanged: boolean }, OverlayPresentationObject['position']>() };
  private current: OverlayPresentationRow;
  private currentTile: PresentationTile;
  constructor(initial: OverlayPresentationRow, rules: InstanceType<typeof Rules>, art: InstanceType<typeof Art>, tile: PresentationTile) {
    if (!rules.hasObject(initial.name, ObjectType.Overlay) || !art.hasObject(initial.name, ObjectType.Overlay)) throw new Error(`Missing canonical Overlay Rules/Art: ${initial.name}`);
    this.rules = rules.getOverlay(initial.name); this.art = art.getObject(initial.name, ObjectType.Overlay);
    if (rules.getOverlayId(initial.name) !== initial.overlayId || this.rules.wall || this.rules.isRubble || this.rules.crate
      || this.rules.isARock || this.rules.isVeins || this.rules.isVeinholeMonster || this.rules.strength
      || this.art.lightingType !== LightingType.None) throw new Error(`Overlay is outside the ordinary ore capability: ${initial.name}`);
    this.apply(initial, tile);
  }
  apply(next: OverlayPresentationRow, tile: PresentationTile): void {
    row(next);
    if (this.current && (next.id !== this.id || next.name !== this.name || next.overlayId !== this.overlayId)) throw new Error('Overlay presentation identity changed');
    this.current = copyRow(next); this.currentTile = tile; this.position.worldPosition.set(...next.position);
  }
  get id(): number { return this.current.id; }
  get name(): string { return this.current.name; }
  get type(): ObjectType.Overlay { return ObjectType.Overlay; }
  get tile(): PresentationTile { return this.currentTile; }
  get inWorld(): boolean { return this.current.inWorld; }
  get overlayId(): number { return this.current.overlayId; }
  get value(): number { return this.current.value; }
  get isDestroyed(): boolean { return this.current.isDestroyed; }
  get deathType(): DeathType { return this.current.deathType; }
  get healthTrait(): undefined { return undefined; }
  get wallTrait(): undefined { return undefined; }
  getFoundation(): { width: number; height: number } { return { width: 1, height: 1 }; }
  getUiName(): string { return this.rules.uiName; }
  isTiberium(): boolean { return OreOverlayTypes.getOverlayTibType(this.overlayId) !== undefined; }
  isBridge(): boolean { return BridgeOverlayTypes.isBridge(this.overlayId); }
  isHighBridge(): boolean { return BridgeOverlayTypes.isHighBridge(this.overlayId); }
  isLowBridge(): boolean { return BridgeOverlayTypes.isLowBridge(this.overlayId); }
  isXBridge(): boolean { return BridgeOverlayTypes.isXBridge(this.overlayId); }
  isBridgePlaceholder(): boolean { return BridgeOverlayTypes.isBridgePlaceholder(this.overlayId); }
  isOverlay(): true { return true; }
  isSmudge(): false { return false; }
  isTerrain(): false { return false; }
  isProjectile(): false { return false; }
  isDebris(): false { return false; }
  isBuilding(): false { return false; }
  isInfantry(): false { return false; }
  isVehicle(): false { return false; }
  isAircraft(): false { return false; }
  isUnit(): false { return false; }
  isTechno(): false { return false; }
}

/** Source mutation stream plus internal value transport; no synthetic value dispatcher or frame-end World diff. */
export class OverlayPresentationWorld {
  readonly onObjectSpawned = new EventDispatcher<OverlayPresentationObject, OverlayPresentationWorld>();
  readonly onObjectRemoved = new EventDispatcher<OverlayPresentationObject, OverlayPresentationWorld>();
  readonly rejected: readonly RejectedOverlay[];
  readonly removals: OverlayPresentationRow[] = [];
  private readonly retained = new Map<number, OverlayPresentationObject>();
  private readonly members = new Map<number, OverlayPresentationObject>();
  private readonly tiles = new Map<string, PresentationTile>();
  private cursor: number;
  private poisoned = false;
  private disposed = false;
  tick: number;
  eventsConsumed = 0;
  stateUpdatesConsumed = 0;
  constructor(bootstrap: OverlayPresentationBootstrap, private readonly rules: InstanceType<typeof Rules>, private readonly art: InstanceType<typeof Art>) {
    validateBootstrap(bootstrap);
    this.tick = bootstrap.tick; this.cursor = bootstrap.throughSequence; this.rejected = bootstrap.rejected;
    for (const object of bootstrap.world) this.members.set(object.id, this.apply(object));
  }
  get throughSequence(): number { return this.cursor; }
  get retainedCount(): number { return this.retained.size; }
  getAllObjects(): OverlayPresentationObject[] { this.assertLive(); return [...this.members.values()]; }
  hasObjectId(id: number): boolean { this.assertLive(); return this.members.has(id); }
  getObjectById(id: number): OverlayPresentationObject {
    this.assertLive(); const object = this.members.get(id);
    if (!object) throw new Error(`Ore Overlay object with id ${id} doesn't exist`); return object;
  }
  private apply(row: OverlayPresentationRow): OverlayPresentationObject {
    const identity = row.tile.identity, key = identity.kind === 'map' ? `map:${identity.index}` : `placeholder:${identity.reference}`;
    let tile = this.tiles.get(key);
    if (tile) {
      if (tile.key !== row.tile.key) throw new Error('Overlay Tile reference changed coordinates');
      Object.assign(tile, row.tile);
    } else { tile = { ...row.tile, identity: { ...identity } }; this.tiles.set(key, tile); }
    let object = this.retained.get(row.id);
    if (object) object.apply(row, tile);
    else { object = new OverlayPresentationObject(row, this.rules, this.art, tile); this.retained.set(row.id, object); }
    return object;
  }
  consume(session: OverlayPresentationSession): void {
    this.assertLive();
    // Read/parse errors are retryable because no body or original dispatcher has been touched.
    const batch = session.overlayPresentationRead(this.cursor); validateBatch(batch);
    if (batch.fromSequence !== this.cursor || batch.tick < this.tick) throw new Error('Overlay stream cursor/tick changed');
    try {
      for (const event of batch.rows) {
        const wasMember = this.members.has(event.object.id), existing = this.retained.get(event.object.id);
        if ((event.kind === 'worldSpawned' && wasMember) || (event.kind === 'worldRemoved' && !wasMember)
          || ((event.kind === 'positionChanged' || event.kind === 'stateUpdated') && event.object.inWorld !== wasMember)) throw new Error('Overlay mutation disagrees with current membership');
        if (event.kind === 'stateUpdated') {
          if (!existing || existing.value === event.object.value) throw new Error('Overlay stateUpdated requires an actual changed value');
          const next = event.object, previousTile = existing.tile, nextTile = next.tile;
          const sameTile = fields.filter(field => field !== 'identity').every(field => previousTile[field] === nextTile[field])
            && previousTile.identity.kind === nextTile.identity.kind
            && (previousTile.identity.kind === 'map' ? nextTile.identity.kind === 'map' && previousTile.identity.index === nextTile.identity.index
              : nextTile.identity.kind === 'placeholder' && previousTile.identity.reference === nextTile.identity.reference);
          if (existing.id !== next.id || existing.name !== next.name || existing.overlayId !== next.overlayId
            || existing.inWorld !== next.inWorld || existing.isDestroyed !== next.isDestroyed || existing.deathType !== next.deathType
            || !existing.position.worldPosition.toArray().every((value, index) => value === next.position[index]) || !sameTile) {
            throw new Error('Overlay stateUpdated changed fields outside value');
          }
        }
        if (event.kind === 'worldRemoved' && event.object.isDestroyed && event.object.deathType === DeathType.Demolish) throw new Error('Ore Overlay Demolish transient effects are not connected');
        const object = this.apply(event.object);
        if (event.kind === 'worldSpawned') { this.members.set(object.id, object); this.onObjectSpawned.dispatch(this, object); }
        else if (event.kind === 'worldRemoved') {
          this.removals.push(copyRow(event.object)); this.members.delete(object.id);
          this.onObjectRemoved.dispatch(this, object);
        } else if (event.kind === 'positionChanged') object.position.onPositionChange.dispatch(object.position, { tileChanged: event.tileChanged! });
        else this.stateUpdatesConsumed++;
        this.eventsConsumed++;
      }
      session.overlayPresentationAck(batch.throughSequence);
      this.cursor = batch.throughSequence; this.tick = batch.tick;
    } catch (error) { this.poisoned = true; throw error; }
  }
  dispose(): void { this.members.clear(); this.retained.clear(); this.tiles.clear(); this.disposed = true; }
  private assertLive(): void {
    if (this.disposed) throw new Error('Overlay presentation World is disposed');
    if (this.poisoned) throw new Error('Overlay presentation consumer failed; recreate the session');
  }
}

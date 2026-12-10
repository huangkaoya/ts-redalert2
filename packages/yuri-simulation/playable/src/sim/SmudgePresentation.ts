import { EventDispatcher } from '../util/event';
import { ObjectType } from '../engine/type/ObjectType';
import type { Rules } from '../game/rules/Rules';
import type { Art } from '../game/art/Art';

export interface PresentationTile {
  key: string; rx: number; ry: number; z: number; rampType: number; placeholder: boolean;
  identity: { kind: 'map'; index: number } | { kind: 'placeholder'; reference: number };
}
export interface SmudgePresentationRow {
  id: number; name: string; objectType: 5; inWorld: boolean;
  position: [number, number, number]; tile: PresentationTile;
}
interface Envelope {
  version: 1; capability: 'smudge-world-v1'; tick: number;
  throughSequence: number; availableTileFields: string[];
}
export interface SmudgePresentationBootstrap extends Envelope { world: SmudgePresentationRow[] }
export interface SmudgePresentationBatch extends Envelope {
  fromSequence: number;
  rows: Array<{ sequence: number; tick: number; kind: 'worldSpawned' | 'worldRemoved' | 'positionChanged';
    object: SmudgePresentationRow; tileChanged?: boolean }>;
}
export interface SmudgePresentationSession {
  presentationBootstrap(): SmudgePresentationBootstrap;
  presentationRead(afterSequence: number): SmudgePresentationBatch;
  presentationAck(throughSequence: number): void;
}
const fields = ['key', 'rx', 'ry', 'z', 'rampType', 'placeholder', 'identity'];
const counter = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
function requireFact(condition: unknown, name: string): asserts condition {
  if (!condition) throw new Error(`Invalid Smudge presentation ${name}`);
}
function envelope(value: any): void {
  requireFact(value?.version === 1 && value.capability === 'smudge-world-v1', 'protocol');
  requireFact(counter(value.tick) && counter(value.throughSequence), 'tick/cursor');
  requireFact(Array.isArray(value.availableTileFields) && fields.length === value.availableTileFields.length
    && fields.every(field => value.availableTileFields.includes(field)), 'available tile facts');
}
function row(value: any): void {
  requireFact(counter(value?.id) && typeof value.name === 'string' && value.name.length > 0
    && value.objectType === ObjectType.Smudge && typeof value.inWorld === 'boolean', 'object identity');
  requireFact(Array.isArray(value.position) && value.position.length === 3
    && value.position.every(Number.isFinite), 'position');
  const tile = value.tile;
  requireFact(tile && typeof tile.key === 'string' && tile.key === `${tile.rx}_${tile.ry}`
    && [tile.rx, tile.ry, tile.z, tile.rampType].every(Number.isFinite)
    && typeof tile.placeholder === 'boolean', 'tile');
  requireFact(tile.placeholder
    ? tile.identity?.kind === 'placeholder' && counter(tile.identity.reference)
    : tile.identity?.kind === 'map' && counter(tile.identity.index), 'tile reference');
}
export function parsePresentationBootstrap(text: string): SmudgePresentationBootstrap {
  const value = JSON.parse(text); envelope(value);
  requireFact(Array.isArray(value.world), 'initial World');
  const ids = new Set<number>();
  for (const object of value.world) { row(object); requireFact(object.inWorld && !ids.has(object.id), 'initial membership'); ids.add(object.id); }
  return value;
}
export function parsePresentationBatch(text: string): SmudgePresentationBatch {
  const value = JSON.parse(text); envelope(value);
  requireFact(counter(value.fromSequence) && value.fromSequence <= value.throughSequence && Array.isArray(value.rows), 'read cursor');
  requireFact(value.rows.length === value.throughSequence - value.fromSequence, 'sequence coverage');
  for (const [index, event] of value.rows.entries()) {
    row(event.object);
    requireFact(event.sequence === value.fromSequence + index + 1 && counter(event.tick) && event.tick <= value.tick, 'event sequence/tick');
    requireFact(['worldSpawned', 'worldRemoved', 'positionChanged'].includes(event.kind), 'event kind');
    if (event.kind === 'positionChanged') requireFact(typeof event.tileChanged === 'boolean', 'position notification');
    else requireFact(event.object.inWorld === (event.kind === 'worldSpawned'), 'World mutation');
  }
  return value;
}
export function presentationCursor(value: number): bigint {
  requireFact(counter(value), 'cursor'); return BigInt(value);
}

/** Persistent render identity, with the producer's then-state applied before each real dispatcher call. */
export class SmudgePresentationObject {
  readonly rules;
  readonly art;
  readonly position = { worldPosition: new THREE.Vector3(), onPositionChange: new EventDispatcher<{ tileChanged: boolean }, SmudgePresentationObject['position']>() };
  private current: SmudgePresentationRow;
  private currentTile: PresentationTile;
  constructor(initial: SmudgePresentationRow, rules: InstanceType<typeof Rules>, art: InstanceType<typeof Art>, tile: PresentationTile) {
    if (!rules.hasObject(initial.name, ObjectType.Smudge) || !art.hasObject(initial.name, ObjectType.Smudge)) throw new Error(`Missing canonical Smudge Rules/Art: ${initial.name}`);
    this.rules = rules.getObject(initial.name, ObjectType.Smudge); this.art = art.getObject(initial.name, ObjectType.Smudge);
    this.apply(initial, tile);
  }
  apply(next: SmudgePresentationRow, tile: PresentationTile): void {
    if (this.current && (next.id !== this.id || next.name !== this.name)) throw new Error('Smudge presentation identity changed');
    this.current = next; this.currentTile = tile;
    this.position.worldPosition.set(...next.position);
  }
  get id(): number { return this.current.id; }
  get name(): string { return this.current.name; }
  get type(): ObjectType.Smudge { return ObjectType.Smudge; }
  get tile(): PresentationTile { return this.currentTile; }
  get inWorld(): boolean { return this.current.inWorld; }
  getFoundation(): { width: number; height: number } {
    const { width, height } = this.rules;
    if (width === undefined || height === undefined) throw new Error(`Missing Smudge foundation: ${this.name}`);
    return { width, height };
  }
  isSmudge(): true { return true; }
  isOverlay(): false { return false; }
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

/** Only the verified Smudge subset of simulation World. It does not invent full Game/World APIs. */
export class SmudgePresentationWorld {
  readonly onObjectSpawned = new EventDispatcher<SmudgePresentationObject, SmudgePresentationWorld>();
  readonly onObjectRemoved = new EventDispatcher<SmudgePresentationObject, SmudgePresentationWorld>();
  private readonly retained = new Map<number, SmudgePresentationObject>();
  private readonly members = new Map<number, SmudgePresentationObject>();
  private readonly tiles = new Map<string, PresentationTile>();
  private cursor: number;
  private poisoned = false;
  private disposed = false;
  tick: number;
  eventsConsumed = 0;
  constructor(bootstrap: SmudgePresentationBootstrap, private readonly rules: InstanceType<typeof Rules>, private readonly art: InstanceType<typeof Art>) {
    this.tick = bootstrap.tick; this.cursor = bootstrap.throughSequence;
    for (const object of bootstrap.world) this.members.set(object.id, this.apply(object));
  }
  get throughSequence(): number { return this.cursor; }
  getAllObjects(): SmudgePresentationObject[] { this.assertLive(); return [...this.members.values()]; }
  get retainedCount(): number { return this.retained.size; }
  private apply(row: SmudgePresentationRow): SmudgePresentationObject {
    const identity = row.tile.identity;
    const key = identity.kind === 'map' ? `map:${identity.index}` : `placeholder:${identity.reference}`;
    let tile = this.tiles.get(key);
    if (tile) {
      if (tile.key !== row.tile.key) throw new Error('Presentation Tile reference changed coordinates');
      Object.assign(tile, row.tile);
    } else { tile = { ...row.tile, identity: { ...identity } }; this.tiles.set(key, tile); }
    let object = this.retained.get(row.id);
    if (object) object.apply(row, tile);
    else { object = new SmudgePresentationObject(row, this.rules, this.art, tile); this.retained.set(row.id, object); }
    return object;
  }
  consume(session: SmudgePresentationSession): void {
    this.assertLive();
    const batch = session.presentationRead(this.cursor);
    if (batch.fromSequence !== this.cursor || batch.tick < this.tick) throw new Error('Presentation stream cursor/tick changed');
    try {
      for (const event of batch.rows) {
        const wasMember = this.members.has(event.object.id);
        if ((event.kind === 'worldSpawned' && wasMember) || (event.kind === 'worldRemoved' && !wasMember)) throw new Error('Presentation World mutation disagrees with current membership');
        const object = this.apply(event.object);
        if (event.kind === 'worldSpawned') { this.members.set(object.id, object); this.onObjectSpawned.dispatch(this, object); }
        else if (event.kind === 'worldRemoved') { this.members.delete(object.id); this.onObjectRemoved.dispatch(this, object); }
        else object.position.onPositionChange.dispatch(object.position, { tileChanged: event.tileChanged! });
        this.eventsConsumed++;
      }
      session.presentationAck(batch.throughSequence);
      this.cursor = batch.throughSequence; this.tick = batch.tick;
    } catch (error) { this.poisoned = true; throw error; }
  }
  dispose(): void { this.members.clear(); this.retained.clear(); this.tiles.clear(); this.disposed = true; }
  private assertLive(): void {
    if (this.disposed) throw new Error('Smudge presentation World is disposed');
    if (this.poisoned) throw new Error('Smudge presentation consumer failed; recreate the session');
  }
}

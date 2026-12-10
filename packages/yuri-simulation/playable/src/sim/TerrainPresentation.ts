import { EventDispatcher } from '../util/event';
import { ObjectType } from '../engine/type/ObjectType';
import { TiberiumTreeTrait } from '../game/gameobject/trait/TiberiumTreeTrait';
import type { Rules } from '../game/rules/Rules';
import type { Art } from '../game/art/Art';
import type { PresentationTile } from './SmudgePresentation';

export interface TerrainPresentationRow {
  id: number; name: string; objectType: 6; inWorld: boolean;
  position: [number, number, number]; tile: PresentationTile;
  traitPresence: { tiberiumTree: false };
}
export interface RejectedTerrain {
  id: number; name: string; objectType: 6;
  traitPresence: { tiberiumTree: boolean };
  isAnimated: boolean; spawnsTiberium: boolean; alphaImage: string | null;
  hasArt: boolean; reasons: string[];
}
interface Envelope {
  version: 1; capability: 'terrain-static-world-v1'; tick: number;
  throughSequence: number; availableTileFields: string[];
}
export interface TerrainPresentationBootstrap extends Envelope {
  world: TerrainPresentationRow[]; rejected: RejectedTerrain[];
}
export interface TerrainPresentationBatch extends Envelope {
  fromSequence: number;
  rows: Array<{ sequence: number; tick: number; kind: 'worldSpawned' | 'worldRemoved' | 'positionChanged';
    object: TerrainPresentationRow; tileChanged?: boolean }>;
}
export interface TerrainPresentationSession {
  terrainPresentationBootstrap(): TerrainPresentationBootstrap;
  terrainPresentationRead(afterSequence: number): TerrainPresentationBatch;
  terrainPresentationAck(throughSequence: number): void;
}
const fields = ['key', 'rx', 'ry', 'z', 'rampType', 'placeholder', 'identity'];
const counter = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
function requireFact(condition: unknown, name: string): asserts condition {
  if (!condition) throw new Error(`Invalid static Terrain presentation ${name}`);
}
function envelope(value: any): void {
  requireFact(value?.version === 1 && value.capability === 'terrain-static-world-v1', 'protocol');
  requireFact(counter(value.tick) && counter(value.throughSequence), 'tick/cursor');
  requireFact(Array.isArray(value.availableTileFields) && fields.length === value.availableTileFields.length
    && fields.every(field => value.availableTileFields.includes(field)), 'available tile facts');
}
function identity(value: any): void {
  requireFact(counter(value?.id) && typeof value.name === 'string' && value.name.length > 0
    && value.objectType === ObjectType.Terrain, 'object identity');
}
function row(value: any): void {
  identity(value);
  requireFact(typeof value.inWorld === 'boolean' && value.traitPresence?.tiberiumTree === false, 'static trait capability');
  requireFact(Array.isArray(value.position) && value.position.length === 3 && value.position.every(Number.isFinite), 'position');
  const tile = value.tile;
  requireFact(tile && tile.key === `${tile.rx}_${tile.ry}`
    && [tile.rx, tile.ry, tile.z, tile.rampType].every(Number.isFinite)
    && typeof tile.placeholder === 'boolean', 'tile');
  requireFact(tile.placeholder
    ? tile.identity?.kind === 'placeholder' && counter(tile.identity.reference)
    : tile.identity?.kind === 'map' && counter(tile.identity.index), 'tile reference');
}
export function parseTerrainPresentationBootstrap(text: string): TerrainPresentationBootstrap {
  const value = JSON.parse(text); envelope(value);
  requireFact(Array.isArray(value.world) && Array.isArray(value.rejected), 'initial World/capability exclusions');
  const ids = new Set<number>();
  for (const object of value.world) {
    row(object); requireFact(object.inWorld && !ids.has(object.id), 'initial membership'); ids.add(object.id);
  }
  for (const object of value.rejected) {
    identity(object);
    requireFact(!ids.has(object.id), 'duplicate capability identity'); ids.add(object.id);
    requireFact(typeof object.traitPresence?.tiberiumTree === 'boolean'
      && typeof object.isAnimated === 'boolean' && typeof object.spawnsTiberium === 'boolean'
      && typeof object.hasArt === 'boolean' && (object.alphaImage === null || typeof object.alphaImage === 'string'), 'excluded object facts');
    requireFact(Array.isArray(object.reasons) && object.reasons.length > 0
      && object.reasons.every((reason: unknown) => typeof reason === 'string' && reason.length > 0), 'exclusion reasons');
    const reasons = [
      ...(object.traitPresence.tiberiumTree ? ['tiberium-tree'] : []),
      ...(object.isAnimated ? ['is-animated'] : []),
      ...(object.spawnsTiberium ? ['spawns-tiberium'] : []),
      ...(object.alphaImage ? ['alpha-image'] : []),
      ...(!object.hasArt ? ['missing-art'] : []),
    ];
    requireFact(reasons.length === object.reasons.length
      && reasons.every((reason, index) => reason === object.reasons[index]), 'exclusion reasons disagree with facts');
  }
  return value;
}
export function parseTerrainPresentationBatch(text: string): TerrainPresentationBatch {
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

/** Only a source-proven ordinary Terrain. Trait queries outside this capability stop. */
export class TerrainPresentationObject {
  readonly rules;
  readonly art;
  readonly traits = { find: <T>(constructor: unknown): T | undefined => {
    if (constructor !== TiberiumTreeTrait) throw new Error('Static Terrain capability does not expose this trait');
    if (this.current.traitPresence.tiberiumTree !== false) throw new Error('Static Terrain requires actual TiberiumTreeTrait absence');
    return undefined;
  } };
  readonly position = { worldPosition: new THREE.Vector3(), onPositionChange: new EventDispatcher<{ tileChanged: boolean }, TerrainPresentationObject['position']>() };
  private current: TerrainPresentationRow;
  private currentTile: PresentationTile;
  constructor(initial: TerrainPresentationRow, rules: InstanceType<typeof Rules>, art: InstanceType<typeof Art>, tile: PresentationTile) {
    if (!rules.hasObject(initial.name, ObjectType.Terrain) || !art.hasObject(initial.name, ObjectType.Terrain)) throw new Error(`Missing canonical Terrain Rules/Art: ${initial.name}`);
    this.rules = rules.getObject(initial.name, ObjectType.Terrain); this.art = art.getObject(initial.name, ObjectType.Terrain);
    if (this.rules.isAnimated || this.rules.spawnsTiberium || this.rules.alphaImage) throw new Error(`Terrain is outside the ordinary static capability: ${initial.name}`);
    this.apply(initial, tile);
  }
  apply(next: TerrainPresentationRow, tile: PresentationTile): void {
    if (next.traitPresence.tiberiumTree !== false) throw new Error('Terrain trait capability changed');
    if (this.current && (next.id !== this.id || next.name !== this.name)) throw new Error('Terrain presentation identity changed');
    this.current = next; this.currentTile = tile; this.position.worldPosition.set(...next.position);
  }
  get id(): number { return this.current.id; }
  get name(): string { return this.current.name; }
  get type(): ObjectType.Terrain { return ObjectType.Terrain; }
  get tile(): PresentationTile { return this.currentTile; }
  get inWorld(): boolean { return this.current.inWorld; }
  // Original GameObject.getFoundation: ordinary Terrain inherits the 1x1 foundation.
  getFoundation(): { width: number; height: number } { return { width: 1, height: 1 }; }
  isTerrain(): true { return true; }
  isSmudge(): false { return false; }
  isOverlay(): false { return false; }
  isProjectile(): false { return false; }
  isDebris(): false { return false; }
  isBuilding(): false { return false; }
  isInfantry(): false { return false; }
  isVehicle(): false { return false; }
  isAircraft(): false { return false; }
  isUnit(): false { return false; }
  isTechno(): false { return false; }
}

/** Bounded World with persistent body/position/tile identities and original dispatchers. */
export class TerrainPresentationWorld {
  readonly onObjectSpawned = new EventDispatcher<TerrainPresentationObject, TerrainPresentationWorld>();
  readonly onObjectRemoved = new EventDispatcher<TerrainPresentationObject, TerrainPresentationWorld>();
  readonly rejected: readonly RejectedTerrain[];
  readonly removals: TerrainPresentationRow[] = [];
  private readonly retained = new Map<number, TerrainPresentationObject>();
  private readonly members = new Map<number, TerrainPresentationObject>();
  private readonly tiles = new Map<string, PresentationTile>();
  private cursor: number;
  private poisoned = false;
  private disposed = false;
  tick: number;
  eventsConsumed = 0;
  constructor(bootstrap: TerrainPresentationBootstrap, private readonly rules: InstanceType<typeof Rules>, private readonly art: InstanceType<typeof Art>) {
    this.tick = bootstrap.tick; this.cursor = bootstrap.throughSequence; this.rejected = bootstrap.rejected;
    for (const object of bootstrap.world) this.members.set(object.id, this.apply(object));
  }
  get throughSequence(): number { return this.cursor; }
  get retainedCount(): number { return this.retained.size; }
  getAllObjects(): TerrainPresentationObject[] { this.assertLive(); return [...this.members.values()]; }
  private apply(row: TerrainPresentationRow): TerrainPresentationObject {
    const identity = row.tile.identity;
    const key = identity.kind === 'map' ? `map:${identity.index}` : `placeholder:${identity.reference}`;
    let tile = this.tiles.get(key);
    if (tile) {
      if (tile.key !== row.tile.key) throw new Error('Terrain Tile reference changed coordinates');
      Object.assign(tile, row.tile);
    } else { tile = { ...row.tile, identity: { ...identity } }; this.tiles.set(key, tile); }
    let object = this.retained.get(row.id);
    if (object) object.apply(row, tile);
    else { object = new TerrainPresentationObject(row, this.rules, this.art, tile); this.retained.set(row.id, object); }
    return object;
  }
  consume(session: TerrainPresentationSession): void {
    this.assertLive();
    const batch = session.terrainPresentationRead(this.cursor);
    if (batch.fromSequence !== this.cursor || batch.tick < this.tick) throw new Error('Terrain stream cursor/tick changed');
    try {
      for (const event of batch.rows) {
        const wasMember = this.members.has(event.object.id);
        if ((event.kind === 'worldSpawned' && wasMember) || (event.kind === 'worldRemoved' && !wasMember)) throw new Error('Terrain World mutation disagrees with current membership');
        const object = this.apply(event.object);
        if (event.kind === 'worldSpawned') { this.members.set(object.id, object); this.onObjectSpawned.dispatch(this, object); }
        else if (event.kind === 'worldRemoved') {
          this.removals.push({ ...event.object, position: [...event.object.position],
            traitPresence: { ...event.object.traitPresence }, tile: { ...event.object.tile, identity: { ...event.object.tile.identity } } });
          this.members.delete(object.id); this.onObjectRemoved.dispatch(this, object);
        }
        else object.position.onPositionChange.dispatch(object.position, { tileChanged: event.tileChanged! });
        this.eventsConsumed++;
      }
      session.terrainPresentationAck(batch.throughSequence);
      this.cursor = batch.throughSequence; this.tick = batch.tick;
    } catch (error) { this.poisoned = true; throw error; }
  }
  dispose(): void { this.members.clear(); this.retained.clear(); this.tiles.clear(); this.disposed = true; }
  private assertLive(): void {
    if (this.disposed) throw new Error('Terrain presentation World is disposed');
    if (this.poisoned) throw new Error('Terrain presentation consumer failed; recreate the session');
  }
}

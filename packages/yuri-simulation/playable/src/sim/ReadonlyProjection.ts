import { Color } from '../util/Color';

export interface ProjectionPlayer {
  index: number; name: string; hash: number; country: string | null;
  observer: boolean; neutral: boolean; defeated: boolean; credits: number;
  power: [number, number, boolean] | null; radarDisabled: boolean | null; traits: number;
  color: { name: string; rgb: [number, number, number]; hex: number; hexString: string };
  startLocation: number | null;
}
export interface ProjectionTile {
  key: string; placeholder: boolean; rx: number; ry: number; dx: number; dy: number; z: number;
  tileNum:number;subTile:number;terrainType: number; landType: number; onBridgeLandType: number | null; rampType: number; occluded: boolean;
}
export interface ProjectionObject {
  id: number; name: string; objectType: number; inWorld: boolean; position: [number, number, number];
  tile: string; owner: number | null; direction: number | null; turretFacing: number | null;
  hitPoints: number | null; maxHitPoints: number | null; health: number | null;
}
export interface ProjectionModeResourceIdentity {
  modeCatalog: number;
  modeIniReads: Array<[name: string, crc32: number]>;
  modeId: number;
  modeOverride: string;
  mixinCount: number;
}
export type ProjectionResources = {
  version: 1; algorithm: 'crc32'; theater: 'temperate'; map: number; iniMix: number; isotempMix: number;
  temperatMix:number|null;temMix:number|null;archives:Array<{name:'isotemp.mix'|'temperat.mix'|'tem.mix';crc32:number}>;
  baseRules: number; baseArt: number; limits: string;
} & (ProjectionModeResourceIdentity | {
  modeCatalog?: never; modeIniReads?: never; modeId?: never; modeOverride?: never; mixinCount?: never;
});
export interface ReadonlyProjection {
  version: 1; kind: 'a-readonly'; tick: number; gameStatus: number; currentTime: number;
  hash: number; lastRandom: number | null; nextObjectId: number; unported: string | null;
  resources: ProjectionResources;
  players: ProjectionPlayer[]; tiles: ProjectionTile[]; objects: ProjectionObject[]; world: number[];
  mapBounds: { fullSize: { width: number; height: number }; localSize: { x: number; y: number; width: number; height: number } };
  availableTileFields: string[]; availableObjectFields: string[]; unsupported: string[];
}

const tileFields = ['key','placeholder','rx','ry','dx','dy','z','tileNum','subTile','terrainType','landType','onBridgeLandType','rampType','occluded'];
const objectFields = ['id', 'name', 'objectType', 'inWorld', 'position', 'tile', 'owner', 'direction', 'turretFacing', 'hitPoints', 'maxHitPoints', 'health'];
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const integer = (value: unknown): value is number => Number.isSafeInteger(value);
const optionalNumber = (value: unknown) => value === null || finite(value);
const requireValue = (valid: boolean, message: string): void => { if (!valid) throw new Error(`Invalid A projection: ${message}`); };
const modeIdentityFields = ['modeCatalog','modeIniReads','modeId','modeOverride','mixinCount'] as const;
const crc32 = (value: unknown): value is number => integer(value) && value >= 0 && value <= 0xffffffff;

function validateResources(resources: ProjectionResources): void {
  requireValue(resources?.version === 1 && resources.algorithm === 'crc32' && resources.theater === 'temperate'
    && ['map', 'iniMix', 'isotempMix', 'baseRules', 'baseArt'].every(key => integer(resources[key]))
    && optionalNumber(resources.temperatMix) && optionalNumber(resources.temMix)
    && Array.isArray(resources.archives) && resources.archives.length === 1 + (resources.temperatMix===null?0:1) + (resources.temMix===null?0:1)
    && resources.archives.every((archive,index)=>{const expected=[['isotemp.mix',resources.isotempMix],...(resources.temperatMix===null?[]:[['temperat.mix',resources.temperatMix]]),...(resources.temMix===null?[]:[['tem.mix',resources.temMix]])][index];return archive?.name===expected[0]&&archive.crc32===expected[1];})
    && typeof resources.limits === 'string', 'resource input identity');
  const supplied=modeIdentityFields.map(field=>Object.prototype.hasOwnProperty.call(resources,field));
  if (!supplied.some(Boolean)) return; // Legacy modules exported none of the mode identity group.
  requireValue(supplied.every(Boolean), 'incomplete mode resource identity');
  const {modeCatalog,modeIniReads,modeId,modeOverride,mixinCount}=resources;
  const reads=new Map<string,number>();
  requireValue(crc32(modeCatalog) && integer(modeId) && modeId >= 0
    && typeof modeOverride === 'string' && modeOverride.length > 0
    && integer(mixinCount) && mixinCount >= 0 && Array.isArray(modeIniReads)
    && modeIniReads.length >= 1 + mixinCount
    && modeIniReads.every(read=>{
      if (!Array.isArray(read) || read.length!==2 || typeof read[0]!=='string' || !read[0].length || !crc32(read[1])) return false;
      const previous=reads.get(read[0]);
      if (previous!==undefined && previous!==read[1]) return false;
      reads.set(read[0],read[1]);return true;
    }) && reads.has(modeOverride), 'mode resource identity facts');
}

/** A separate protocol, deliberately unable to satisfy the complete WorldViewGame interface. */
export function parseReadonlyProjection(text: string): ReadonlyProjection {
  const frame = JSON.parse(text);
  requireValue(frame?.version === 1 && frame?.kind === 'a-readonly', 'unsupported version/kind');
  requireValue(integer(frame.tick) && frame.tick >= 0 && integer(frame.hash) && integer(frame.nextObjectId)
    && finite(frame.currentTime) && integer(frame.gameStatus) && optionalNumber(frame.lastRandom)
    && (frame.unported === null || typeof frame.unported === 'string'), 'frame facts');
  requireValue(Array.isArray(frame.players) && Array.isArray(frame.tiles) && Array.isArray(frame.objects)
    && Array.isArray(frame.world) && Array.isArray(frame.unsupported)
    && JSON.stringify(frame.availableTileFields) === JSON.stringify(tileFields)
    && JSON.stringify(frame.availableObjectFields) === JSON.stringify(objectFields), 'collections/capabilities');
  validateResources(frame.resources);
  for (const [index, player] of frame.players.entries()) {
    requireValue(player.index === index && typeof player.name === 'string' && integer(player.hash)
      && (player.country === null || typeof player.country === 'string')
      && ['observer','neutral','defeated'].every(key => typeof player[key] === 'boolean')
      && finite(player.credits) && (player.radarDisabled === null || typeof player.radarDisabled === 'boolean')
      && integer(player.traits) && (player.startLocation === null || integer(player.startLocation)), `player ${index}`);
    requireValue(player.power === null || (Array.isArray(player.power) && player.power.length === 3
      && finite(player.power[0]) && finite(player.power[1]) && typeof player.power[2] === 'boolean'), `player power ${index}`);
    const color = player.color;
    requireValue(typeof color?.name === 'string' && Array.isArray(color.rgb) && color.rgb.length === 3 && color.rgb.every(finite)
      && finite(color.hex) && typeof color.hexString === 'string', `player color ${index}`);
    const actual = Color.fromRgb(...color.rgb as [number,number,number]);
    requireValue(actual.asHex() === color.hex && actual.asHexString() === color.hexString, `player color getters ${index}`);
  }
  const tileKeys = new Set<string>();
  for (const tile of frame.tiles) {
    requireValue(typeof tile.key === 'string' && !tileKeys.has(tile.key) && typeof tile.placeholder === 'boolean'
      && ['rx','ry','dx','dy','z','tileNum','subTile','terrainType','landType','rampType'].every(key => finite(tile[key]))
      && optionalNumber(tile.onBridgeLandType) && typeof tile.occluded === 'boolean', 'tile facts/identity');
    tileKeys.add(tile.key);
  }
  const objects = new Map<number, ProjectionObject>();
  for (const object of frame.objects) {
    requireValue(integer(object.id) && !objects.has(object.id) && typeof object.name === 'string'
      && integer(object.objectType) && object.objectType >= 0 && object.objectType <= 11 && typeof object.inWorld === 'boolean'
      && Array.isArray(object.position) && object.position.length === 3 && object.position.every(finite)
      && tileKeys.has(object.tile) && (object.owner === null || (integer(object.owner) && object.owner >= 0 && object.owner < frame.players.length))
      && ['direction','turretFacing','hitPoints','maxHitPoints','health'].every(key => optionalNumber(object[key])), `object ${object.id}`);
    objects.set(object.id,object);
  }
  const worldIds = new Set<number>();
  for (const id of frame.world) {
    requireValue(!worldIds.has(id) && objects.get(id)?.inWorld === true, `World member ${id}`); worldIds.add(id);
  }
  requireValue([...objects.values()].every(object => object.inWorld === worldIds.has(object.id)), 'World membership completeness');
  requireValue(finite(frame.mapBounds?.fullSize?.width) && finite(frame.mapBounds.fullSize.height)
    && ['x','y','width','height'].every(key => finite(frame.mapBounds.localSize?.[key])), 'map bounds');
  return frame;
}

function resourceIdentity(resources: ProjectionResources): string {
  validateResources(resources);
  const mode=resources.modeCatalog===undefined?null:[resources.modeCatalog,resources.modeIniReads,resources.modeId,resources.modeOverride,resources.mixinCount];
  return JSON.stringify([resources.version,resources.algorithm,resources.theater,resources.map,resources.iniMix,resources.isotempMix,resources.temperatMix,resources.temMix,resources.baseRules,resources.baseArt,resources.archives.map(archive=>[archive.name,archive.crc32]),resources.limits,mode]);
}

function immutable<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(immutable); Object.freeze(value);
  }
  return value;
}

export class ProjectionPlayerView {
  readonly color: Readonly<Color>;
  constructor(readonly id: number, private readonly registry: ReadonlyProjectionRegistry, color: ProjectionPlayer['color']) {
    this.color = Object.freeze(Color.fromRgb(...color.rgb)); Object.freeze(this);
  }
  get name(): string { return this.read('name'); }
  get startLocation(): number | undefined { const value=this.read('startLocation'); return value === null ? undefined : value; }
  get isObserver(): boolean { return this.read('observer'); }
  get isNeutral(): boolean { return this.read('neutral'); }
  get defeated(): boolean { return this.read('defeated'); }
  read<Key extends keyof ProjectionPlayer>(field: Key): ProjectionPlayer[Key] {
    const row=this.registry.currentPlayer(this.id);
    if(!Object.prototype.hasOwnProperty.call(row,field)) throw new Error(`A projection player ${this.id}: field ${String(field)} is not connected`);
    return row[field];
  }
}

export class ProjectionTileView {
  constructor(readonly key: string, private readonly registry: ReadonlyProjectionRegistry) { Object.freeze(this); }
  get rx(): number { return this.read('rx'); }
  get ry(): number { return this.read('ry'); }
  get z(): number { return this.read('z'); }
  read<Key extends keyof ProjectionTile>(field: Key): ProjectionTile[Key] {
    const row=this.registry.currentTile(this.key);
    if(!tileFields.includes(String(field)) || !Object.prototype.hasOwnProperty.call(row,field)) throw new Error(`A projection tile ${this.key}: field ${String(field)} is not connected`);
    return row[field];
  }
  /** Absence of this getter in the protocol cannot be treated as a false value. */
  requireFields(consumer: string, fields: string[]): void {
    for (const field of fields) if (!tileFields.includes(field)) throw new Error(`${consumer} tile ${this.key}: A projection field ${field} is not connected`);
    this.registry.currentTile(this.key);
  }
  get tileNum(): number { return this.read('tileNum'); }
  get subTile(): number { return this.read('subTile'); }
  get occluded(): boolean { return this.read('occluded'); }
}

export class ProjectionObjectView {
  readonly position: { readonly x: number; readonly y: number; readonly z: number };
  constructor(readonly id: number, private readonly registry: ReadonlyProjectionRegistry) {
    const self = this;
    this.position = Object.freeze({ get x() { return self.read('position')[0]; }, get y() { return self.read('position')[1]; }, get z() { return self.read('position')[2]; } });
    Object.freeze(this);
  }
  read<Key extends keyof ProjectionObject>(field: Key): ProjectionObject[Key] {
    const row = this.registry.currentObject(this.id);
    if (!row) throw new Error(`A projection object ${this.id} has no current World/limbo state; terminal lifecycle is not exported`);
    if(!objectFields.includes(String(field)) || !Object.prototype.hasOwnProperty.call(row,field)) throw new Error(`A projection object ${this.id}: field ${String(field)} is not connected`);
    return row[field];
  }
  get name(): string { return this.read('name'); }
  get owner(): ProjectionPlayerView | undefined { const id=this.read('owner'); return id === null ? undefined : this.registry.getPlayer(id); }
  get tile(): ProjectionTileView { return this.registry.getTile(this.read('tile')); }
  requireFields(consumer: string, fields: string[]): void {
    for (const field of fields) if (!objectFields.includes(field)) throw new Error(`${consumer} object ${this.id}: A projection field ${field} is not connected`);
    for (const field of fields) {
      const value=this.read(field as keyof ProjectionObject);
      if (value === null && ['direction','hitPoints','maxHitPoints','health'].includes(field)) throw new Error(`${consumer} object ${this.id}: A projection field ${field} has no connected holder`);
    }
  }
}

/** Session-owned identity registry. State polling never invents simulation or UI events. */
export class ReadonlyProjectionRegistry {
  private readonly players = new Map<number,ProjectionPlayerView>();
  private readonly tiles = new Map<string,ProjectionTileView>();
  private readonly objects = new Map<number,ProjectionObjectView>();
  private current?: ReadonlyProjection;
  private rows = new Map<number,ProjectionObject>();
  private playerRows = new Map<number,ProjectionPlayer>();
  private tileRows = new Map<string,ProjectionTile>();
  private objectTypes = new Map<number,number>();
  private live = true;
  private worldObjects: readonly ProjectionObjectView[] = Object.freeze([]);
  apply(frame: ReadonlyProjection): void {
    this.assertLive();
    // Validate even callers supplying a parsed-looking object. Nothing mutates until all checks succeed.
    frame = parseReadonlyProjection(JSON.stringify(frame));
    if (this.current) {
      requireValue(frame.tick >= this.current.tick, 'registry cannot move backwards');
      requireValue(resourceIdentity(frame.resources) === resourceIdentity(this.current.resources), 'session resource identity changed');
      requireValue(frame.players.length === this.current.players.length && frame.players.every((player,index) => {
        const previous=this.current!.players[index];
        return player.name === previous.name && player.startLocation === previous.startLocation && JSON.stringify(player.color) === JSON.stringify(previous.color);
      }), 'resolved Player identity changed');
      for (const object of frame.objects) {
        const previous=this.objectTypes.get(object.id);
        requireValue(previous === undefined || previous === object.objectType, `ObjectType changed for ${object.id}`);
      }
    }
    immutable(frame);
    for (const player of frame.players) {
      if (!this.players.has(player.index)) this.players.set(player.index,new ProjectionPlayerView(player.index,this,player.color));
    }
    for (const tile of frame.tiles) {
      if (!this.tiles.has(tile.key)) this.tiles.set(tile.key,new ProjectionTileView(tile.key,this));
    }
    for (const object of frame.objects) {
      if (!this.objects.has(object.id)) this.objects.set(object.id,new ProjectionObjectView(object.id,this));
      this.objectTypes.set(object.id,object.objectType);
    }
    this.rows=new Map(frame.objects.map(object=>[object.id,object]));
    this.playerRows=new Map(frame.players.map(player=>[player.index,player]));
    this.tileRows=new Map(frame.tiles.map(tile=>[tile.key,tile])); this.current=frame;
    this.worldObjects=Object.freeze(frame.world.map(id=>this.objects.get(id)!));
  }
  get frame(): ReadonlyProjection { this.assertLive(); if (!this.current) throw new Error('A projection registry has not received a frame'); return this.current; }
  get world(): readonly ProjectionObjectView[] { this.assertLive(); return this.worldObjects; }
  getPlayer(id: number): ProjectionPlayerView { this.assertLive(); const player=this.players.get(id); if(!player) throw new Error(`Missing A projection player ${id}`); return player; }
  getTile(key: string): ProjectionTileView { this.assertLive(); const tile=this.tiles.get(key); if(!tile) throw new Error(`Missing A projection tile ${key}`); return tile; }
  getObject(id: number): ProjectionObjectView { this.assertLive(); const object=this.objects.get(id); if(!object) throw new Error(`Missing A projection object ${id}`); return object; }
  currentPlayer(id: number): ProjectionPlayer { this.assertLive(); const row=this.playerRows.get(id); if(!row) throw new Error(`Missing A projection player ${id}`); return row; }
  currentTile(key: string): ProjectionTile { this.assertLive(); const row=this.tileRows.get(key); if(!row) throw new Error(`A projection tile ${key} is absent from the current frame`); return row; }
  currentObject(id: number): ProjectionObject | undefined { this.assertLive(); return this.rows.get(id); }
  assertResourceIdentity(expected: ReadonlyProjection['resources']): void {
    if (resourceIdentity(expected) !== resourceIdentity(this.frame.resources)) throw new Error('A projection resource inputs do not match this session');
  }
  requireWorldView(): never { throw new Error('WorldView requires trait/lifecycle/event/shroud/radiation/lighting contracts not present in A projection'); }
  dispose(): void { this.live=false; this.players.clear(); this.tiles.clear(); this.objects.clear(); this.rows.clear(); this.playerRows.clear(); this.tileRows.clear(); this.objectTypes.clear(); this.current=undefined; this.worldObjects=Object.freeze([]); }
  private assertLive(): void { if(!this.live) throw new Error('A projection registry has been disposed'); }
}

import { ObjectType } from '../engine/type/ObjectType';
import { LightingType } from '../engine/type/LightingType';
import { DeathType } from '../game/gameobject/common/DeathType';
import { OreOverlayTypes } from '../game/map/OreOverlayTypes';
import { BridgeOverlayTypes } from '../game/map/BridgeOverlayTypes';
import type { PresentationTile } from './SmudgePresentation';

export interface OverlayPresentationRow {
  id: number; name: string; objectType: 4; inWorld: boolean;
  position: [number, number, number]; tile: PresentationTile;
  overlayId: number; value: number; isDestroyed: boolean; deathType: DeathType;
  traitPresence: { tiberium: true; health: false; wall: false };
}
export interface RejectedOverlay {
  id: number; name: string; objectType: 4; overlayId: number;
  traitPresence: { tiberium: boolean; health: boolean; wall: boolean };
  rules: { wall: boolean; isRubble: boolean; crate: boolean; isARock: boolean;
    isVeins: boolean; isVeinholeMonster: boolean; tiberium: boolean; strength: number };
  art: { lightingType: number; paletteType: number };
  hasArt: boolean; reasons: string[];
}
interface Envelope {
  version: 1; capability: 'overlay-ore-world-v1'; tick: number;
  throughSequence: number; availableTileFields: string[];
}
export interface OverlayPresentationBootstrap extends Envelope {
  world: OverlayPresentationRow[]; rejected: RejectedOverlay[];
}
export interface OverlayPresentationBatch extends Envelope {
  fromSequence: number;
  rows: Array<{ sequence: number; tick: number;
    kind: 'worldSpawned' | 'worldRemoved' | 'positionChanged' | 'stateUpdated';
    object: OverlayPresentationRow; tileChanged?: boolean }>;
}
export interface OverlayPresentationSession {
  overlayPresentationBootstrap(): OverlayPresentationBootstrap;
  overlayPresentationRead(afterSequence: number): OverlayPresentationBatch;
  overlayPresentationAck(throughSequence: number): void;
}
const fields = ['key', 'rx', 'ry', 'z', 'rampType', 'placeholder', 'identity'];
const counter = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;
function requireFact(condition: unknown, fact: string): asserts condition {
  if (!condition) throw new Error(`Invalid ore Overlay presentation ${fact}`);
}
function envelope(value: any): void {
  requireFact(value?.version === 1 && value.capability === 'overlay-ore-world-v1', 'protocol');
  requireFact(counter(value.tick) && counter(value.throughSequence), 'tick/cursor');
  requireFact(Array.isArray(value.availableTileFields) && fields.length === value.availableTileFields.length
    && fields.every(field => value.availableTileFields.includes(field)), 'available tile facts');
}
function identity(value: any): void {
  requireFact(counter(value?.id) && typeof value.name === 'string' && value.name.length > 0
    && value.objectType === ObjectType.Overlay && counter(value.overlayId), 'object identity');
}
function row(value: any): void {
  identity(value);
  requireFact(typeof value.inWorld === 'boolean' && typeof value.isDestroyed === 'boolean'
    && Number.isInteger(value.deathType) && value.deathType >= DeathType.None && value.deathType <= DeathType.Sink, 'lifecycle fields');
  requireFact(value.traitPresence?.tiberium === true && value.traitPresence.health === false
    && value.traitPresence.wall === false, 'actual descriptor facts');
  requireFact(OreOverlayTypes.getOverlayTibType(value.overlayId) !== undefined
    && !BridgeOverlayTypes.isBridge(value.overlayId) && !BridgeOverlayTypes.isBridgePlaceholder(value.overlayId), 'numeric ordinary ore');
  requireFact(Number.isInteger(value.value) && value.value >= -1 && value.value <= 11, 'value');
  requireFact(Array.isArray(value.position) && value.position.length === 3 && value.position.every(Number.isFinite), 'position');
  const tile = value.tile;
  requireFact(tile && tile.key === `${tile.rx}_${tile.ry}`
    && [tile.rx, tile.ry, tile.z, tile.rampType].every(Number.isFinite) && typeof tile.placeholder === 'boolean', 'tile');
  requireFact(tile.placeholder
    ? tile.identity?.kind === 'placeholder' && counter(tile.identity.reference)
    : tile.identity?.kind === 'map' && counter(tile.identity.index), 'tile reference');
}
function validateBootstrap(value: any): void {
  envelope(value);
  requireFact(Array.isArray(value.world) && Array.isArray(value.rejected), 'initial World/capability exclusions');
  const ids = new Set<number>();
  for (const object of value.world) {
    row(object); requireFact(object.inWorld && object.value >= 0 && !ids.has(object.id), 'initial membership/value'); ids.add(object.id);
  }
  for (const object of value.rejected) {
    identity(object); requireFact(!ids.has(object.id), 'duplicate capability identity'); ids.add(object.id);
    const presence = object.traitPresence, rules = object.rules, art = object.art;
    requireFact(presence && ['tiberium', 'health', 'wall'].every(key => typeof presence[key] === 'boolean')
      && rules && ['wall', 'isRubble', 'crate', 'isARock', 'isVeins', 'isVeinholeMonster', 'tiberium'].every(key => typeof rules[key] === 'boolean')
      && Number.isFinite(rules.strength) && art && Number.isFinite(art.lightingType) && Number.isFinite(art.paletteType)
      && typeof object.hasArt === 'boolean', 'excluded object facts');
    const reasons = [
      ...(OreOverlayTypes.getOverlayTibType(object.overlayId) === undefined ? ['not-numeric-tiberium'] : []),
      ...(BridgeOverlayTypes.isBridge(object.overlayId) || BridgeOverlayTypes.isBridgePlaceholder(object.overlayId) ? ['bridge'] : []),
      ...(rules.wall ? ['wall'] : []), ...(rules.isRubble ? ['is-rubble'] : []), ...(rules.crate ? ['crate'] : []),
      ...(rules.isARock ? ['is-a-rock'] : []), ...(rules.isVeins ? ['is-veins'] : []), ...(rules.isVeinholeMonster ? ['is-veinhole-monster'] : []),
      ...(!presence.tiberium ? ['missing-tiberium-trait'] : []), ...(presence.wall ? ['wall-trait'] : []), ...(presence.health ? ['health-trait'] : []),
      ...(!object.hasArt ? ['missing-art'] : []), ...(art.lightingType !== LightingType.None ? ['lighting-not-none'] : []),
    ];
    requireFact(Array.isArray(object.reasons) && reasons.length > 0 && reasons.length === object.reasons.length
      && reasons.every((reason, index) => reason === object.reasons[index]), 'exclusion reasons disagree with facts');
  }
}
function validateBatch(value: any): void {
  envelope(value);
  requireFact(counter(value.fromSequence) && value.fromSequence <= value.throughSequence && Array.isArray(value.rows), 'read cursor');
  requireFact(value.rows.length === value.throughSequence - value.fromSequence, 'sequence coverage');
  let previousTick = 0;
  for (const [index, event] of value.rows.entries()) {
    row(event.object);
    requireFact(event.sequence === value.fromSequence + index + 1 && counter(event.tick)
      && event.tick >= previousTick && event.tick <= value.tick, 'event sequence/tick'); previousTick = event.tick;
    requireFact(['worldSpawned', 'worldRemoved', 'positionChanged', 'stateUpdated'].includes(event.kind), 'event kind');
    if (event.kind === 'positionChanged') requireFact(typeof event.tileChanged === 'boolean', 'position notification');
    else requireFact(event.tileChanged === undefined, 'unexpected position notification');
    if (event.kind === 'worldSpawned' || event.kind === 'worldRemoved') {
      requireFact(event.object.inWorld === (event.kind === 'worldSpawned'), 'World mutation');
    }
    if (event.object.value === -1 && event.kind !== 'worldRemoved') {
      const next = value.rows[index + 1];
      requireFact(event.kind === 'stateUpdated' && event.object.inWorld && next?.kind === 'worldRemoved'
        && next.tick === event.tick && next.object?.id === event.object.id && next.object.value === -1, 'last bail must immediately unspawn');
    }
  }
}
export function parseOverlayPresentationBootstrap(text: string): OverlayPresentationBootstrap {
  const value = JSON.parse(text); validateBootstrap(value); return value;
}
export function parseOverlayPresentationBatch(text: string): OverlayPresentationBatch {
  const value = JSON.parse(text); validateBatch(value); return value;
}

// Shared by the parsers and the actual presentation Facade/World.
export { fields as overlayPresentationTileFields, row as validateOverlayPresentationRow,
  validateBootstrap as validateOverlayPresentationBootstrap, validateBatch as validateOverlayPresentationBatch };

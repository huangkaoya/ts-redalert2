import { EventType } from '../event/EventType';
import { Coords } from '../Coords';
import { Warhead, type WarheadGame, type WarheadTarget } from '../Warhead';
import type { IniSection } from '../../data/IniSection';
import { ZoneType } from '../gameobject/unit/ZoneType';
import type { MapTilePosition3d } from '../map/TileTypes';
import { fnv32a } from '../../util/math';

type GasPosition = Pick<ThreeVector3Like, 'x' | 'y' | 'z'>;

interface GasRules {
  readonly name: string;
  readonly image: string;
  readonly warhead: Warhead | undefined;
  readonly damage: number;
  readonly damagePeriod: number;
  readonly lifetime: number;
  readonly startFrame: number;
  readonly endState: number;
  readonly stateAdvance: number;
  readonly deleteOnStateLimit: boolean;
  readonly opacity: number;
  readonly next: string;
  readonly offset: number[];
}

interface GasParticle {
  id: number;
  rules: GasRules;
  position: { x: number; y: number; z: number };
  driftX: number;
  driftZ: number;
  remaining: number;
  damageCounter: number;
  state: number;
}

export interface GasParticleEvent {
  type: EventType.GasParticle;
  id: number;
  image: string;
  frame: number;
  opacity: number;
  position: GasPosition;
  expired: boolean;
}

interface GasEmission {
  particle: string;
  count: number;
  delay: number;
}

export interface GasCloudGame extends WarheadGame {
  currentTick: number;
  map: WarheadGame['map'] & {
    getGroundObjectsOnTile(tile: MapTilePosition3d): WarheadTarget[];
    tiles: WarheadGame['map']['tiles'] & {
      getByMapCoords(rx: number, ry: number): MapTilePosition3d | undefined;
    };
  };
}

/** Rules-driven ground gas on its own deterministic clock and random stream. */
export class GasCloudSystem {
  private readonly rules = new Map<string, GasRules>();
  private readonly animationSpawns = new Map<string, GasEmission>();
  private readonly particles = new Map<number, GasParticle>();
  private readonly pending: Array<{ tick: number; emission: GasEmission; position: GasPosition }> = [];
  private nextId = 1;
  private randomState = 0x9e3779b9;

  loadRules(ini: Pick<IniSection, 'getSection'>, getWarhead: (name: string) => Warhead): void {
    const list = ini.getSection('Particles');
    if (!list) return;
    for (const key of list.entries.keys()) {
      const name = list.getString(key);
      const section = ini.getSection(name);
      if (section?.getString('BehavesLike').toLowerCase() !== 'gas') continue;
      const warhead = section.getString('Warhead');
      this.rules.set(name.toLowerCase(), {
        name,
        image: section.getString('Image', name),
        warhead: warhead ? getWarhead(warhead) : undefined,
        damage: section.getNumber('Damage'),
        damagePeriod: section.getNumber('MaxDC'),
        lifetime: Math.max(1, section.getNumber('MaxEC', 1)),
        startFrame: section.getNumber('StartFrame'),
        endState: section.getNumber('EndStateAI'),
        stateAdvance: section.getNumber('StateAIAdvance'),
        deleteOnStateLimit: section.getBool('DeleteOnStateLimit'),
        opacity: 1 - section.getNumber('Translucency') / 100,
        next: section.getString('NextParticle'),
        offset: section.getNumberArray('NextParticleOffset'),
      });
    }
  }

  registerAnimation(name: string, art: IniSection, frames: number): void {
    const particle = art.getString('SpawnsParticle');
    const count = Math.min(64, art.getNumber('NumParticles'));
    if (!particle || count <= 0 || !this.rules.has(particle.toLowerCase())) return;
    const middle = Math.max(0, Math.floor(frames / 2) - art.getNumber('Start'));
    // Rate is per minute in ART, and 900 is the engine's default 15 fps.
    const delay = Math.ceil(middle * 900 / Math.max(1, art.getNumber('Rate', 900)));
    this.animationSpawns.set(name.toLowerCase(), { particle, count, delay });
  }

  scheduleAnimation(name: string, position: GasPosition, tick: number, immediateSingle = false): void {
    const emission = this.animationSpawns.get(name.toLowerCase());
    if (!emission) return;
    this.pending.push({
      tick: tick + (immediateSingle ? 0 : emission.delay),
      emission: immediateSingle ? { ...emission, count: 1 } : emission,
      position: { x: position.x, y: position.y, z: position.z },
    });
  }

  update(game: GasCloudGame): void {
    for (let index = 0; index < this.pending.length;) {
      const spawn = this.pending[index];
      if (spawn.tick > game.currentTick) { index++; continue; }
      this.pending.splice(index, 1);
      for (let n = 0; n < spawn.emission.count; n++) this.spawn(spawn.emission.particle, spawn.position);
    }
    for (const particle of [...this.particles.values()]) {
      const rules = particle.rules;
      const tile = this.getTile(game, particle.position);
      if (tile && rules.damagePeriod > 0 && --particle.damageCounter === 0) {
        particle.damageCounter = rules.damagePeriod;
        const warhead = rules.warhead;
        if (rules.damage && warhead) {
          for (const object of [...game.map.getGroundObjectsOnTile(tile)]) {
            if (!warhead.canDamage(object, tile, ZoneType.Ground)) continue;
            const damage = warhead.computeDamage(rules.damage, object, game);
            if (damage > 0) warhead.inflictDamage(damage, object, undefined, game, true);
          }
        }
      }
      const interval = rules.stateAdvance + (particle.id & 1);
      if (interval > 0 && (particle.id + rules.lifetime - particle.remaining) % interval === 0) particle.state++;
      const stateLimit = rules.endState > 0 && particle.state >= rules.endState;
      const expired = --particle.remaining <= 0 || (stateLimit && rules.deleteOnStateLimit);
      if (expired) {
        this.particles.delete(particle.id);
        this.publish(game, particle, true);
        if (rules.next) {
          const { position } = particle;
          const [dx = 0, dz = 0, dy = 0] = rules.offset;
          this.spawn(rules.next, { x: position.x + dx, y: position.y + dy, z: position.z + dz }, particle);
        }
        continue;
      }
      if (stateLimit) particle.state = 0;
      if (game.currentTick % 2 === 0 && this.random(8) === 0) {
        const axis = this.random(2) === 0 ? 'driftX' : 'driftZ';
        particle[axis] = Math.max(-2, Math.min(2, particle[axis] + this.random(3) - 1));
      }
      if (game.currentTick % 2 === 1) {
        particle.position.x += particle.driftX;
        particle.position.z += particle.driftZ;
        const movedTile = this.getTile(game, particle.position);
        if (movedTile) {
          const floor = Coords.tileHeightToWorld(movedTile.z) + 5;
          particle.position.y = Math.max(floor, particle.position.y - 2);
        }
      }
      this.publish(game, particle, false);
    }
  }

  private getTile(game: GasCloudGame, position: GasPosition): MapTilePosition3d | undefined {
    return game.map.tiles.getByMapCoords(
      Math.floor(position.x / Coords.LEPTONS_PER_TILE),
      Math.floor(position.z / Coords.LEPTONS_PER_TILE),
    );
  }

  private spawn(name: string, position: GasPosition, previous?: GasParticle): void {
    const rules = this.rules.get(name.toLowerCase());
    if (!rules) return;
    const id = this.nextId++;
    this.particles.set(id, {
      id,
      rules,
      position: { x: position.x, y: position.y, z: position.z },
      driftX: previous?.driftX ?? 0,
      driftZ: previous?.driftZ ?? 0,
      remaining: rules.lifetime + this.random(rules.lifetime),
      damageCounter: rules.damagePeriod,
      state: 0,
    });
  }

  private publish(game: GasCloudGame, particle: GasParticle, expired: boolean): void {
    const event: GasParticleEvent = {
      type: EventType.GasParticle,
      id: particle.id,
      image: particle.rules.image,
      frame: particle.rules.startFrame + particle.state,
      opacity: particle.rules.opacity,
      position: { ...particle.position },
      expired,
    };
    game.events.dispatch(event);
  }

  private random(max: number): number {
    let x = this.randomState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.randomState = x >>> 0;
    return this.randomState % max;
  }

  getHash(): number {
    if (!this.pending.length && !this.particles.size) return 0;
    return fnv32a([this.randomState, this.nextId,
      ...this.pending.flatMap(({ tick, position }) => [tick, position.x, position.y, position.z]),
      ...[...this.particles.values()].flatMap(({ id, position, remaining, state }) =>
        [id, position.x, position.y, position.z, remaining, state]),
    ]);
  }
}

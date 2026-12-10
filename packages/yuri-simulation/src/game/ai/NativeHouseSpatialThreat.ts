import { fnv32a } from '../../util/math';
import type { Game } from '../Game';
import type { GameBuildingObject, GameObject, GamePlayer, GameTechnoObject } from '../GameContracts';
import type { NativeHouseCell } from './NativeSkirmishThreat';

interface ThreatContribution {
  object: GameTechnoObject;
  source: GamePlayer;
  bucket: NativeHouseCell;
  value: number;
}

interface BunkerThreatSurface {
  tankBunkerTrait?: { getOccupant(): GameTechnoObject | undefined };
  dockTrait?: { onOccupancyChange(listener: () => void): () => void };
}

interface HouseThreatGrid {
  slots: Map<number, number>;
  hash: number;
  revision: number;
}

const threatBucket = ({ rx, ry }: NativeHouseCell): NativeHouseCell => ({ rx: Math.trunc(rx / 4), ry: Math.trunc(ry / 4) });
const slot = (cell: NativeHouseCell): number => ((cell.ry & 0xffff) << 16) | (cell.rx & 0xffff);
const staticThreat = (object: GameTechnoObject): number => (object.rules as typeof object.rules & { threatPosed?: number }).threatPosed ?? 0;

/** Retained House threat from 0x00481870/0x004FA2E0, separate from anger. */
export class NativeHouseSpatialThreat {
  private readonly grids = new Map<GamePlayer, HouseThreatGrid>();
  private readonly published = new Map<GameTechnoObject, ThreatContribution>();
  private readonly bunkerSubscriptions = new Map<GameBuildingObject, () => void>();
  private readonly threatPerOccupant: number;
  private revision = 0;

  constructor(private readonly game: InstanceType<typeof Game>) {
    this.threatPerOccupant = game.rules.ini.getSection('General')?.getNumber('ThreatPerOccupant', 10) ?? 10;
  }

  at(owner: GamePlayer, tile: NativeHouseCell): number {
    return this.grids.get(owner)?.slots.get(slot(threatBucket(tile))) ?? 0;
  }

  getRevision(owner: GamePlayer): number {
    return this.grids.get(owner)?.revision ?? 0;
  }

  spawn(object: GameObject): void {
    if (!object.isTechno() || object.isDestroyed) return;
    this.publish(object);
    if (object.isBuilding()) {
      const bunker: BunkerThreatSurface = object as GameBuildingObject & BunkerThreatSurface;
      if (bunker.tankBunkerTrait && bunker.dockTrait) {
        this.bunkerSubscriptions.set(object, bunker.dockTrait.onOccupancyChange(() => this.refresh(object)));
      }
    }
  }

  unspawn(object: GameObject): void {
    if (object.isBuilding()) {
      this.bunkerSubscriptions.get(object)?.();
      this.bunkerSubscriptions.delete(object);
    }
    if (object.isTechno()) this.withdraw(object);
  }

  move(object: GameObject): void {
    if (!object.isTechno() || object.isBuilding()) return;
    const previous = this.published.get(object);
    if (!previous || slot(previous.bucket) === slot(threatBucket(object.tile))) return;
    this.refresh(object);
  }

  refresh(object: object): void {
    const techno = object as GameTechnoObject;
    const previous = this.published.get(techno);
    // A garrison transition during sale or an ownership transition can
    // affect a building not currently on the battlefield.
    if (!previous) return;
    this.withdraw(techno);
    if (!techno.isDestroyed && techno.isSpawned) this.publish(techno);
  }

  rebuild(owner: GamePlayer): void {
    if (!owner.aiTriggerDifficulty) return;
    const grid = { slots: new Map<number, number>(), hash: 0, revision: ++this.revision };
    this.grids.set(owner, grid);
    // 0x00509400 uses the live Techno array in reverse order. Its separate
    // non-Foot arm includes buildings regardless of ownership/alliances.
    const entries = [...this.published.values()].sort((a, b) => b.object.id - a.object.id);
    for (const { object, source, bucket } of entries) {
      if (!object.isBuilding() && source === owner) continue;
      const value = this.getThreatPosed(object);
      if (value > 0) this.adjust(grid, bucket, value);
    }
  }

  private publish(object: GameTechnoObject): void {
    const entry = { object, source: object.owner, bucket: threatBucket(object.tile), value: this.getThreatPosed(object) };
    this.published.set(object, entry);
    this.distribute(entry, entry.value);
  }

  private withdraw(object: GameTechnoObject): void {
    const entry = this.published.get(object);
    if (!entry) return;
    this.published.delete(object);
    this.distribute(entry, -entry.value | 0);
  }

  getThreatPosed(object: GameTechnoObject): number {
    if (object.isBuilding()) {
      const occupants = object.garrisonTrait?.units.length ?? 0;
      if (occupants) return Math.imul(occupants, this.threatPerOccupant);
      const bunker = object as GameBuildingObject & BunkerThreatSurface;
      const tank = bunker.tankBunkerTrait?.getOccupant();
      if (tank) return staticThreat(tank);
    }
    return staticThreat(object);
  }

  private distribute({ source, bucket }: ThreatContribution, value: number): void {
    if (!value) return;
    for (const owner of this.game.getAllPlayers()) {
      if (!owner.aiTriggerDifficulty || owner === source || this.game.alliances.areAllied(owner, source)) continue;
      let grid = this.grids.get(owner);
      if (!grid) {
        grid = { slots: new Map(), hash: 0, revision: 0 };
        this.grids.set(owner, grid);
      }
      this.adjust(grid, bucket, value);
    }
  }

  private adjust(grid: HouseThreatGrid, bucket: NativeHouseCell, value: number): void {
    const magnitude = Math.abs(value) | 0;
    let changed = false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const key = slot({ rx: bucket.rx + dx, ry: bucket.ry + dy });
        const part = magnitude >> (Math.abs(dx) + Math.abs(dy));
        if (!part) continue;
        const previous = grid.slots.get(key) ?? 0;
        const next = Math.max(0, ((value < 0 ? previous - part : previous + part) | 0));
        if (next === previous) continue;
        changed = true;
        if (previous) grid.hash ^= fnv32a([key, previous]);
        if (next) {
          grid.slots.set(key, next);
          grid.hash ^= fnv32a([key, next]);
        } else grid.slots.delete(key);
      }
    }
    if (changed) grid.revision = ++this.revision;
  }

  getHash(): number {
    return fnv32a([...this.grids].flatMap(([owner, grid]) => [this.game.getPlayerNumber(owner), grid.hash]));
  }

  dispose(): void {
    this.bunkerSubscriptions.forEach((unsubscribe) => unsubscribe());
    this.bunkerSubscriptions.clear();
    this.published.clear();
    this.grids.clear();
  }
}

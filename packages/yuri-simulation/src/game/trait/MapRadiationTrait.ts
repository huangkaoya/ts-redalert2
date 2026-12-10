import { StanceType } from '../gameobject/infantry/StanceType';
import { RangeHelper, type RangeTileOccupation } from '../gameobject/unit/RangeHelper';
import type { MapBounds } from '../map/MapBounds';
import type { TileCollection, TileCollectionTile } from '../map/TileCollection';
import type { TileOccupation } from '../map/TileOccupation';
import type { MapTilePosition3d } from '../map/TileTypes';
import { RadialTileFinder } from '../map/tileFinder/RadialTileFinder';
import type { DirectionalTileCollection } from '../map/tileFinder/DirectionalTileFinder';
import type { TileFinderBounds } from '../map/tileFinder/TileFinderTypes';
import * as WarheadModule from '../Warhead';
import type { WarheadGame, WarheadTarget } from '../Warhead';
import type { WarheadRulesInstance } from '../rules/WarheadRules';
import type { ZoneType } from '../gameobject/unit/ZoneType';
import { EventDispatcher, type EventLike } from '../../util/event';
import { lerp } from '../../util/math';
import { NotifyTick } from './interface/NotifyTick';

export interface MapRadiationModel<Tile extends MapTilePosition3d = MapTilePosition3d> {
  getRadLevel(tile: Tile): number | undefined;
  onChange: EventLike<Iterable<Tile>, MapRadiationTrait<Tile>>;
}

export interface RadiationSite {
  radLevel: number;
  radius: number;
}

/** Runtime unit under rad — satisfies {@link WarheadTarget} for Warhead damage APIs. */
export type RadiationObject = WarheadTarget;

/**
 * Unique GameMap facade for radiation (concrete map subsystem types — no `object` arms).
 */
export interface MapRadiationMap {
  mapBounds: MapBounds;
  tileOccupation: TileOccupation;
  tiles: InstanceType<typeof TileCollection>;
  getGroundObjectsOnTile(tile: MapTilePosition3d): readonly RadiationObject[] | readonly unknown[];
}

export interface MapRadiationRules {
  radApplicationDelay: number;
  radDurationMultiple: number;
  radLevelDelay: number;
  radLevelFactor: number;
  radLevelMax: number;
  radSiteWarhead: string;
}

export interface MapRadiationGame<Tile extends MapTilePosition3d = TileCollectionTile> extends WarheadGame {
  map: WarheadGame['map'] & Pick<MapRadiationMap, 'getGroundObjectsOnTile'>;
  rules: WarheadGame['rules'] & {
    getWarhead(name: string): WarheadRulesInstance;
    radiation: MapRadiationRules;
  };
}

/** Warhead ↔ MapRadiation cycle: lazy namespace read; typed export const needs no castBridge. */
const getWarhead = () => WarheadModule.Warhead;

export class MapRadiationTrait<Tile extends MapTilePosition3d = TileCollectionTile> implements MapRadiationModel<Tile> {
  private readonly radSites = new Map<Tile, RadiationSite>();
  private readonly radLevelByTile = new Map<Tile, number>();
  private readonly _onChange = new EventDispatcher<Iterable<Tile>, MapRadiationTrait<Tile>>();
  private nextDamage: number | undefined;
  private nextDecay: number | undefined;

  get onChange(): EventLike<Iterable<Tile>, MapRadiationTrait<Tile>> {
    return this._onChange.asEvent();
  }

  constructor(private readonly map: MapRadiationMap) {}

  getRadLevel(tile: Tile): number | undefined {
    return this.radLevelByTile.get(tile);
  }

  [NotifyTick.onTick](game: MapRadiationGame<Tile>): void {
    if (!this.radLevelByTile.size) return;
    const radiation = game.rules.radiation;
    if (this.nextDamage === undefined) this.nextDamage = Math.max(0, radiation.radApplicationDelay - 1);
    else if (this.nextDamage <= 0) {
      this.applyDamage(game);
      this.nextDamage = Math.max(0, radiation.radApplicationDelay);
    } else this.nextDamage--;
    if (this.nextDecay === undefined) this.nextDecay = Math.max(0, radiation.radLevelDelay - 1);
    else if (this.nextDecay <= 0) {
      this.applyDecay(Math.ceil(radiation.radLevelDelay / radiation.radDurationMultiple));
      this.nextDecay = this.radLevelByTile.size ? Math.max(0, radiation.radLevelDelay) : undefined;
    } else this.nextDecay--;
  }

  applyDamage(game: MapRadiationGame<Tile>): void {
    const radiation = game.rules.radiation;
    const warhead = new (getWarhead())(game.rules.getWarhead(radiation.radSiteWarhead));
    this.radLevelByTile.forEach((level, tile) => {
      const damage = Math.min(radiation.radLevelMax, level) * radiation.radLevelFactor;
      for (const object of (
        game.map.getGroundObjectsOnTile(tile) as readonly RadiationObject[]
      ).filter(
        (candidate) =>
          candidate.isUnit() &&
          !(
            candidate.isInfantry() &&
            candidate.stance === StanceType.Paradrop &&
            candidate.tileElevation > 1
          ),
      ))
        if (warhead.canDamage(object, tile, object.zone)) {
          const appliedDamage = warhead.computeDamage(damage, object, game);
          if (appliedDamage > 0) warhead.inflictDamage(appliedDamage, object, undefined, game, true);
        }
    });
  }

  applyDecay(amount: number): void {
    const changedTiles = new Set(this.radLevelByTile.keys());
    this.radLevelByTile.clear();
    this.radSites.forEach(({ radLevel, radius }, tile) => {
      const nextLevel = radLevel - amount;
      if (nextLevel <= 0) this.radSites.delete(tile);
      else {
        this.radSites.set(tile, { radLevel: nextLevel, radius });
        this.setRadLevelAround(tile, radius, nextLevel);
      }
    });
    this._onChange.dispatch(this, changedTiles);
  }

  createRadSite(tile: Tile, radLevel: number, radius: number): void {
    const addedLevel = radLevel - (this.radSites.get(tile)?.radLevel ?? 0);
    if (addedLevel <= 0) return;
    this.radSites.set(tile, {
      radLevel: (this.radSites.get(tile)?.radLevel ?? 0) + addedLevel,
      radius,
    });
    const changedTiles = this.setRadLevelAround(tile, radius, addedLevel);
    if (changedTiles.size) this._onChange.dispatch(this, changedTiles);
  }

  setRadLevelAround(tile: Tile, radius: number, radLevel: number): Set<Tile> {
    const rangeHelper = new RangeHelper(this.map.tileOccupation as unknown as RangeTileOccupation);
    const finder = new RadialTileFinder<Tile>(
      this.map.tiles as unknown as DirectionalTileCollection<Tile>,
      this.map.mapBounds as unknown as TileFinderBounds<Tile>,
      tile,
      { width: 1, height: 1 },
      0,
      radius,
      (candidate) => !!candidate,
      false,
    );
    const changedTiles = new Set<Tile>();
    let candidate: Tile | undefined;
    while ((candidate = finder.getNextTile())) {
      const distance = rangeHelper.tileDistance(tile, candidate);
      if (distance <= radius) {
        const level = Math.ceil(lerp(radLevel, 0 * radLevel, distance / radius));
        this.radLevelByTile.set(candidate, Math.min(1e3, (this.radLevelByTile.get(candidate) ?? 0) + level));
        changedTiles.add(candidate);
      }
    }
    return changedTiles;
  }

  getRadSiteLevel(tile: Tile): number | undefined {
    return this.radSites.get(tile)?.radLevel;
  }
}

import { Coords } from '../Coords';
import { LightningStormCloudEvent } from '../event/LightningStormCloudEvent';
import { LightningStormManifestEvent } from '../event/LightningStormManifestEvent';
import { CollisionType } from '../gameobject/unit/CollisionType';
import { RangeHelper, type RangeTileOccupation } from '../gameobject/unit/RangeHelper';
import { GameSpeed } from '../GameSpeed';
import { RandomTileFinder } from '../map/tileFinder/RandomTileFinder';
import type { MapCoordinateTiles, TileMapBounds } from '../map/tileFinder/RandomTileFinder';
import { Warhead, type WarheadGame, type WarheadTargetReference } from '../Warhead';
import { SuperWeaponEffect } from './SuperWeaponEffect';
import { SpecialWarheadType } from '../SpecialWarheadType';
import { LightningStormRules } from '../rules/general/LightningStormRules';
import type { WarheadRulesInstance } from '../rules/WarheadRules';
import type { ZoneType } from '../gameobject/unit/ZoneType';

export interface LightningStormTile {
  rx: number;
  ry: number;
  z: number;
}

export interface LightningStormBridge {
  tileElevation: number;
}

export interface LightningStormCloud<Tile extends LightningStormTile = LightningStormTile> {
  durationTicks: number;
  ticksLeft: number;
  tile: Tile;
}

export interface LightningStormPosition {
  x: number;
  y: number;
  z: number;
}

export type LightningStormGame<Tile extends LightningStormTile = LightningStormTile, Owner = unknown> = Omit<
  WarheadGame,
  'map' | 'rules'
> & {
  createTarget(bridge: LightningStormBridge | undefined, tile: Tile): WarheadTargetReference;
  generateRandomInt(min: number, max: number): number;
  map: WarheadGame['map'] & {
    getTileZone(tile: Tile): ZoneType;
    mapBounds: TileMapBounds<Tile> & WarheadGame['map']['mapBounds'];
    tileOccupation: RangeTileOccupation &
      WarheadGame['map']['tileOccupation'] & {
        getBridgeOnTile(tile: Tile): LightningStormBridge | undefined;
      };
    tiles: MapCoordinateTiles<Tile> & WarheadGame['map']['tiles'];
  };
  rules: WarheadGame['rules'] & {
    audioVisual: WarheadGame['rules']['audioVisual'] & {
      weatherConClouds: string[];
    };
    general: {
      flightLevel: number;
      lightningStorm: InstanceType<typeof LightningStormRules>;
    };
    getWarhead(name: string): WarheadRulesInstance;
  };
};

/** RA2 action 90 and manifesting storm clouds share the same direct-bolt
 * damage path.  The action itself must not start another complete storm: the
 * original GAME.EXE dispatches action 90 to its one-cell strike routine while
 * action 102 enters the weather-controller superweapon state machine. */
export function detonateLightningAt<
  Tile extends LightningStormTile,
  Owner,
  Game extends LightningStormGame<Tile, Owner>,
>(tile: Tile, owner: Owner, game: Game): void {
  const rules = game.rules.general.lightningStorm;
  const warhead = new Warhead(game.rules.getWarhead(rules.warhead));
  const bridge = game.map.tileOccupation.getBridgeOnTile(tile);
  const elevation = bridge?.tileElevation ?? 0;
  const zone = game.map.getTileZone(tile) as ZoneType;
  warhead.detonate(
    game,
    rules.damage,
    tile,
    elevation,
    Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z + elevation),
    zone,
    bridge ? CollisionType.OnBridge : CollisionType.None,
    game.createTarget(bridge, tile),
    { player: owner, weapon: undefined },
    SpecialWarheadType.LightningStrike,
  );
}

enum LightningStormState {
  Approaching,
  Manifesting,
}

export class LightningStormEffect<Tile extends LightningStormTile = LightningStormTile, Owner = unknown, Game extends LightningStormGame<Tile, Owner> = LightningStormGame<Tile, Owner>> extends SuperWeaponEffect<unknown, Owner, Tile, Game> {
  private state = LightningStormState.Approaching;
  private manifestStartTimer!: number;
  private manifestEndTimer!: number;
  private nextDirectHitTimer!: number;
  private nextRandomHitTimer!: number;
  private clouds: LightningStormCloud<Tile>[] = [];

  onStart(game: Game): void {
    const rules = game.rules.general.lightningStorm;
    this.manifestStartTimer = rules.deferment;
    this.manifestEndTimer = rules.duration;
    this.nextDirectHitTimer = 0;
    this.nextRandomHitTimer = 0;
  }

  onTick(game: Game): boolean {
    if (this.state === LightningStormState.Approaching) {
      if (this.manifestStartTimer > 0) this.manifestStartTimer--;
      else {
        this.state = LightningStormState.Manifesting;
        game.events.dispatch(new LightningStormManifestEvent(this.tile));
      }
    }
    if (this.state === LightningStormState.Manifesting) {
      const rules = game.rules.general.lightningStorm;
      if (this.manifestEndTimer > 0) {
        this.manifestEndTimer--;
        if (this.nextDirectHitTimer > 0) this.nextDirectHitTimer--;
        if (this.nextDirectHitTimer <= 0) {
          this.nextDirectHitTimer = rules.hitDelay;
          this.spawnCloudAt(this.tile, game);
        }
        if (this.nextRandomHitTimer > 0) this.nextRandomHitTimer--;
        if (this.nextRandomHitTimer <= 0) {
          this.nextRandomHitTimer = rules.scatterDelay;
          const distance = Math.floor(rules.cellSpread / 2);
          const separation = rules.separation;
          const rangeHelper = new RangeHelper(game.map.tileOccupation);
          const finder = new RandomTileFinder(
            game.map.tiles,
            game.map.mapBounds,
            this.tile,
            distance,
            game,
            (tile) => !this.clouds.some((cloud) => rangeHelper.tileDistance(tile, cloud.tile) < separation),
            false,
          );
          const tile = finder.getNextTile();
          if (tile) this.spawnCloudAt(tile, game);
        }
      }
      for (const cloud of this.clouds.slice()) {
        if (cloud.ticksLeft > 0) {
          cloud.ticksLeft--;
          if (cloud.ticksLeft === Math.floor(cloud.durationTicks / 2)) {
            detonateLightningAt(cloud.tile, this.owner, game);
          }
        } else this.clouds.splice(this.clouds.indexOf(cloud), 1);
      }
      if (!this.clouds.length && this.manifestEndTimer <= 0) return true;
    }
    return false;
  }

  private spawnCloudAt(tile: Tile, game: Game): void {
    const cloudNames = game.rules.audioVisual.weatherConClouds;
    const cloudName = cloudNames[game.generateRandomInt(0, cloudNames.length - 1)];
    const animation = game.art.getAnimation(cloudName);
    let durationTicks = animation!.art!.getNumber('Rate', 60 * GameSpeed.BASE_TICKS_PER_SECOND) / 60;
    durationTicks = Math.floor((GameSpeed.BASE_TICKS_PER_SECOND / durationTicks) * 60);
    this.clouds.push({ tile, durationTicks, ticksLeft: durationTicks });
    const elevation = (game.map.tileOccupation.getBridgeOnTile(tile)?.tileElevation ?? 0) + Coords.worldToTileHeight(game.rules.general.flightLevel);
    const position = Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z + elevation);
    game.events.dispatch(new LightningStormCloudEvent(position));
  }
}

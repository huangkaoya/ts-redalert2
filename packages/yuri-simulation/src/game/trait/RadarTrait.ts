import { RadarEvent } from '../event/RadarEvent';
import { RadarOnOffEvent } from '../event/RadarOnOffEvent';
import type { RadarPlayerState } from '../player/trait/RadarTrait';
import { PowerLevel } from '../player/trait/PowerTrait';
import { RadarEventType } from '../rules/general/RadarRules';
import { SuperWeaponType } from '../type/SuperWeaponType';
import { RangeHelper, type RangeTile, type RangeTileOccupation } from '../gameobject/unit/RangeHelper';
import { NotifyAttack } from './interface/NotifyAttack';
import { NotifyOwnerChange } from './interface/NotifyOwnerChange';
import { NotifyPower } from './interface/NotifyPower';
import { NotifySpawn } from './interface/NotifySpawn';
import { NotifySuperWeaponActivate } from './interface/NotifySuperWeaponActivate';
import { NotifySuperWeaponDeactivate } from './interface/NotifySuperWeaponDeactivate';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyUnspawn } from './interface/NotifyUnspawn';
import { NotifyWarpChange } from './interface/NotifyWarpChange';

export interface RadarActiveEvent<Tile extends RangeTile = RangeTile> {
  startTick: number;
  tile: Tile;
  type: RadarEventType;
}

export interface RadarGameObject<Player, Tile extends RangeTile> {
  owner: Player;
  tile: Tile;
  rules: {
    radar?: boolean;
    canBeOccupied?: boolean;
    needsEngineer?: boolean;
  };
  warpedOutTrait: {
    isActive(): boolean;
  };
  harvesterTrait?: unknown;
  isBuilding(): boolean;
  isTechno(): boolean;
  isVehicle(): boolean;
}

export interface RadarPlayer<Tile extends RangeTile = RangeTile> {
  buildings: Iterable<RadarGameObject<RadarPlayer<Tile>, Tile>>;
  freeRadar?: boolean;
  powerTrait: {
    level: PowerLevel;
  };
  radarTrait?: RadarPlayerState<RadarActiveEvent<Tile>>;
}

export interface RadarRuntime<Tile extends RangeTile, Player extends RadarPlayer<Tile>> {
  currentTick: number;
  map: {
    tileOccupation: RangeTileOccupation;
  };
  rules: {
    general: {
      radar: RadarEventRules;
    };
  };
  alliances: {
    areAllied(first: Player, second: Player): boolean;
  };
  events: { dispatch(event: unknown): unknown };
  getCombatants(): Iterable<Player>;
}

interface RadarEventRules {
  readonly usesYuriEvents: boolean;
  getEventDuration(type: RadarEventType): number;
  getEventSuppresionDistance(type: RadarEventType): number;
  shouldSuppressEvent(type: RadarEventType): boolean;
}

export class RadarTrait<Tile extends RangeTile = RangeTile, Player extends RadarPlayer<Tile> = RadarPlayer<Tile>> {
  readonly activeLightningStrikes = new Map<Player, number>();
  private readonly scenarioOutages = new Map<Player, number>();

  blackoutRadar(player: Player, frames: number, game: RadarRuntime<Tile, Player>): void {
    if (frames <= 0) return;
    this.scenarioOutages.set(player, game.currentTick + frames);
    this.updateRadarForPlayer(player, game);
  }

  [NotifyTick.onTick](game: RadarRuntime<Tile, Player>): void {
    for (const [player, endTick] of this.scenarioOutages) {
      if (game.currentTick < endTick) continue;
      this.scenarioOutages.delete(player);
      this.updateRadarForPlayer(player, game);
    }
  }

  [NotifySpawn.onSpawn](gameObject: RadarGameObject<Player, Tile>, game: RadarRuntime<Tile, Player>): void {
    if (gameObject.isBuilding() && gameObject.rules.radar) this.updateRadarForPlayer(gameObject.owner, game);
  }

  [NotifyUnspawn.onUnspawn](gameObject: RadarGameObject<Player, Tile>, game: RadarRuntime<Tile, Player>): void {
    if (gameObject.isBuilding() && gameObject.rules.radar) this.updateRadarForPlayer(gameObject.owner, game);
  }

  [NotifyPower.onPowerLow](player: Player, game: RadarRuntime<Tile, Player>): void {
    this.updateRadarForPlayer(player, game);
  }

  [NotifyPower.onPowerRestore](player: Player, game: RadarRuntime<Tile, Player>): void {
    this.updateRadarForPlayer(player, game);
  }

  [NotifyPower.onPowerChange](_player: Player, _game: RadarRuntime<Tile, Player>): void {}

  [NotifyOwnerChange.onChange](gameObject: RadarGameObject<Player, Tile>, previousOwner: Player, game: RadarRuntime<Tile, Player>): void {
    if (gameObject.rules.radar) {
      this.updateRadarForPlayer(previousOwner, game);
      this.updateRadarForPlayer(gameObject.owner, game);
    }
  }

  [NotifyWarpChange.onChange](gameObject: RadarGameObject<Player, Tile>, game: RadarRuntime<Tile, Player>, _warpedOut: boolean): void {
    if (gameObject.rules.radar) this.updateRadarForPlayer(gameObject.owner, game);
  }

  [NotifySuperWeaponActivate.onActivate](superWeapon: SuperWeaponType, player: Player, game: RadarRuntime<Tile, Player>, tile?: Tile): void {
    if (tile && (superWeapon === SuperWeaponType.PsychicDominator || superWeapon === SuperWeaponType.GeneticConverter)) {
      for (const combatant of game.getCombatants()) this.addEventForPlayer(RadarEventType.ImpactSilent, combatant, tile, game);
      return;
    }
    if (superWeapon !== SuperWeaponType.LightningStorm) return;
    this.activeLightningStrikes.set(player, (this.activeLightningStrikes.get(player) ?? 0) + 1);
    for (const combatant of game.getCombatants())
      if (combatant !== player && !game.alliances.areAllied(player, combatant)) this.updateRadarForPlayer(combatant, game);
  }

  [NotifySuperWeaponDeactivate.onDeactivate](superWeapon: SuperWeaponType, player: Player, game: RadarRuntime<Tile, Player>): void {
    if (superWeapon !== SuperWeaponType.LightningStorm) return;
    const activeStrikes = (this.activeLightningStrikes.get(player) ?? 0) - 1;
    if (activeStrikes > 0) this.activeLightningStrikes.set(player, activeStrikes);
    else this.activeLightningStrikes.delete(player);
    if (activeStrikes <= 0)
      for (const combatant of game.getCombatants()) this.updateRadarForPlayer(combatant, game);
  }

  updateRadarForPlayer(player: Player, game: RadarRuntime<Tile, Player>): void {
    const radarTrait = player.radarTrait;
    if (!radarTrait) return;
    const wasDisabled = radarTrait.isDisabled();
    const requiresPoweredRadarBuilding =
      !player.freeRadar &&
      (![...player.buildings].find((building) => building.rules.radar && !building.warpedOutTrait.isActive()) ||
        player.powerTrait.level === PowerLevel.Low);
    const disabled =
      requiresPoweredRadarBuilding ||
      this.scenarioOutages.has(player) ||
      [...this.activeLightningStrikes.entries()].some(
        ([stormOwner, activeStrikes]) => activeStrikes && stormOwner !== player && !game.alliances.areAllied(stormOwner, player),
      );
    radarTrait.setDisabled(disabled);
    if (wasDisabled !== disabled) game.events.dispatch(new RadarOnOffEvent(player, !disabled));
  }

  [NotifyAttack.onAttack](gameObject: RadarGameObject<Player, Tile>, _attacker: unknown, game: RadarRuntime<Tile, Player>): void {
    if (!gameObject.isTechno()) return;
    if (!gameObject.isBuilding() || gameObject.rules.canBeOccupied || gameObject.rules.needsEngineer) {
      if (gameObject.isVehicle() && gameObject.harvesterTrait)
        this.addEventForPlayer(RadarEventType.HarvesterUnderAttack, gameObject.owner, gameObject.tile, game);
    } else this.addEventForPlayer(RadarEventType.BaseUnderAttack, gameObject.owner, gameObject.tile, game);
  }

  addEventForPlayer(type: RadarEventType, player: Player, tile: Tile, game: RadarRuntime<Tile, Player>): void {
    const radarTrait = player.radarTrait;
    if (!radarTrait) return;
    const radarRules = game.rules.general.radar;
    radarTrait.activeEvents = radarTrait.activeEvents.filter(
      (event) => game.currentTick - event.startTick < radarRules.getEventDuration(event.type),
    );
    if (radarRules.shouldSuppressEvent(type)) {
      const rangeHelper = new RangeHelper(game.map.tileOccupation);
      const suppressionDistance = radarRules.getEventSuppresionDistance(type);
      const nearbyEvent = radarTrait.activeEvents.some((event) =>
        event.type === type && (radarRules.usesYuriEvents
          ? Math.trunc(rangeHelper.tileDistance(tile, event.tile)) < suppressionDistance
          : rangeHelper.isInTileRange(tile, event.tile, 0, suppressionDistance)),
      );
      if (nearbyEvent) return;
    }
    radarTrait.activeEvents.push({ startTick: game.currentTick, tile, type });
    game.events.dispatch(new RadarEvent(player, type, tile));
  }
}

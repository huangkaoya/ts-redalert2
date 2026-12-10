import { SuperWeaponActivateEvent } from '../event/SuperWeaponActivateEvent';
import { SuperWeaponBusyEvent } from '../event/SuperWeaponBusyEvent';
import { SuperWeaponStatus, type SuperWeaponRuntimeRules } from '../SuperWeapon';
import { ChronoSphereEffect } from '../superweapon/ChronoSphereEffect';
import { ForceShieldEffect } from '../superweapon/ForceShieldEffect';
import type { PowerRuntime } from '../player/trait/PowerTrait';
import { GeneticMutatorEffect } from '../superweapon/GeneticMutatorEffect';
import { IronCurtainEffect } from '../superweapon/IronCurtainEffect';
import { LightningStormEffect } from '../superweapon/LightningStormEffect';
import { NukeEffect } from '../superweapon/NukeEffect';
import { ParadropEffect, type ParadropDeliveryObserver } from '../superweapon/ParadropEffect';
import { PsychicDominatorEffect } from '../superweapon/PsychicDominatorEffect';
import { PsychicRevealEffect } from '../superweapon/PsychicRevealEffect';
import { SpyPlaneEffect } from '../superweapon/SpyPlaneEffect';
import { EffectStatus, SuperWeaponEffect } from '../superweapon/SuperWeaponEffect';
import { SuperWeaponType } from '../type/SuperWeaponType';
import { ObjectType } from '../../engine/type/ObjectType';
import type { MapTilePosition3d } from '../map/TileTypes';
import { NotifyPower } from './interface/NotifyPower';
import { NotifySuperWeaponActivate } from './interface/NotifySuperWeaponActivate';
import { NotifySuperWeaponDeactivate } from './interface/NotifySuperWeaponDeactivate';
import { NotifyTick } from './interface/NotifyTick';
import { NotifyWarpChange } from './interface/NotifyWarpChange';

export interface SuperWeaponInstance<Player, Rules extends SuperWeaponRuntimeRules = SuperWeaponRuntimeRules> {
  name: string;
  owner: Player;
  oneTimeOnly: boolean;
  rules: Rules;
  status: SuperWeaponStatus;
  update(game: unknown): void;
  pauseTimer(): void;
  resetTimer(): void;
  resumeTimer(): void;
}

export interface SuperWeaponCollection<Player, Rules extends SuperWeaponRuntimeRules = SuperWeaponRuntimeRules> {
  getAll(): SuperWeaponInstance<Player, Rules>[];
  remove(name: string): void;
}

export interface SuperWeaponBuilding<Tile, Player> {
  owner: Player;
  rules: {
    superWeapon?: string;
  };
  warpedOutTrait: {
    isActive(): boolean;
  };
  superWeaponTrait?: {
    getSuperWeapon(building: SuperWeaponBuilding<Tile, Player>): SuperWeaponInstance<Player> | undefined;
    addSuperWeaponToPlayerIfNeeded(player: Player, game: unknown): void;
  };
  isBuilding(): boolean;
}

export interface SuperWeaponPlayer<Tile> {
  buildings: Iterable<SuperWeaponBuilding<Tile, SuperWeaponPlayer<Tile>>>;
  defeated: boolean;
  country: {
    side: unknown;
  };
  powerTrait?: {
    isLowPower(): boolean;
    setBlackoutFor?(duration: number, game: PowerRuntime<SuperWeaponPlayer<Tile>>): void;
  };
  superWeaponsTrait?: SuperWeaponCollection<SuperWeaponPlayer<Tile>>;
  /** Used by ParadropEffect when spawning veteran infantry. */
  canProduceVeteran(rules: unknown): boolean;
  /** Used by NukeEffect to locate a silo. */
  getOwnedObjectsByType(type: ObjectType.Building): Array<{ rules: { nukeSilo: boolean } }>;
}

export interface ParadropSquad {
  inf: string;
  num: number;
}

export interface SuperWeaponsRuntime<Tile, Player extends SuperWeaponPlayer<Tile>> {
  events: {
    dispatch(event: unknown): unknown;
  };
  traits: {
    filter(selector: object): Array<{ [key: symbol]: (...args: unknown[]) => unknown }>;
  };
  rules: {
    hasObject(name: string, type: ObjectType): boolean;
    general: {
      paradrop: {
        amerParaDrop: readonly ParadropSquad[];
        getParadropSquads(side: unknown): readonly ParadropSquad[];
      };
    };
  };
  getCombatants(): Iterable<Player>;
}

/**
 * Effect subclasses pin distinct Owner/Tile/Game ducks; keep the bag fully open so
 * named-constructed effects remain assignable without per-effect never bridges.
 */
type ActiveSuperWeaponEffect = SuperWeaponEffect<any, any, any, any>;

export class SuperWeaponsTrait<
  Tile extends MapTilePosition3d = MapTilePosition3d,
  Player extends SuperWeaponPlayer<Tile> = SuperWeaponPlayer<Tile>,
> {
  effects: ActiveSuperWeaponEffect[] = [];

  [NotifyTick.onTick](game: SuperWeaponsRuntime<Tile, Player>): void {
    for (const player of game.getCombatants())
      for (const superWeapon of player.superWeaponsTrait!.getAll()) superWeapon.update(game);
    for (const effect of this.effects) {
      if (effect.status === EffectStatus.NotStarted) {
        effect.onStart(game);
        effect.status = EffectStatus.Running;
      }
      if (effect.onTick(game)) {
        effect.status = EffectStatus.Finished;
        for (const listener of game.traits.filter(NotifySuperWeaponDeactivate))
          listener[NotifySuperWeaponDeactivate.onDeactivate](effect.type, effect.owner, game);
      }
    }
    this.effects = this.effects.filter((effect) => effect.status !== EffectStatus.Finished);
  }

  [NotifyPower.onPowerLow](player: Player, _game: SuperWeaponsRuntime<Tile, Player>): void {
    player.superWeaponsTrait
      ?.getAll()
      .filter((superWeapon) => superWeapon.rules.isPowered)
      .forEach((superWeapon) => this.updateTimer(superWeapon, false));
  }

  [NotifyPower.onPowerRestore](player: Player, _game: SuperWeaponsRuntime<Tile, Player>): void {
    player.superWeaponsTrait
      ?.getAll()
      .filter((superWeapon) => superWeapon.rules.isPowered)
      .forEach((superWeapon) => this.updateTimer(superWeapon, true));
  }

  [NotifyPower.onPowerChange](_player: Player, _game: SuperWeaponsRuntime<Tile, Player>): void {}

  [NotifyWarpChange.onChange](gameObject: SuperWeaponBuilding<Tile, Player>, _game: SuperWeaponsRuntime<Tile, Player>): void {
    if (!gameObject.owner.powerTrait || !gameObject.isBuilding() || !gameObject.superWeaponTrait) return;
    const superWeapon = gameObject.superWeaponTrait.getSuperWeapon(gameObject);
    if (superWeapon) this.updateTimer(superWeapon, !gameObject.owner.powerTrait.isLowPower());
  }

  updateTimer(superWeapon: SuperWeaponInstance<SuperWeaponPlayer<Tile>>, enabled: boolean): void {
    if (enabled && this.superWeaponHasValidBuilding(superWeapon)) superWeapon.resumeTimer();
    else superWeapon.pauseTimer();
  }

  superWeaponHasValidBuilding(superWeapon: SuperWeaponInstance<SuperWeaponPlayer<Tile>>): SuperWeaponBuilding<Tile, SuperWeaponPlayer<Tile>> | undefined {
    return [...superWeapon.owner.buildings].find(
      (building) => !(building.superWeaponTrait?.getSuperWeapon(building) !== superWeapon || (building.warpedOutTrait.isActive() && superWeapon.rules.isPowered)),
    ) as SuperWeaponBuilding<Tile, SuperWeaponPlayer<Tile>> | undefined;
  }

  addEffect(effect: ActiveSuperWeaponEffect): void {
    this.effects.push(effect);
  }

  activateSuperWeapon(
    type: SuperWeaponType,
    player: Player,
    game: SuperWeaponsRuntime<Tile, Player>,
    tile: Tile,
    tile2?: Tile,
    name?: string,
    paradropObserver?: ParadropDeliveryObserver,
  ): void {
    const superWeapon = player.superWeaponsTrait?.getAll().find((candidate) =>
      candidate.rules.type === type && (name === undefined || candidate.name === name));
    if (!superWeapon || !this.launchSuperWeapon(superWeapon, player, game, tile, tile2, paradropObserver))
      paradropObserver?.onComplete();
  }

  activateChronoshift(
    sphere: SuperWeaponInstance<SuperWeaponPlayer<Tile>>,
    warp: SuperWeaponRuntimeRules,
    player: Player,
    game: SuperWeaponsRuntime<Tile, Player>,
    source: Tile,
    destination: Tile,
  ): boolean {
    if (!this.launchSuperWeapon(sphere, player, game, source, destination)) return false;
    this.activateEffect(warp, player, game, destination, undefined, true);
    return true;
  }

  private launchSuperWeapon(
    superWeapon: SuperWeaponInstance<SuperWeaponPlayer<Tile>>,
    player: Player,
    game: SuperWeaponsRuntime<Tile, Player>,
    tile: Tile,
    tile2?: Tile,
    paradropObserver?: ParadropDeliveryObserver,
  ): boolean {
    if (superWeapon.status !== SuperWeaponStatus.Ready) return false;
    const type = superWeapon.rules.type;
    // ClickFire's global PsyDom::Active guard runs after the charge check.
    if (type === SuperWeaponType.PsychicDominator && this.effects.some((effect) => effect instanceof PsychicDominatorEffect)) {
      game.events.dispatch(new SuperWeaponBusyEvent(type, player));
      return false;
    }
    if (superWeapon.oneTimeOnly) {
      player.superWeaponsTrait!.remove(superWeapon.name);
      for (const building of player.buildings)
        if (building.rules.superWeapon === superWeapon.name && building.superWeaponTrait)
          building.superWeaponTrait.addSuperWeaponToPlayerIfNeeded(player, game);
    } else superWeapon.resetTimer();
    this.activateEffect(superWeapon.rules, player, game, tile, tile2, false, paradropObserver);
    return true;
  }

  activateEffect(
    rules: SuperWeaponRuntimeRules,
    player: Player,
    game: SuperWeaponsRuntime<Tile, Player>,
    tile: Tile,
    tile2?: Tile,
    noSfxWarning = false,
    paradropObserver?: ParadropDeliveryObserver,
  ): void {
    const type = rules.type;
    if (type === undefined) return;
    const effects: ActiveSuperWeaponEffect[] = [];
    switch (type) {
      case SuperWeaponType.AmerParaDrop:
      case SuperWeaponType.ParaDrop:
      {
        const paradrop = game.rules.general.paradrop;
        const squads = type === SuperWeaponType.AmerParaDrop ? paradrop.amerParaDrop : paradrop.getParadropSquads(player.country.side);
        let unfinishedFlights = 0;
        for (const [delay, squad] of squads.entries()) {
          if (!game.rules.hasObject(squad.inf, ObjectType.Infantry)) {
            console.warn(`Can't paradrop unknown infantry type "${squad.inf}"`);
            continue;
          }
          unfinishedFlights++;
          effects.push(new ParadropEffect(type, player, tile, squad, delay, paradropObserver && {
            onPassengerSpawn: (passenger) => paradropObserver.onPassengerSpawn(passenger.id),
            onComplete: () => {
              if (--unfinishedFlights === 0) paradropObserver.onComplete();
            },
          }));
        }
        if (unfinishedFlights) paradropObserver?.onStart?.();
        else paradropObserver?.onComplete();
        break;
      }
      case SuperWeaponType.MultiMissile:
        if (!rules.weaponType) throw new Error('Missing WeaponType in super weapon rules');
        effects.push(new NukeEffect(type, player, tile, rules.weaponType));
        break;
      case SuperWeaponType.LightningStorm:
        effects.push(new LightningStormEffect(type, player, tile));
        break;
      case SuperWeaponType.IronCurtain:
        effects.push(new IronCurtainEffect(type, player, tile));
        break;
      case SuperWeaponType.ForceShield:
        effects.push(new ForceShieldEffect(type, player, tile));
        break;
      case SuperWeaponType.PsychicDominator:
        effects.push(new PsychicDominatorEffect(type, player, tile,
          () => this.effects.find((effect) => effect instanceof LightningStormEffect)?.owner));
        break;
      // GeneticConverter is the rulesmd Type=; GeneticMutator is the code alias (same value).
      case SuperWeaponType.GeneticConverter:
        effects.push(new GeneticMutatorEffect(type, player, tile));
        break;
      case SuperWeaponType.PsychicReveal:
        effects.push(new PsychicRevealEffect(type, player, tile));
        break;
      case SuperWeaponType.SpyPlane:
        effects.push(new SpyPlaneEffect(type, player, tile));
        break;
      case SuperWeaponType.ChronoSphere:
        if (!tile2) throw new Error('Missing tile2 action param');
        effects.push(new ChronoSphereEffect(type, player, tile, tile2));
        break;
    }
    for (const effect of effects) this.addEffect(effect);
    for (const listener of game.traits.filter(NotifySuperWeaponActivate))
      listener[NotifySuperWeaponActivate.onActivate](type, player, game, tile, tile2);
    game.events.dispatch(new SuperWeaponActivateEvent(type, player, tile, tile2, noSfxWarning));
  }
}

import type { ObjectArt } from '../../art/ObjectArt';
import { angleDegFromVec2 } from '../../math/geometry';
import { Vector2 } from '../../math/Vector2';
import type { Weapon, WeaponGame, WeaponTarget } from '../../Weapon';
import type { AttackTrait } from './AttackTrait';
import type { AttackTraitGame, AttackTraitObject, AttackTraitTarget, AttackTraitWeapon } from './AttackTraitTypes';
import type { TransportGame, TransportObject, TransportPassenger } from './TransportTrait';
import { LosHelper } from '../unit/LosHelper';
import { RangeHelper } from '../unit/RangeHelper';

type RiderWeapon = AttackTraitWeapon & Weapon;
type Rider = TransportPassenger & AttackTraitObject & {
  attackTrait?: AttackTrait;
  primaryWeapon: RiderWeapon | undefined;
  secondaryWeapon?: RiderWeapon;
  position: AttackTraitObject['position'] & {
    moveToLeptons(point: { x: number; y: number }): void;
  };
  rules: AttackTraitObject['rules'] & { openTransportWeapon: number };
};
type FiringGame = TransportGame & AttackTraitGame & WeaponGame & {
  rules: { combatDamage: { openToppedRangeBonus?: number; openToppedDamageMultiplier?: number } };
};
type Carrier = TransportObject & {
  art: Pick<InstanceType<typeof ObjectArt>, 'getAlternateFireFlh'>;
  attackTrait?: { currentTarget?: AttackTraitTarget; isDisabled(): boolean };
  direction: number;
  isDestroyed: boolean;
  mindControllableTrait?: { getController(): { owner: AttackTraitObject['owner'] } | undefined };
  warpedOutTrait: { isActive(): boolean };
  position: TransportObject['position'] & { getMapPosition(): { x: number; y: number } };
};

interface RiderTarget {
  target?: AttackTraitObject;
  nextScan: number;
}

function firingWeapons(rider: Rider): RiderWeapon[] {
  const slot = rider.rules.openTransportWeapon;
  const weapons = slot < 0
    ? [rider.primaryWeapon, rider.secondaryWeapon]
    : slot === 0 ? [rider.primaryWeapon] : slot === 1 ? [rider.secondaryWeapon] : [];
  return weapons.filter((weapon): weapon is RiderWeapon =>
    !!weapon && weapon.rules.fireInTransport && !weapon.rules.neverUse && !weapon.rules.limboLaunch,
  );
}

/**
 * Aboard an OpenTopped=yes carrier, passengers stay in limbo but keep their
 * own weapon timers and guard acquisition. Their shots originate at the
 * carrier's AlternateFLH ports (gamemd 0x00710470, 0x00523250, 0x006F33D9).
 */
export class OpenToppedCombat {
  private readonly riderTargets = new WeakMap<TransportPassenger, RiderTarget>();
  private rangeHelper?: RangeHelper;
  private losHelper?: InstanceType<typeof LosHelper>;

  clearTargets(passengers: readonly TransportPassenger[]): void {
    for (const passenger of passengers) this.riderTargets.delete(passenger);
  }

  tick(transport: TransportObject, passengers: TransportPassenger[], transportGame: TransportGame): void {
    if (!passengers.length) return;
    // NotifyTick receives the complete battle Game and Techno instances.
    const carrier = transport as Carrier;
    const game = transportGame as FiringGame;
    const riders = passengers as Rider[];
    const range = this.rangeHelper ??= new RangeHelper(game.map.tileOccupation);
    const los = this.losHelper ??= new LosHelper(game.map.tiles, game.map.tileOccupation);
    const position = carrier.position.getMapPosition();
    const rangeBonus = game.rules.combatDamage.openToppedRangeBonus ?? 0;
    const damageMultiplier = game.rules.combatDamage.openToppedDamageMultiplier ?? 1;
    const assignedTarget = carrier.attackTrait?.currentTarget;
    const controller = carrier.mindControllableTrait?.getController()?.owner;

    for (const [index, rider] of riders.entries()) {
      if (rider.isDestroyed) continue;
      rider.position.moveToLeptons(position);
      rider.position.tileElevation = carrier.position.tileElevation;
      rider.zone = carrier.zone;
      rider.onBridge = carrier.onBridge;
      rider.primaryWeapon?.tick();
      if (rider.secondaryWeapon !== rider.primaryWeapon) rider.secondaryWeapon?.tick();

      const attack = rider.attackTrait;
      if (!attack || attack.isDisabled() || carrier.isDestroyed || carrier.warpedOutTrait.isActive()) continue;
      const weapons = firingWeapons(rider);
      if (!weapons.length) continue;
      // A true Transporter link survives the carrier changing House. Authored
      // cargo and occupants do not have TechnoClass+0x11C and retain their aim.
      const transportController = rider.limboData?.boardedTransport === carrier ? controller : undefined;
      const state = this.riderTargets.get(rider) ?? { nextScan: 0 };
      this.riderTargets.set(rider, state);
      let target = assignedTarget;
      let weapon = target && this.selectWeapon(rider, attack, target, weapons, game, transportController);
      if (!target || !weapon || !this.canFire(rider, target, weapon, game, range, los, rangeBonus)) {
        target = state.target && game.createTarget(state.target, state.target.tile);
        weapon = target && this.selectWeapon(rider, attack, target, weapons, game, transportController);
        if (!target || !weapon || !this.canFire(rider, target, weapon, game, range, los, rangeBonus)) {
          state.target = undefined;
          if (state.nextScan > game.currentTick || !rider.rules.canPassiveAquire) continue;
          state.nextScan = game.currentTick + game.rules.general.normalTargetingDelay;
          const scan = attack.scanForTarget(rider, weapons[0], game, undefined, undefined, false,
            { weapons, rangeBonus, controller: transportController });
          if (!scan.target || !scan.weapon) continue;
          state.target = scan.target;
          target = game.createTarget(scan.target, scan.target.tile);
          weapon = weapons.find((candidate) => candidate === scan.weapon);
        }
      }
      if (!weapon || weapon.getCooldownTicks()) continue;
      const targetLocation = target.obj?.position.worldPosition;
      const direction = targetLocation
        ? new Vector2(targetLocation.x - position.x, targetLocation.z - position.y)
        : new Vector2(target.tile.rx + 0.5 - rider.tile.rx, target.tile.ry + 0.5 - rider.tile.ry);
      rider.direction = (angleDegFromVec2(direction) + 270) % 360;
      weapon.fire(target as WeaponTarget, game, damageMultiplier, {
        flh: carrier.art.getAlternateFireFlh(riders.length - 1 - index),
        direction: carrier.direction,
      });
      if (rider.owner.aiTriggerDifficulty && rider.rules.distributedFire) {
        attack.rememberNativeDistributedShot(target);
        state.target = undefined;
      }
    }
  }

  private selectWeapon(rider: Rider, attack: AttackTrait, target: AttackTraitTarget, weapons: RiderWeapon[], game: FiringGame,
    controller: AttackTraitObject['owner'] | undefined) {
    if (controller && target.obj && (target.obj.owner === controller || game.alliances.areAllied(controller, target.obj.owner))) return;
    const selected = attack.selectWeaponFromList(rider, target.obj, target.tile, weapons, game, !target.obj, false, false, controller);
    return weapons.find((weapon) => weapon === selected);
  }

  private canFire(
    rider: Rider,
    target: AttackTraitTarget,
    weapon: RiderWeapon,
    game: FiringGame,
    range: RangeHelper,
    los: InstanceType<typeof LosHelper>,
    rangeBonus: number,
  ): boolean {
    const location = target.obj ?? target.tile;
    return game.isValidTarget(target.obj) &&
      range.isInWeaponRange(rider, location, weapon, game.rules, undefined, rangeBonus) &&
      los.hasLineOfSight(rider, location, weapon);
  }
}

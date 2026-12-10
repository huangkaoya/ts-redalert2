import { Coords } from '../../Coords';
import { CollisionType } from '../../gameobject/unit/CollisionType';
import { Warhead } from '../../Warhead';
import type { GenericWarheadConstructor } from '../../WarheadTypes';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { WarheadRuntime } from './WarheadExecutorTypes';

/** Trigger sites duck-type rules/game; keep a single module-boundary constructor view. */
const DetonatingWarhead = Warhead as unknown as GenericWarheadConstructor;

let __export_DetonateWarheadExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute(game: WarheadRuntime): void {
    const weaponId = Number(this.action.params[1]);
    const waypoint = this.action.params[6];
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (tile) {
      let weapon;
      try { weapon = game.rules.getWeaponByInternalId(weaponId); }
      catch (error) {
        if (error instanceof RangeError) return void console.warn(`Weapon with internal ID "${weaponId}" not found. ` + `Skipping action ${this.getDebugName()}.`);
        throw error;
      }
      let warheadRules;
      try { warheadRules = game.rules.getWarhead(weapon.warhead); }
      catch (_error) { return void console.warn(`Warhead "${weapon.warhead}" not found. ` + `Skipping action ${this.getDebugName()}.`); }
      const warhead = new DetonatingWarhead(warheadRules);
      const bridge = game.map.tileOccupation.getBridgeOnTile(tile);
      const elevation = bridge?.tileElevation ?? 0;
      const zone = game.map.getTileZone(tile);
      warhead.detonate(game, weapon.damage, tile, elevation, Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z + elevation), zone, bridge ? CollisionType.OnBridge : CollisionType.None, game.createTarget(bridge, tile), void 0);
    } else console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_DetonateWarheadExecutor = r;
export { __export_DetonateWarheadExecutor as DetonateWarheadExecutor };

import { Coords } from '../../Coords';
import { CollisionType } from '../../gameobject/unit/CollisionType';
import type { BridgeDamageGame } from '../../map/Bridges';
import type { BridgeTile } from '../../map/BridgeTypes';
import { Warhead } from '../../Warhead';
import type { GenericWarheadConstructor } from '../../WarheadTypes';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { WarheadRuntime } from './WarheadExecutorTypes';

const DetonatingWarhead = Warhead as unknown as GenericWarheadConstructor;

type DamageAtWaypointRuntime = Omit<WarheadRuntime, 'map'> & BridgeDamageGame & {
  map: Omit<WarheadRuntime['map'], 'getTileAtWaypoint'> & {
    getTileAtWaypoint(waypoint: number): BridgeTile | undefined;
    bridges: { applyDamageToCell(tile: BridgeTile, game: BridgeDamageGame): boolean };
  };
  rules: WarheadRuntime['rules'] & { combatDamage: { c4Warhead?: string } };
};

let __export_ApplyDamageExecutor: typeof r;
class r extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  damage: number;

  constructor(action: TriggerActionWithParams, trigger: TriggerRef, damage: number) {
    (super(action, trigger), (this.damage = damage));
  }
  execute(game: DamageAtWaypointRuntime): void {
    const waypoint = Number(this.action.params[1]);
    const c4Warhead = game.rules.combatDamage.c4Warhead;
    const warhead = c4Warhead ? new DetonatingWarhead(game.rules.getWarhead(c4Warhead)) : undefined;
    // GAME.EXE 0x6AFD80 and GAMEMD.EXE 0x6E0490 each re-read the deck height
    // and call DamageArea with the configured C4 warhead at five sub-cells.
    for (const [dx, dy] of [[0, 0], [85, 85], [-85, 85], [85, -85], [-85, -85]]) {
      const tile = game.map.getTileAtWaypoint(waypoint);
      if (!tile) {
        console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
        return;
      }
      const bridge = game.map.tileOccupation.getBridgeOnTile(tile);
      const elevation = bridge?.tileElevation ?? 0;
      warhead?.detonate(
        game,
        this.damage,
        tile,
        elevation,
        Coords.tile3dToWorld(
          tile.rx + 0.5 + dx / Coords.LEPTONS_PER_TILE,
          tile.ry + 0.5 + dy / Coords.LEPTONS_PER_TILE,
          tile.z + elevation,
        ),
        game.map.getTileZone(tile),
        elevation > 0 ? CollisionType.OnBridge : CollisionType.None,
        { getBridge: () => bridge, areaDamage: true },
        undefined,
        undefined,
        undefined,
        undefined,
        true,
      );
    }
    // Both executables retry ApplyDamageToCell independently of the warhead
    // and the ordinary weapon option that protects bridges.
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (!tile) return;
    for (let attempt = 0; attempt < 4; attempt++) {
      if (game.map.bridges.applyDamageToCell(tile, game)) break;
    }
  }
}
__export_ApplyDamageExecutor = r;
export { __export_ApplyDamageExecutor as ApplyDamageExecutor };

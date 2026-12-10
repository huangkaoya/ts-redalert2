import { TriggerActionType } from '../../../data/map/trigger/TriggerActionType';
import { Coords } from '../../Coords';
import { CombatImpactLightEvent } from '../../event/CombatImpactLightEvent';
import type { WarheadRulesInstance } from '../../rules/WarheadRules';
import { rampHeights } from '../../theater/rampHeights';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';
import type { WarheadRuntime, WarheadTile } from './WarheadExecutorTypes';

type LightFlashRuntime = {
  map: {
    getTileAtWaypoint(waypoint: number): (WarheadTile & { rampType: number }) | undefined;
    tileOccupation: WarheadRuntime['map']['tileOccupation'];
  };
  rules: {
    combatDamage: { c4Warhead?: string };
    getWarhead(name: string): WarheadRulesInstance;
  };
  events: { dispatch(event: CombatImpactLightEvent): void };
};

export class CombatLightFlashExecutor extends TriggerExecutor<TriggerActionWithParams & { type: number }, TriggerRef> {
  execute(game: LightFlashRuntime): void {
    // Actions 64–66 take the numeric waypoint operand, independent of the tail waypoint.
    const waypoint = Number(this.action.params[1]);
    if (!Number.isInteger(waypoint) || waypoint < 0) return;
    const tile = game.map.getTileAtWaypoint(waypoint);
    const warheadName = game.rules.combatDamage.c4Warhead;
    if (!tile || !warheadName) return;

    const damage = this.action.type === TriggerActionType.SmallLightFlash ? 50
      : this.action.type === TriggerActionType.MediumLightFlash ? 100 : 300;
    const ramp = rampHeights[tile.rampType];
    const rampCenter = ramp ? (ramp[0] + ramp[1] + ramp[2] + ramp[3]) / 4 : 0;
    const bridgeElevation = game.map.tileOccupation.getBridgeOnTile(tile)?.tileElevation ?? 0;
    CombatImpactLightEvent.emit(
      game.events, game.rules.getWarhead(warheadName),
      Coords.tile3dToWorld(tile.rx + 0.5, tile.ry + 0.5, tile.z + rampCenter + bridgeElevation), damage,
    );
  }
}

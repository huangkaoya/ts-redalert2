import { TriggerAnimEvent } from '../../event/TriggerAnimEvent';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type DropZoneFlareRuntime<Tile, Combatant> = {
  localPlayer?: Combatant;
  map: { getTileAtWaypoint(waypoint: number): Tile | undefined };
  mapShroudTrait: {
    getPlayerShroud(combatant: Combatant): { revealAround(tile: Tile, radius: number): void } | undefined;
  };
  rules: { audioVisual: { dropZoneAnim?: string; dropZoneRadius?: number } };
  events: { dispatch(event: { name: string; tile: Tile }): void };
};

/**
 * RA2 action 8 uses P7 as the waypoint.  It exposes the drop zone only to the
 * local player and plays the rules.ini DropZoneAnim at that cell.
 */
export class DropZoneFlareExecutor extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute<Tile, Combatant>(game: DropZoneFlareRuntime<Tile, Combatant>): void {
    const waypoint = Number(this.action.params[6]);
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (!tile) {
      console.warn(`No valid location found for waypoint ${waypoint}. Skipping action ${this.getDebugName()}.`);
      return;
    }

    const localPlayer = game.localPlayer;
    if (localPlayer) {
      game.mapShroudTrait.getPlayerShroud(localPlayer)?.revealAround(
        tile,
        game.rules.audioVisual.dropZoneRadius ?? 0,
      );
    }

    const animation = game.rules.audioVisual.dropZoneAnim;
    if (animation) game.events.dispatch(new TriggerAnimEvent(animation, tile));
    else console.warn(`No DropZoneAnim configured. Skipping flare animation for action ${this.getDebugName()}.`);
  }
}

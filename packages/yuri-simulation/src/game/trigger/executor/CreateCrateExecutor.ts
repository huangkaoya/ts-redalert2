import { PowerupType } from '../../type/PowerupType';
import { TriggerExecutor, type TriggerActionWithParams, type TriggerRef } from '../TriggerExecutor';

type CratePowerup = { type: PowerupType; data?: string; [key: string]: unknown };
type CrateRuntime<Tile> = {
  gameOpts: { cratesAppear: boolean };
  map: { getTileAtWaypoint(waypoint: string | number): Tile | undefined };
  rules: { powerups: { powerups: CratePowerup[] } };
  crateGeneratorTrait: {
    spawnCrateAt(tile: Tile, powerup: CratePowerup, game: CrateRuntime<Tile>, value: number, cratesAppear: boolean): void;
    spawnRandomCrateAt(tile: Tile, game: CrateRuntime<Tile>, value: number, cratesAppear: boolean): void;
  };
};
type CrateSelector<Tile> = PowerupType | ((game: CrateRuntime<Tile>) => CratePowerup | undefined) | undefined;

const crateTypes = new Map<number, CrateSelector<unknown>>([
  [0, (game) => {
    const powerup = game.rules.powerups.powerups.find((candidate) => candidate.type === PowerupType.Money);
    return powerup ? { ...powerup, data: '5000' } : void 0;
  }],
  [1, PowerupType.Unit], [2, PowerupType.HealBase], [3, PowerupType.Cloak], [4, PowerupType.Explosion], [5, PowerupType.Napalm], [6, PowerupType.Money], [7, PowerupType.Darkness], [8, PowerupType.Reveal], [9, PowerupType.Armor], [10, PowerupType.Speed], [11, PowerupType.Firepower], [12, PowerupType.ICBM], [13, void 0], [14, PowerupType.Veteran], [15, void 0], [16, PowerupType.Gas], [17, PowerupType.Tiberium], [18, void 0],
]);

let __export_CreateCrateExecutor: typeof s;
class s extends TriggerExecutor<TriggerActionWithParams, TriggerRef> {
  execute<Tile>(game: CrateRuntime<Tile>): void {
    const crateType = Number(this.action.params[1]);
    const waypoint = this.action.params[6];
    const cratesAppear = game.gameOpts.cratesAppear;
    const tile = game.map.getTileAtWaypoint(waypoint);
    if (tile) {
      if (crateTypes.has(crateType)) {
        const selector = crateTypes.get(crateType) as CrateSelector<Tile>;
        const powerup = 'function' == typeof selector ? selector(game) : game.rules.powerups.powerups.find((candidate) => candidate.type === selector);
        powerup && game.crateGeneratorTrait.spawnCrateAt(tile, powerup, game, 3, cratesAppear);
      } else game.crateGeneratorTrait.spawnRandomCrateAt(tile, game, 3, cratesAppear);
    } else console.warn(`No valid location found for waypoint ${waypoint}. ` + `Skipping action ${this.getDebugName()}.`);
  }
}
__export_CreateCrateExecutor = s;
export { __export_CreateCrateExecutor as CreateCrateExecutor };

import { fnv32a } from '../../util/math';
import type { Game } from '../Game';
import type { GamePlayer } from '../GameContracts';
import type { PrngLike } from '../Prng';
import { NotifyTick } from '../trait/interface/NotifyTick';
import { nextNativeHouseStrategyTick } from './NativeHouseStrategyClock';

/** Campaign HouseClass::AI_Building_Strategy's authored mode four. */
export class CampaignHouseStrategy {
  private readonly nextTicks = new Map<GamePlayer, number>();
  private readonly liquidating = new Set<GamePlayer>();

  constructor(private readonly game: InstanceType<typeof Game>, private readonly prng: PrngLike) {}

  requestFireSale(owner: GamePlayer): void {
    // Action 9 only writes the emergency mode, without resetting the timer.
    this.liquidating.add(owner);
  }

  isLiquidating(owner: GamePlayer): boolean {
    return this.liquidating.has(owner) && owner.isAi && !owner.scenarioPlayerControl && !owner.scenarioMultiplayPassive;
  }

  [NotifyTick.onTick](): void {
    const tick = this.game.currentTick;
    for (const owner of this.game.getAllPlayers()) {
      if (!owner.isAi || owner.scenarioPlayerControl || owner.scenarioMultiplayPassive || owner.isObserver) continue;
      if (tick < (this.nextTicks.get(owner) ?? 0)) continue;
      if (this.liquidating.has(owner)) {
        for (const building of owner.buildings) this.game.sellTrait.sellBack(building);
        this.game.scenarioTeamRuntime?.orderNativeHouseHunt(owner);
      }
      this.nextTicks.set(owner, nextNativeHouseStrategyTick(tick, (min, max) => this.prng.generateRandomInt(min, max)));
    }
  }

  getHash(): number {
    return fnv32a(this.game.getAllPlayers().flatMap(owner => [this.nextTicks.get(owner) ?? -1, Number(this.liquidating.has(owner))]));
  }

  debugGetState(): Array<{ owner: string; nextStrategyTick: number; liquidating: boolean }> {
    return this.game.getAllPlayers().map(owner => ({
      owner: owner.scenarioHouseName ?? owner.name,
      nextStrategyTick: this.nextTicks.get(owner) ?? 0,
      liquidating: this.liquidating.has(owner),
    }));
  }
}

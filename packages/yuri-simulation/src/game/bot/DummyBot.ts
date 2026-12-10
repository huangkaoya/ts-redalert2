import { OrderType } from '../order/OrderType';
import { Bot } from './Bot';

export enum DummyBotState {
  Initial,
  Deployed,
  Attacking,
  Defeated,
}
export interface DummyBotUnit {
  name: string;
  constructionYard: boolean;
  isSelectableCombatant: boolean;
}
export interface DummyBotActions {
  orderUnits(units: DummyBotUnit[], orderType: OrderType): void;
  quitGame(): void;
}
export interface DummyBotGame {
  getTickRate(): number;
  getPlayers(): string[];
  areAlliedPlayers(first: string, second: string): boolean;
  getCurrentTick(): number;
  getGeneralRules(): { baseUnit: string[] };
  getVisibleUnits(player: string, relation: 'self', predicate: (unit: DummyBotUnit) => boolean): DummyBotUnit[];
}

class a extends Bot<DummyBotGame, DummyBotActions> {
  botState = DummyBotState.Initial;
  tickRatio!: number;
  enemyPlayers!: string[];

  onGameStart(t: DummyBotGame): void {
    const e = t.getTickRate();
    ((this.tickRatio = Math.ceil(e / 5)),
      (this.enemyPlayers = t.getPlayers().filter((e) => e !== this.name && !t.areAlliedPlayers(this.name, e))));
  }
  onGameTick(e: DummyBotGame): void {
    if (e.getCurrentTick() % this.tickRatio == 0)
      switch (this.botState) {
        case DummyBotState.Initial: {
          const i = e.getGeneralRules().baseUnit;
          if (e.getVisibleUnits(this.name, 'self', (e) => e.constructionYard).length) {
            this.botState = DummyBotState.Deployed;
            break;
          }
          const t = e.getVisibleUnits(this.name, 'self', (e) => i.includes(e.name));
          t.length && this.actionsApi!.orderUnits([t[0]], OrderType.DeploySelected);
          break;
        }
        case DummyBotState.Deployed:
          break;
        case DummyBotState.Attacking:
          e.getVisibleUnits(this.name, 'self', (e) => e.isSelectableCombatant).length ||
            ((this.botState = DummyBotState.Defeated), this.actionsApi!.quitGame());
      }
  }
}
export const DummyBot: typeof a = a;
export type DummyBot = a;

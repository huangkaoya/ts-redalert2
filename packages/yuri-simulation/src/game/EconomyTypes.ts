export interface EconomyPlayer {
  isNeutral: boolean;
  credits: number;
  creditsGained: number;
}

export type NeutralPlayer = Pick<EconomyPlayer, 'isNeutral'>;
export type CreditPlayer = Pick<EconomyPlayer, 'credits'>;

export interface CashProductionRules {
  produceCashStartup: number;
  produceCashAmount: number;
  produceCashDelay: number;
}

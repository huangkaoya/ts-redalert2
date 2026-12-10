export type VictoryProductId = 'ranked_double' | 'reclassification' | 'lobby_horn';

export type VictoryShopHumanVerification = {
  provider: 'tencent';
  ticket: string;
  randstr: string;
};

export type VictoryShopClientConfig = {
  humanVerificationRequired: boolean;
  victoryShopCaptchaAppId: string | null;
  devLoginEnabled: boolean;
};

export type VictoryProduct = {
  id: VictoryProductId;
  name: string;
  price: number;
  kind: 'activation' | 'consumable';
  description: string;
  effect: string;
  notice: string;
};

export type VictoryGameLink = {
  id: string;
  gameUsername: string;
  verificationMethod: string;
  verifiedAt: string;
  createdAt: string;
};

export type VictoryInventoryItem = {
  gameUsername: string;
  productId: VictoryProductId;
  quantity: number;
  updatedAt: string;
};

export type VictoryActivation = {
  id: string;
  gameUsername: string;
  productId: VictoryProductId;
  seasonId: string;
  status: 'pending' | 'active';
  activatedAt: string;
  consumedAt?: string;
};

export type VictoryLedgerEntry = {
  delta: number;
  balanceAfter: number;
  reason: string;
  reference: string;
  createdAt: string;
};

export type VictoryShopState = {
  account: {
    balance: number;
    lifetimeEarned: number;
    lifetimeSpent: number;
  };
  feedbackUser: {
    id: string;
    email: string;
    emailVerifiedAt: string;
  };
  products: VictoryProduct[];
  earningWays: Array<{ title: string; description: string; status: string }>;
  links: VictoryGameLink[];
  inventory: VictoryInventoryItem[];
  activations: VictoryActivation[];
  ledger: VictoryLedgerEntry[];
  gameLinkLimit: number;
  devMode: boolean;
};

export type CreditTransactionType =
  | 'AD_REWARD'
  | 'CARD_UNLOCK'
  | 'COLLECTION_MILESTONE';

export interface CreditTransaction {
  id: string;
  idempotencyKey: string;
  type: CreditTransactionType;
  amount: number;
  balanceAfter: number;
  referenceId: string | null;
  createdAt: number;
}

export interface WalletState {
  schemaVersion: number;
  balance: number;
  updatedAt: number;
}

export interface CreditRulesConfig {
  unlockCost: number;
  rewardPerAd: number;
}

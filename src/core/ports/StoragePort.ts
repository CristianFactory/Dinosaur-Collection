import type { UserCollectionEntry } from '../types/card';
import type { ClaimedMilestone } from '../types/collection';
import type { CreditTransaction, WalletState } from '../types/credits';
import type { QuizProgressEntry } from '../types/quiz';

export interface UserProgressSnapshot {
  wallet: WalletState;
  transactions: readonly CreditTransaction[];
  inventory: Record<string, UserCollectionEntry>;
  claimedMilestones: Record<string, ClaimedMilestone>;
  quizProgress: Record<string, QuizProgressEntry>;
}

export interface CommitRewardParams {
  transaction: CreditTransaction;
}

export interface CommitUnlockParams {
  transaction: CreditTransaction;
  collectionId: string;
  cardId: string;
  unlockedAt: number;
}

export interface RecordQuizAttemptParams {
  cardId: string;
  answeredCorrectly: boolean;
  attemptedAt: number;
}

export interface ClaimMilestoneParams {
  milestoneId: string;
  collectionId: string;
  claimedAt: number;
  rewardTransaction?: CreditTransaction;
}

export interface StoragePort {
  initialize(): Promise<void>;
  loadProgress(): Promise<UserProgressSnapshot>;
  hasIdempotencyKey(idempotencyKey: string): Promise<boolean>;
  commitRewardTransaction(params: CommitRewardParams): Promise<WalletState>;
  commitUnlockTransaction(
    params: CommitUnlockParams,
  ): Promise<{ wallet: WalletState; entry: UserCollectionEntry }>;
  recordQuizAttempt(params: RecordQuizAttemptParams): Promise<QuizProgressEntry>;
  claimMilestone(params: ClaimMilestoneParams): Promise<WalletState>;
  resetAll(): Promise<void>;
}

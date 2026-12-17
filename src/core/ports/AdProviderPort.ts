export type AdFlowErrorCode =
  | 'AD_NOT_READY'
  | 'AD_LOAD_FAILED'
  | 'AD_SHOW_FAILED'
  | 'AD_NETWORK_UNAVAILABLE'
  | 'AD_ALREADY_IN_PROGRESS'
  | 'UNKNOWN_ERROR';

export type AdRewardResult =
  | {
      status: 'REWARDED';
      attemptId: string;
      rewardAmount: number;
    }
  | {
      status: 'CANCELLED';
      attemptId: string;
    }
  | {
      status: 'FAILED';
      attemptId: string;
      errorCode: AdFlowErrorCode;
      message?: string;
    };

export interface AdProviderPort {
  initialize(): Promise<void>;
  isRewardedReady(): Promise<boolean>;
  preloadRewardedAd(): Promise<void>;
  showRewardedAd(attemptId: string): Promise<AdRewardResult>;
}

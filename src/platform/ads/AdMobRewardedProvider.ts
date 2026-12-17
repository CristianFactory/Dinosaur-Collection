import {
  AdmobConsentStatus,
  MaxAdContentRating,
  RewardAdPluginEvents,
  type AdMobError,
  type AdMobPlugin,
  type AdMobRewardItem,
  type AdmobConsentInfo,
  type AdmobConsentRequestOptions,
} from '@capacitor-community/admob';
import type { PluginListenerHandle } from '@capacitor/core';
import type { AdProviderPort, AdRewardResult } from '@/src/core';

/** Google Mobile Ads official Android Rewarded Video test ad unit ID. */
export const GOOGLE_TEST_REWARDED_AD_UNIT_ID =
  'ca-app-pub-3940256099942544/5224354917';

export type AdMobEnvironment = 'test' | 'production';

export interface AdMobRewardedProviderConfig {
  environment: AdMobEnvironment;
  /** Must be explicitly enabled when ready for live SDK calls on Android. */
  allowRealAds?: boolean;
  productionAdUnitId?: string;
  testAdUnitId?: string;
  rewardAmount?: number;
  testingDevices?: string[];
  tagForUnderAgeOfConsent?: boolean;
  admobPlugin?: AdMobPlugin;
}

export class AdMobRewardedProvider implements AdProviderPort {
  private readonly config: Required<
    Pick<
      AdMobRewardedProviderConfig,
      'environment' | 'allowRealAds' | 'rewardAmount' | 'testAdUnitId'
    >
  > &
    Omit<
      AdMobRewardedProviderConfig,
      'environment' | 'allowRealAds' | 'rewardAmount' | 'testAdUnitId'
    >;

  private admobPlugin?: AdMobPlugin;
  private initialized = false;
  private adLoaded = false;
  private showInProgress = false;
  private lastConsentInfo: AdmobConsentInfo | null = null;
  private readonly processedAttempts = new Set<string>();

  constructor(config: AdMobRewardedProviderConfig) {
    if (
      config.environment === 'production' &&
      config.allowRealAds &&
      !config.productionAdUnitId
    ) {
      throw new Error(
        'productionAdUnitId is required when production real ads are enabled',
      );
    }

    this.config = {
      ...config,
      allowRealAds: config.allowRealAds ?? false,
      rewardAmount: config.rewardAmount ?? 1,
      testAdUnitId: config.testAdUnitId ?? GOOGLE_TEST_REWARDED_AD_UNIT_ID,
    };
    this.admobPlugin = config.admobPlugin;
  }

  public isRealAdsEnabled(): boolean {
    return this.config.allowRealAds;
  }

  public getActiveAdUnitId(): string {
    if (this.config.environment === 'production' && this.config.allowRealAds) {
      return this.config.productionAdUnitId as string;
    }
    return this.config.testAdUnitId;
  }

  private async getPlugin(): Promise<AdMobPlugin> {
    if (this.admobPlugin) {
      return this.admobPlugin;
    }
    const mod = await import('@capacitor-community/admob');
    this.admobPlugin = mod.AdMob;
    return this.admobPlugin;
  }

  private assertLiveSdkEnabled(): void {
    if (!this.config.allowRealAds) {
      throw new Error(
        'AdMobRewardedProvider is disabled in development mode (allowRealAds is false)',
      );
    }
  }

  public async initialize(): Promise<void> {
    this.assertLiveSdkEnabled();
    if (this.initialized) {
      return;
    }

    const admob = await this.getPlugin();
    const isTesting = this.config.environment !== 'production';

    await admob.initialize({
      initializeForTesting: isTesting,
      testingDevices: isTesting ? this.config.testingDevices : undefined,
      tagForChildDirectedTreatment: false,
      tagForUnderAgeOfConsent: this.config.tagForUnderAgeOfConsent ?? false,
      maxAdContentRating: MaxAdContentRating.Teen,
    });

    this.initialized = true;
  }

  public async prepareConsent(
    options?: AdmobConsentRequestOptions,
  ): Promise<AdmobConsentInfo> {
    this.assertLiveSdkEnabled();
    const admob = await this.getPlugin();

    const info = await admob.requestConsentInfo(options);
    this.lastConsentInfo = info;

    if (
      info.isConsentFormAvailable &&
      info.status === AdmobConsentStatus.REQUIRED
    ) {
      const updated = await admob.showConsentForm();
      this.lastConsentInfo = updated;
      return updated;
    }

    return info;
  }

  public getLastConsentInfo(): AdmobConsentInfo | null {
    return this.lastConsentInfo;
  }

  public async showPrivacyOptionsForm(): Promise<void> {
    this.assertLiveSdkEnabled();
    const admob = await this.getPlugin();
    await admob.showPrivacyOptionsForm();
  }

  public async isRewardedReady(): Promise<boolean> {
    if (!this.config.allowRealAds) {
      return false;
    }
    return this.adLoaded;
  }

  public async preloadRewardedAd(): Promise<void> {
    this.assertLiveSdkEnabled();
    if (!this.initialized) {
      await this.initialize();
    }

    const admob = await this.getPlugin();
    const isTesting = this.config.environment !== 'production';

    await admob.prepareRewardVideoAd({
      adId: this.getActiveAdUnitId(),
      isTesting,
    });
    this.adLoaded = true;
  }

  public async showRewardedAd(attemptId: string): Promise<AdRewardResult> {
    if (!this.config.allowRealAds) {
      return {
        status: 'FAILED',
        attemptId,
        errorCode: 'AD_NOT_READY',
        message: 'AdMob real ads are disabled in this build phase',
      };
    }

    if (this.showInProgress) {
      return {
        status: 'FAILED',
        attemptId,
        errorCode: 'AD_ALREADY_IN_PROGRESS',
        message: 'A rewarded ad is already being shown',
      };
    }

    if (this.processedAttempts.has(attemptId)) {
      return {
        status: 'FAILED',
        attemptId,
        errorCode: 'AD_SHOW_FAILED',
        message: `Duplicate AdMob attempt "${attemptId}" rejected`,
      };
    }

    this.showInProgress = true;
    const handles: PluginListenerHandle[] = [];

    try {
      if (!this.initialized) {
        await this.initialize();
      }

      if (!this.adLoaded) {
        try {
          await this.preloadRewardedAd();
        } catch (loadErr) {
          return {
            status: 'FAILED',
            attemptId,
            errorCode: 'AD_LOAD_FAILED',
            message:
              loadErr instanceof Error ? loadErr.message : 'Failed to load ad',
          };
        }
      }

      const admob = await this.getPlugin();

      let rewardEarned = false;
      let earnedItem: AdMobRewardItem | null = null;
      let showFailure: AdMobError | null = null;

      let resolveDismissed!: () => void;
      const dismissedPromise = new Promise<void>((resolve) => {
        resolveDismissed = resolve;
      });

      handles.push(
        await admob.addListener(
          RewardAdPluginEvents.Rewarded,
          (reward: AdMobRewardItem) => {
            rewardEarned = true;
            earnedItem = reward;
          },
        ),
      );

      handles.push(
        await admob.addListener(RewardAdPluginEvents.Dismissed, () => {
          resolveDismissed();
        }),
      );

      handles.push(
        await admob.addListener(
          RewardAdPluginEvents.FailedToShow,
          (err: AdMobError) => {
            showFailure = err;
            resolveDismissed();
          },
        ),
      );

      this.adLoaded = false;

      try {
        await admob.showRewardVideoAd();
      } catch (showErr) {
        if (!showFailure) {
          return {
            status: 'FAILED',
            attemptId,
            errorCode: 'AD_SHOW_FAILED',
            message:
              showErr instanceof Error
                ? showErr.message
                : 'Failed to show rewarded ad',
          };
        }
      }

      // Wait for Dismissed or FailedToShow event so early close cannot bypass Rewarded check
      await dismissedPromise;

      if (showFailure) {
        return {
          status: 'FAILED',
          attemptId,
          errorCode: 'AD_SHOW_FAILED',
          message: (showFailure as AdMobError).message,
        };
      }

      // Strict check: Dismissed NEVER grants credits unless Rewarded fired
      if (!rewardEarned || !earnedItem) {
        return {
          status: 'CANCELLED',
          attemptId,
        };
      }

      this.processedAttempts.add(attemptId);
      return {
        status: 'REWARDED',
        attemptId,
        rewardAmount: this.config.rewardAmount,
      };
    } finally {
      this.showInProgress = false;
      await Promise.all(
        handles.map((handle) => handle.remove().catch(() => undefined)),
      );
    }
  }
}

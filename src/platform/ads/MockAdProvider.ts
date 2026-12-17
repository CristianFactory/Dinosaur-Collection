import type { AdProviderPort, AdRewardResult } from '@/src/core';

export type MockAdScenario =
  | 'REWARDED'
  | 'CANCELLED'
  | 'LOAD_ERROR'
  | 'SHOW_ERROR'
  | 'NOT_READY';

export type MockAdLifecycleState =
  | 'IDLE'
  | 'LOADING'
  | 'READY'
  | 'SHOWING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ERROR';

export interface MockAdProviderOptions {
  rewardAmount?: number;
  loadDelayMs?: number;
  watchDurationMs?: number;
  defaultScenario?: MockAdScenario;
  onStateChange?: (state: MockAdLifecycleState) => void;
}

export class MockAdProvider implements AdProviderPort {
  private readonly rewardAmount: number;
  private readonly loadDelayMs: number;
  private readonly watchDurationMs: number;
  private readonly onStateChange?: (state: MockAdLifecycleState) => void;

  private defaultScenario: MockAdScenario;
  private scenarioQueue: MockAdScenario[] = [];
  private lifecycleState: MockAdLifecycleState = 'IDLE';
  private adReady = false;
  private showing = false;
  private readonly completedAttemptIds = new Set<string>();

  constructor(options: MockAdProviderOptions = {}) {
    this.rewardAmount = options.rewardAmount ?? 1;
    this.loadDelayMs = options.loadDelayMs ?? 0;
    this.watchDurationMs = options.watchDurationMs ?? 0;
    this.defaultScenario = options.defaultScenario ?? 'REWARDED';
    this.onStateChange = options.onStateChange;
  }

  private setState(next: MockAdLifecycleState): void {
    this.lifecycleState = next;
    this.onStateChange?.(next);
  }

  public getLifecycleState(): MockAdLifecycleState {
    return this.lifecycleState;
  }

  public setNextScenario(scenario: MockAdScenario): void {
    this.scenarioQueue.push(scenario);
  }

  public setDefaultScenario(scenario: MockAdScenario): void {
    this.defaultScenario = scenario;
  }

  private peekScenario(): MockAdScenario {
    return this.scenarioQueue[0] ?? this.defaultScenario;
  }

  private consumeScenario(): MockAdScenario {
    return this.scenarioQueue.shift() ?? this.defaultScenario;
  }

  public async initialize(): Promise<void> {
    this.setState('IDLE');
  }

  public async isRewardedReady(): Promise<boolean> {
    return this.adReady;
  }

  public async preloadRewardedAd(): Promise<void> {
    this.setState('LOADING');
    if (this.loadDelayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, this.loadDelayMs));
    }

    const upcoming = this.peekScenario();
    if (upcoming === 'LOAD_ERROR') {
      this.consumeScenario();
      this.adReady = false;
      this.setState('ERROR');
      throw new Error('Simulated rewarded ad load failure');
    }

    if (upcoming === 'NOT_READY') {
      this.adReady = false;
      this.setState('IDLE');
      return;
    }

    this.adReady = true;
    this.setState('READY');
  }

  public async showRewardedAd(attemptId: string): Promise<AdRewardResult> {
    if (this.showing) {
      return {
        status: 'FAILED',
        attemptId,
        errorCode: 'AD_ALREADY_IN_PROGRESS',
        message: 'Another rewarded ad is currently playing',
      };
    }

    if (this.completedAttemptIds.has(attemptId)) {
      return {
        status: 'FAILED',
        attemptId,
        errorCode: 'AD_SHOW_FAILED',
        message: `Attempt "${attemptId}" has already been processed`,
      };
    }

    this.showing = true;
    try {
      const scenario = this.consumeScenario();

      if (scenario === 'NOT_READY') {
        this.adReady = false;
        this.setState('ERROR');
        return {
          status: 'FAILED',
          attemptId,
          errorCode: 'AD_NOT_READY',
          message: 'Simulated ad is not ready to show',
        };
      }

      if (scenario === 'LOAD_ERROR') {
        this.adReady = false;
        this.setState('ERROR');
        return {
          status: 'FAILED',
          attemptId,
          errorCode: 'AD_LOAD_FAILED',
          message: 'Simulated ad failed to load',
        };
      }

      if (!this.adReady) {
        this.setState('LOADING');
        if (this.loadDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, this.loadDelayMs));
        }
        this.adReady = true;
        this.setState('READY');
      }

      this.setState('SHOWING');
      if (this.watchDurationMs > 0) {
        await new Promise((resolve) =>
          setTimeout(resolve, this.watchDurationMs),
        );
      }

      this.adReady = false;

      if (scenario === 'SHOW_ERROR') {
        this.setState('ERROR');
        return {
          status: 'FAILED',
          attemptId,
          errorCode: 'AD_SHOW_FAILED',
          message: 'Simulated playback failure during rewarded ad',
        };
      }

      if (scenario === 'CANCELLED') {
        this.setState('CANCELLED');
        return {
          status: 'CANCELLED',
          attemptId,
        };
      }

      this.completedAttemptIds.add(attemptId);
      this.setState('COMPLETED');
      return {
        status: 'REWARDED',
        attemptId,
        rewardAmount: this.rewardAmount,
      };
    } finally {
      this.showing = false;
    }
  }
}

import { Capacitor } from '@capacitor/core';
import {
  CollectionEngine,
  EngineError,
  type AdProviderPort,
  type ClaimedMilestone,
  type CollectionProgressStats,
  type CreditTransaction,
  type QuizOptionIndex,
  type QuizProgressEntry,
  type StoragePort,
  type UnlockResult,
  type UserCollectionEntry,
} from '@/src/core';
import {
  AdMobRewardedProvider,
  createDefaultPreferences,
  createStorageAdapter,
  I18nService,
  MockAdProvider,
  type AppDictionary,
  type AppLocale,
  type AppPreferences,
  type MockAdScenario,
} from '@/src/platform';
import {
  checkDinosaurQuestionAnswer,
  DINOSAUR_CARDS,
  DINOSAUR_QUESTIONS,
  DINOSAUR_THEME_PACK,
  getDinosaurById,
  getQuestionForDinosaur,
  type DinosaurMetadata,
} from '@/src/themes/dinosaurs';
import { MuseumAudio } from '../audio/MuseumAudio';
import {
  computeAppStatistics,
  getDailyQuestionCardId,
  getTodayDateKey,
  selectFeaturedCardId,
  type CollectionRarityFilter,
  type CollectionSortBy,
  type CollectionStatusFilter,
  type ComputedAppStats,
} from './collectionSelectors';

export interface CollectionFilterState {
  search: string;
  statusFilter: CollectionStatusFilter;
  rarityFilter: CollectionRarityFilter;
  sortBy: CollectionSortBy;
}

export type MainTabId = 'home' | 'collection' | 'discover' | 'learn' | 'profile';
export type LearnMode = 'daily' | 'unlocked' | 'free' | 'failed';

export interface ActiveQuizEvaluation {
  cardId: string;
  questionId: string;
  selectedIndex: QuizOptionIndex;
  correctIndex: QuizOptionIndex;
  isCorrect: boolean;
  explanation: string;
}

export interface StatusNotice {
  kind: 'success' | 'info' | 'error';
  text: string;
}

export interface PreferencesCapableStorage extends StoragePort {
  loadPreferences?: () => Promise<AppPreferences | null>;
  savePreferences?: (prefs: AppPreferences) => Promise<void>;
}

export interface AppControllerOptions {
  storage?: PreferencesCapableStorage;
  adProvider?: AdProviderPort;
  rng?: () => number;
  audio?: MuseumAudio;
  now?: () => Date;
}

export interface AppStateSnapshot {
  initialized: boolean;
  initError: string | null;
  activeTab: MainTabId;
  locale: AppLocale;
  dictionary: AppDictionary;
  preferences: AppPreferences;
  balance: number;
  unlockCost: number;
  transactions: readonly CreditTransaction[];
  inventory: Record<string, UserCollectionEntry>;
  claimedMilestones: Record<string, ClaimedMilestone>;
  progress: CollectionProgressStats;
  stats: ComputedAppStats;
  quizProgress: Record<string, QuizProgressEntry>;
  featuredCardId: string;
  featuredMode: 'last_unlocked' | 'random_unlocked' | 'catalog_preview';
  selectedSpecimenId: string | null;
  isCreditsModalOpen: boolean;
  unlockInFlight: boolean;
  activeDiscoveryOpening: {
    result: UnlockResult<DinosaurMetadata>;
    recovered: boolean;
  } | null;
  lastUnlockResult: UnlockResult<DinosaurMetadata> | null;
  discoverError: string | null;
  adInFlight: boolean;
  adNotice: StatusNotice | null;
  isMockAdProvider: boolean;
  mockAdScenario: MockAdScenario;
  learnMode: LearnMode;
  currentQuestionCardId: string | null;
  activeQuestionResult: ActiveQuizEvaluation | null;
  dailyCompletedToday: boolean;
  collectionFilters: CollectionFilterState;
}

function createAttemptId(prefix: string): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}:${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}:${Date.now()}:${Math.random().toString(16).slice(2)}`;
}

export class AppController {
  private readonly storage: PreferencesCapableStorage;
  private readonly adProvider: AdProviderPort;
  private readonly engine: CollectionEngine<DinosaurMetadata>;
  private readonly i18n: I18nService;
  private readonly audio: MuseumAudio;
  private readonly rng: () => number;
  private readonly now: () => Date;

  private readonly listeners = new Set<(snapshot: AppStateSnapshot) => void>();
  private state: AppStateSnapshot;
  private mockAdScenario: MockAdScenario = 'REWARDED';
  private discoveryOpeningCanDismiss = false;

  constructor(options: AppControllerOptions = {}) {
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? (() => new Date());
    this.storage =
      options.storage ??
      (createStorageAdapter({
        databaseName: 'dinosaur_collection_v1',
      }) as PreferencesCapableStorage);

    if (options.adProvider) {
      this.adProvider = options.adProvider;
    } else if (Capacitor.isNativePlatform()) {
      // Production guard: keep allowRealAds=false until AdMob IDs and native setup are validated
      this.adProvider = new AdMobRewardedProvider({
        environment: 'production',
        allowRealAds: false,
        rewardAmount: DINOSAUR_THEME_PACK.creditRules.rewardPerAd,
      });
    } else {
      this.adProvider = new MockAdProvider({
        rewardAmount: DINOSAUR_THEME_PACK.creditRules.rewardPerAd,
        loadDelayMs: 180,
        watchDurationMs: 650,
      });
    }

    this.engine = new CollectionEngine<DinosaurMetadata>({
      theme: DINOSAUR_THEME_PACK,
      storage: this.storage,
      rng: this.rng,
    });
    this.i18n = new I18nService('es', 'es');
    this.audio = options.audio ?? new MuseumAudio();

    const defaultPrefs = createDefaultPreferences(this.now().getTime());
    const initialProgress: CollectionProgressStats = {
      collectionId: DINOSAUR_THEME_PACK.collections[0].id,
      totalCards: DINOSAUR_CARDS.length,
      uniqueUnlocked: 0,
      completionPercentage: 0,
      totalCopiesObtained: 0,
      totalDuplicates: 0,
      byRarity: {
        common: { rarity: 'common', unlockedUnique: 0, totalAvailable: 35, totalDuplicates: 0 },
        uncommon: { rarity: 'uncommon', unlockedUnique: 0, totalAvailable: 25, totalDuplicates: 0 },
        rare: { rarity: 'rare', unlockedUnique: 0, totalAvailable: 18, totalDuplicates: 0 },
        epic: { rarity: 'epic', unlockedUnique: 0, totalAvailable: 12, totalDuplicates: 0 },
        legendary: { rarity: 'legendary', unlockedUnique: 0, totalAvailable: 7, totalDuplicates: 0 },
        mythic: { rarity: 'mythic', unlockedUnique: 0, totalAvailable: 3, totalDuplicates: 0 },
      },
    };

    this.state = {
      initialized: false,
      initError: null,
      activeTab: 'home',
      locale: 'es',
      dictionary: this.i18n.getDictionary(),
      preferences: defaultPrefs,
      balance: 0,
      unlockCost: this.engine.getUnlockCost(),
      transactions: [],
      inventory: {},
      claimedMilestones: {},
      progress: initialProgress,
      stats: {
        progress: initialProgress,
        currentBalance: 0,
        creditsEarned: 0,
        creditsSpent: 0,
        adsCompleted: 0,
        questionsAnswered: 0,
        correctAnswers: 0,
        correctPercentage: 0,
        failedQuestionIds: [],
        masteredQuestionIds: [],
      },
      quizProgress: {},
      featuredCardId: DINOSAUR_CARDS[0].id,
      featuredMode: 'catalog_preview',
      selectedSpecimenId: null,
      isCreditsModalOpen: false,
      unlockInFlight: false,
      activeDiscoveryOpening: null,
      lastUnlockResult: null,
      discoverError: null,
      adInFlight: false,
      adNotice: null,
      isMockAdProvider: this.adProvider instanceof MockAdProvider,
      mockAdScenario: 'REWARDED',
      learnMode: 'daily',
      currentQuestionCardId: getDailyQuestionCardId(DINOSAUR_CARDS, this.now()),
      activeQuestionResult: null,
      dailyCompletedToday: false,
      collectionFilters: {
        search: '',
        statusFilter: 'all',
        rarityFilter: 'all',
        sortBy: 'number',
      },
    };
  }

  public getSnapshot(): AppStateSnapshot {
    return this.state;
  }

  public getI18n(): I18nService {
    return this.i18n;
  }

  public getAudio(): MuseumAudio {
    return this.audio;
  }

  public subscribe(listener: (snapshot: AppStateSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(partial?: Partial<AppStateSnapshot>): void {
    if (partial) {
      this.state = { ...this.state, ...partial };
    }
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  public async initialize(): Promise<void> {
    try {
      await this.engine.initialize();
      if (this.adProvider instanceof MockAdProvider) {
        await this.adProvider.initialize();
        await this.adProvider.preloadRewardedAd().catch(() => undefined);
      }

      const persistedPrefs = this.storage.loadPreferences
        ? await this.storage.loadPreferences()
        : null;
      const preferences = persistedPrefs ?? createDefaultPreferences(this.now().getTime());
      if (!persistedPrefs && this.storage.savePreferences) {
        await this.storage.savePreferences(preferences);
      }

      this.i18n.setLocale(preferences.locale);
      this.audio.configure({
        soundEnabled: preferences.soundEnabled,
        musicEnabled: preferences.musicEnabled,
      });

      // CollectionEngine already loaded the complete SQLite snapshot during initialize().
      // Reusing its in-memory state avoids a second native SQLite read during startup.
      const inventory = this.engine.getAllInventory();
      const quizProgress = this.engine.getQuizProgress();
      let recoveredOpening: {
        result: UnlockResult<DinosaurMetadata>;
        recovered: boolean;
      } | null = null;
      let resolvedPreferences = preferences;

      if (preferences.pendingDiscovery) {
        const pending = preferences.pendingDiscovery;
        const card = getDinosaurById(pending.cardId);
        const invEntry = inventory[pending.cardId];
        if (card && invEntry && invEntry.count > 0) {
          recoveredOpening = {
            recovered: true,
            result: {
              card,
              isNew: pending.isNew,
              totalOwnedCount: pending.totalOwnedCount,
              duplicateCount: pending.duplicateCount,
              remainingBalance: pending.remainingBalance,
              transactionId: pending.transactionId,
            },
          };
          this.discoveryOpeningCanDismiss = true;
        } else {
          resolvedPreferences = { ...preferences, pendingDiscovery: null };
          await this.persistPreferences(resolvedPreferences);
        }
      }

      const featured = selectFeaturedCardId(
        DINOSAUR_CARDS,
        inventory,
        null,
        this.rng,
      );

      this.refreshEngineAndStats({
        initialized: true,
        initError: null,
        locale: resolvedPreferences.locale,
        dictionary: this.i18n.getDictionary(),
        preferences: resolvedPreferences,
        quizProgress,
        featuredCardId: featured.cardId,
        featuredMode: featured.mode,
        activeDiscoveryOpening: recoveredOpening,
        lastUnlockResult: recoveredOpening ? recoveredOpening.result : null,
        currentQuestionCardId: getDailyQuestionCardId(DINOSAUR_CARDS, this.now()),
        dailyCompletedToday:
          resolvedPreferences.dailyQuestionDateKey === getTodayDateKey(this.now()),
      });
    } catch (error) {
      // Preserve the native storage cause instead of hiding it behind STORAGE_ERROR.
      // This diagnostic is shown on the startup screen so Android failures can be
      // identified without requiring the user to inspect Logcat.
      const causeMessages: string[] = [];
      let current: unknown = error;
      const seen = new Set<unknown>();
      while (current && !seen.has(current) && causeMessages.length < 6) {
        seen.add(current);
        const currentMessage =
          current instanceof Error ? current.message : String(current);
        if (currentMessage && !causeMessages.includes(currentMessage)) {
          causeMessages.push(currentMessage);
        }
        current =
          current instanceof EngineError
            ? current.cause
            : current instanceof Error
              ? (current as Error & { cause?: unknown }).cause
              : undefined;
      }

      console.error('[Dinosaur Collection] Startup failed:', {
        error,
        causeMessages,
      });
      const code = error instanceof EngineError ? error.code : 'STORAGE_ERROR';
      const nativeDetail = causeMessages.find((message) =>
        /sqlite|database|connection|transaction|migration|permission|plugin|timeout|timed out|already|no such table|not open/i.test(message),
      );
      const diagnostic =
        nativeDetail && nativeDetail !== this.i18n.t('errors', code)
          ? `Android SQLite: ${nativeDetail}`
          : this.i18n.t('errors', code);

      this.emit({
        initialized: false,
        initError: diagnostic,
      });
    }
  }

  private refreshEngineAndStats(
    extra: Partial<AppStateSnapshot> = {},
    quizProgressOverride?: Record<string, QuizProgressEntry>,
  ): void {
    const preferences = extra.preferences ?? this.state.preferences;
    const quizProgress = quizProgressOverride ?? this.state.quizProgress;
    const progress = this.engine.getCollectionProgress();
    const stats = computeAppStatistics(this.engine, preferences, quizProgress);
    const transactions = this.engine.getTransactions().slice().reverse();

    this.emit({
      ...extra,
      balance: this.engine.getBalance(),
      transactions,
      inventory: this.engine.getAllInventory(),
      claimedMilestones: this.engine.getClaimedMilestones(),
      progress,
      stats,
      quizProgress,
      dailyCompletedToday:
        preferences.dailyQuestionDateKey === getTodayDateKey(this.now()),
    });
  }

  private async persistPreferences(nextPrefs: AppPreferences): Promise<void> {
    if (this.storage.savePreferences) {
      await this.storage.savePreferences(nextPrefs);
    }
  }

  public setActiveTab(tab: MainTabId): void {
    if (this.state.activeTab === tab) {
      return;
    }
    this.audio.playUiTap();
    this.emit({ activeTab: tab, discoverError: null });
  }

  public setCollectionFilters(partial: Partial<CollectionFilterState>): void {
    this.emit({
      collectionFilters: {
        ...this.state.collectionFilters,
        ...partial,
      },
    });
  }

  public resetCollectionFilters(): void {
    this.emit({
      collectionFilters: {
        search: '',
        statusFilter: 'all',
        rarityFilter: 'all',
        sortBy: 'number',
      },
    });
  }

  public openSpecimenDetail(cardId: string): void {
    this.audio.playUiTap();
    this.emit({ selectedSpecimenId: cardId });
  }

  public closeSpecimenDetail(): void {
    if (!this.state.selectedSpecimenId) {
      return;
    }
    this.emit({ selectedSpecimenId: null });
  }

  public openCreditsModal(): void {
    this.audio.playUiTap();
    this.emit({ isCreditsModalOpen: true });
  }

  public closeCreditsModal(): void {
    if (!this.state.isCreditsModalOpen) {
      return;
    }
    this.emit({ isCreditsModalOpen: false, adNotice: null });
  }

  /**
   * Handles hardware back button / browser back stack cleanly.
   * Returns true if an overlay or sub-tab was closed; false if already on Home.
   */
  public handleBackAction(): boolean {
    if (this.state.selectedSpecimenId) {
      this.closeSpecimenDetail();
      return true;
    }
    if (this.state.activeDiscoveryOpening) {
      if (this.discoveryOpeningCanDismiss) {
        void this.acknowledgeDiscoveryOpening();
      }
      return true;
    }
    if (this.state.isCreditsModalOpen) {
      this.closeCreditsModal();
      return true;
    }
    if (this.state.activeTab !== 'home') {
      this.emit({ activeTab: 'home' });
      return true;
    }
    return false;
  }

  public rotateFeaturedCard(): void {
    this.audio.playUiTap();
    const next = selectFeaturedCardId(
      DINOSAUR_CARDS,
      this.state.inventory,
      this.state.featuredCardId,
      this.rng,
    );
    this.emit({
      featuredCardId: next.cardId,
      featuredMode: next.mode,
    });
  }

  public setMockAdScenario(scenario: MockAdScenario): void {
    this.mockAdScenario = scenario;
    if (this.adProvider instanceof MockAdProvider) {
      this.adProvider.setDefaultScenario(scenario);
    }
    this.emit({ mockAdScenario: scenario });
  }

  public async watchRewardedAd(): Promise<void> {
    if (this.state.adInFlight || !this.state.initialized) {
      return;
    }

    this.emit({
      adInFlight: true,
      adNotice: {
        kind: 'info',
        text: this.i18n.t('ui', 'adLoading'),
      },
    });

    const attemptId = createAttemptId('ad');

    try {
      const result = await this.adProvider.showRewardedAd(attemptId);

      if (result.status === 'REWARDED') {
        const reward = await this.engine.grantAdReward(
          result.attemptId,
          result.rewardAmount,
        );
        this.audio.playRewardChime();
        this.refreshEngineAndStats({
          adInFlight: false,
          adNotice: {
            kind: 'success',
            text: this.i18n.t('ui', 'adRewardGranted', {
              amount: reward.transaction?.amount ?? result.rewardAmount,
            }),
          },
        });
        return;
      }

      if (result.status === 'CANCELLED') {
        this.emit({
          adInFlight: false,
          adNotice: {
            kind: 'info',
            text: this.i18n.t('ui', 'adCancelled'),
          },
        });
        return;
      }

      const errorText =
        result.errorCode === 'AD_NOT_READY' || result.errorCode === 'AD_LOAD_FAILED'
          ? `${this.i18n.t('errors', result.errorCode)} ${this.i18n.t('credits', 'adNoFillMessage')}`
          : this.i18n.t('errors', result.errorCode);

      this.emit({
        adInFlight: false,
        adNotice: {
          kind: 'error',
          text: errorText,
        },
      });
    } catch (error) {
      const code =
        error instanceof EngineError ? error.code : 'AD_SHOW_FAILED';
      this.emit({
        adInFlight: false,
        adNotice: {
          kind: 'error',
          text: this.i18n.t('errors', code),
        },
      });
    }
  }

  public async discoverRandomCard(): Promise<UnlockResult<DinosaurMetadata> | null> {
    if (
      this.state.unlockInFlight ||
      this.state.activeDiscoveryOpening ||
      !this.state.initialized
    ) {
      return null;
    }

    this.emit({ unlockInFlight: true, discoverError: null });

    try {
      const result = await this.engine.unlockRandomCard();
      this.discoveryOpeningCanDismiss = false;

      const nextPrefs: AppPreferences = {
        ...this.state.preferences,
        pendingDiscovery: {
          cardId: result.card.id,
          isNew: result.isNew,
          totalOwnedCount: result.totalOwnedCount,
          duplicateCount: result.duplicateCount,
          remainingBalance: result.remainingBalance,
          transactionId: result.transactionId,
          confirmedAt: this.now().getTime(),
        },
      };
      await this.persistPreferences(nextPrefs);

      this.refreshEngineAndStats({
        unlockInFlight: false,
        preferences: nextPrefs,
        activeDiscoveryOpening: { result, recovered: false },
        lastUnlockResult: result,
        discoverError: null,
        featuredCardId: result.card.id,
        featuredMode: 'last_unlocked',
      });
      return result;
    } catch (error) {
      const code =
        error instanceof EngineError ? error.code : 'UNKNOWN_ERROR';
      this.emit({
        unlockInFlight: false,
        discoverError: this.i18n.t('errors', code),
      });
      return null;
    }
  }

  public setDiscoveryOpeningCanDismiss(canDismiss: boolean): void {
    this.discoveryOpeningCanDismiss = canDismiss;
  }

  public async acknowledgeDiscoveryOpening(): Promise<void> {
    this.audio.stopOpeningAudio();
    this.discoveryOpeningCanDismiss = false;

    let nextPrefs = this.state.preferences;
    if (nextPrefs.pendingDiscovery) {
      nextPrefs = { ...nextPrefs, pendingDiscovery: null };
      await this.persistPreferences(nextPrefs);
    }

    this.emit({
      activeDiscoveryOpening: null,
      preferences: nextPrefs,
    });
  }

  public clearLastUnlockResult(): void {
    this.emit({ lastUnlockResult: null, discoverError: null });
  }

  public setLearnMode(mode: LearnMode, specificCardId?: string): void {
    this.audio.playUiTap();
    const nextCardId = specificCardId ?? this.pickQuestionIdForMode(mode, null);
    this.emit({
      learnMode: mode,
      currentQuestionCardId: nextCardId,
      activeQuestionResult: null,
    });
  }

  public openSpecimenQuestion(cardId: string): void {
    this.audio.playUiTap();
    this.emit({
      selectedSpecimenId: null,
      activeTab: 'learn',
      learnMode: 'unlocked',
      currentQuestionCardId: cardId,
      activeQuestionResult: null,
    });
  }

  private pickQuestionIdForMode(
    mode: LearnMode,
    excludeCardId: string | null,
  ): string | null {
    if (mode === 'daily') {
      return getDailyQuestionCardId(DINOSAUR_CARDS, this.now());
    }

    let candidateIds: string[] = [];
    if (mode === 'unlocked') {
      candidateIds = Object.values(this.state.inventory)
        .filter((e) => e.count > 0)
        .map((e) => e.cardId);
    } else if (mode === 'failed') {
      candidateIds = this.state.stats.failedQuestionIds.slice();
    } else {
      candidateIds = DINOSAUR_QUESTIONS.map((q) => q.dinosaurId);
    }

    if (candidateIds.length === 0) {
      return null;
    }
    const filtered =
      excludeCardId && candidateIds.length > 1
        ? candidateIds.filter((id) => id !== excludeCardId)
        : candidateIds;
    const pool = filtered.length > 0 ? filtered : candidateIds;
    return pool[Math.floor(this.rng() * pool.length) % pool.length];
  }

  public nextLearnQuestion(): void {
    this.audio.playUiTap();
    const nextId = this.pickQuestionIdForMode(
      this.state.learnMode,
      this.state.currentQuestionCardId,
    );
    this.emit({
      currentQuestionCardId: nextId,
      activeQuestionResult: null,
    });
  }

  public async submitQuizAnswer(
    selectedIndex: QuizOptionIndex,
  ): Promise<ActiveQuizEvaluation | null> {
    if (
      !this.state.initialized ||
      !this.state.currentQuestionCardId ||
      this.state.activeQuestionResult
    ) {
      return null;
    }

    const question = getQuestionForDinosaur(this.state.currentQuestionCardId);
    if (!question) {
      return null;
    }

    const evaluation = checkDinosaurQuestionAnswer(question.id, selectedIndex);
    const updatedQuizEntry = await this.storage.recordQuizAttempt({
      cardId: question.dinosaurId,
      answeredCorrectly: evaluation.isCorrect,
      attemptedAt: this.now().getTime(),
    });

    const nextQuizProgress = {
      ...this.state.quizProgress,
      [question.dinosaurId]: updatedQuizEntry,
    };

    const nextPrefs: AppPreferences = {
      ...this.state.preferences,
      totalQuizAttempts: this.state.preferences.totalQuizAttempts + 1,
      correctQuizAttempts:
        this.state.preferences.correctQuizAttempts + (evaluation.isCorrect ? 1 : 0),
      dailyQuestionDateKey:
        this.state.learnMode === 'daily'
          ? getTodayDateKey(this.now())
          : this.state.preferences.dailyQuestionDateKey,
    };
    await this.persistPreferences(nextPrefs);

    this.audio.playQuizResult(evaluation.isCorrect);

    const activeQuestionResult: ActiveQuizEvaluation = {
      cardId: evaluation.dinosaurId,
      questionId: evaluation.questionId,
      selectedIndex,
      correctIndex: evaluation.correctIndex,
      isCorrect: evaluation.isCorrect,
      explanation: this.i18n.resolveLocalizedText(evaluation.explanation),
    };

    this.refreshEngineAndStats(
      {
        preferences: nextPrefs,
        activeQuestionResult,
      },
      nextQuizProgress,
    );

    return activeQuestionResult;
  }

  public async setLocale(nextLocale: AppLocale): Promise<void> {
    if (this.state.locale === nextLocale) {
      return;
    }
    this.i18n.setLocale(nextLocale);
    const nextPrefs: AppPreferences = {
      ...this.state.preferences,
      locale: nextLocale,
    };
    await this.persistPreferences(nextPrefs);

    // Refresh explanation language if an active quiz result is currently displayed
    let updatedActiveQuiz = this.state.activeQuestionResult;
    if (updatedActiveQuiz) {
      const q = getQuestionForDinosaur(updatedActiveQuiz.cardId);
      if (q) {
        updatedActiveQuiz = {
          ...updatedActiveQuiz,
          explanation: this.i18n.resolveLocalizedText(q.explanation),
        };
      }
    }

    this.emit({
      locale: nextLocale,
      dictionary: this.i18n.getDictionary(),
      preferences: nextPrefs,
      activeQuestionResult: updatedActiveQuiz,
    });
  }

  public async updatePlayerName(name: string): Promise<void> {
    const clean = name.trim().slice(0, 48);
    const nextPrefs: AppPreferences = {
      ...this.state.preferences,
      playerName: clean,
    };
    await this.persistPreferences(nextPrefs);
    this.emit({ preferences: nextPrefs });
  }

  public async updateSettings(
    partial: Partial<
      Pick<
        AppPreferences,
        | 'soundEnabled'
        | 'musicEnabled'
        | 'animationsEnabled'
        | 'visualEffectsEnabled'
        | 'highContrast'
        | 'reducedMotion'
      >
    >,
  ): Promise<void> {
    const nextPrefs: AppPreferences = {
      ...this.state.preferences,
      ...partial,
    };
    this.audio.configure({
      soundEnabled: nextPrefs.soundEnabled,
      musicEnabled: nextPrefs.musicEnabled,
    });
    if (partial.soundEnabled !== false) {
      this.audio.playUiTap();
    }
    await this.persistPreferences(nextPrefs);
    this.emit({ preferences: nextPrefs });
  }

  public async resetCollection(): Promise<void> {
    await this.storage.resetAll();
    await this.engine.initialize();

    const preservedLocale = this.state.locale;
    const nextPrefs: AppPreferences = {
      ...this.state.preferences,
      locale: preservedLocale,
      startedAt: this.now().getTime(),
      totalQuizAttempts: 0,
      correctQuizAttempts: 0,
      dailyQuestionDateKey: null,
      pendingDiscovery: null,
    };
    await this.persistPreferences(nextPrefs);

    this.audio.stopOpeningAudio();
    this.discoveryOpeningCanDismiss = false;

    const featured = selectFeaturedCardId(DINOSAUR_CARDS, {}, null, this.rng);
    this.refreshEngineAndStats(
      {
        preferences: nextPrefs,
        quizProgress: {},
        selectedSpecimenId: null,
        isCreditsModalOpen: false,
        activeDiscoveryOpening: null,
        lastUnlockResult: null,
        discoverError: null,
        adNotice: null,
        activeQuestionResult: null,
        currentQuestionCardId: getDailyQuestionCardId(DINOSAUR_CARDS, this.now()),
        featuredCardId: featured.cardId,
        featuredMode: featured.mode,
      },
      {},
    );
  }

  public dispose(): void {
    this.audio.dispose();
    this.listeners.clear();
  }
}

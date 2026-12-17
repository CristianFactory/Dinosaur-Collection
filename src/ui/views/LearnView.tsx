import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  RotateCcw,
  Shuffle,
  Unlock,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type { QuizOptionIndex } from '@/src/core';
import {
  getDinosaurById,
  getDinosaurThemeLabels,
  getQuestionForDinosaur,
} from '@/src/themes/dinosaurs';
import { useApp } from '../state/AppContext';
import type { LearnMode } from '../state/AppController';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function LearnView() {
  const { controller, state } = useApp();
  const {
    dictionary,
    locale,
    learnMode,
    currentQuestionCardId,
    activeQuestionResult,
    dailyCompletedToday,
    stats,
  } = state;

  const i18n = controller.getI18n();
  const labels = getDinosaurThemeLabels(locale);

  const modes: readonly {
    id: LearnMode;
    label: string;
    desc: string;
    Icon: typeof CalendarCheck;
  }[] = [
    {
      id: 'daily',
      label: dictionary.learn.modeDaily,
      desc: dictionary.learn.modeDailyDesc,
      Icon: CalendarCheck,
    },
    {
      id: 'unlocked',
      label: dictionary.learn.modeUnlocked,
      desc: dictionary.learn.modeUnlockedDesc,
      Icon: Unlock,
    },
    {
      id: 'free',
      label: dictionary.learn.modeFree,
      desc: dictionary.learn.modeFreeDesc,
      Icon: Shuffle,
    },
    {
      id: 'failed',
      label: dictionary.learn.modeFailed,
      desc: dictionary.learn.modeFailedDesc,
      Icon: RotateCcw,
    },
  ];

  const activeDino = currentQuestionCardId
    ? getDinosaurById(currentQuestionCardId)
    : undefined;
  const activeQuestion = currentQuestionCardId
    ? getQuestionForDinosaur(currentQuestionCardId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between border-b border-slate-800/70 pb-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA]">
            {dictionary.learn.title}
          </h1>
          <p className="mt-1 text-sm text-slate-400 museum-muted">
            {dictionary.learn.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{dictionary.learn.offlineBadge}</span>
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums">
            {dictionary.learn.sessionStatsLabel
              .replace('{correct}', String(stats.correctAnswers))
              .replace('{attempts}', String(stats.questionsAnswered))}
          </span>
        </div>
      </div>

      {/* 4 Modes Selector */}
      <section
        aria-label={dictionary.learn.title}
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        {modes.map(({ id, label, desc, Icon }) => {
          const active = learnMode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => controller.setLearnMode(id)}
              aria-pressed={active}
              className={`museum-surface flex min-h-[72px] flex-col justify-between rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                active
                  ? 'border-amber-500 bg-amber-500/10 text-[#F4F1EA]'
                  : 'border-slate-800 bg-[#12161E] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-amber-400' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="truncate text-xs sm:text-sm font-semibold">
                  {label}
                </span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-slate-400">
                {desc}
              </p>
            </button>
          );
        })}
      </section>

      {/* Active Question Stage */}
      {!activeQuestion || !activeDino ? (
        <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-8 text-center space-y-3">
          <BookOpen
            className="mx-auto h-10 w-10 text-slate-500"
            aria-hidden="true"
          />
          <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
            {learnMode === 'unlocked'
              ? dictionary.learn.noUnlockedTitle
              : dictionary.learn.noFailedTitle}
          </h2>
          <p className="mx-auto max-w-md text-sm text-slate-400 museum-muted">
            {learnMode === 'unlocked'
              ? dictionary.learn.noUnlockedBody
              : dictionary.learn.noFailedBody}
          </p>
          <button
            type="button"
            onClick={() => controller.setLearnMode('free')}
            className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-500"
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>{dictionary.learn.modeFree}</span>
          </button>
        </section>
      ) : (
        <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-5 sm:p-7 space-y-5">
          {/* Question Context Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold tabular-nums text-amber-400">
                {dictionary.learn.questionIndexLabel.replace(
                  '{number}',
                  String(activeDino.cardNumber).padStart(3, '0'),
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-200">
                {activeDino.metadata.commonName[locale] ??
                  activeDino.metadata.commonName.es}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {dictionary.learn.difficultyLabel.replace(
                  '{level}',
                  labels.questionDifficulties[activeQuestion.difficulty],
                )}
              </span>
            </div>

            {learnMode === 'daily' && dailyCompletedToday && (
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{dictionary.learn.dailyCompletedLabel}</span>
              </span>
            )}
          </div>

          {/* Question Prompt */}
          <div className="space-y-2">
            <h2 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-bold leading-snug text-[#F4F1EA]">
              {i18n.resolveLocalizedText(activeQuestion.question)}
            </h2>
            <p className="text-xs text-slate-400 museum-muted">
              {activeQuestionResult
                ? dictionary.learn.alreadyAnsweredHint
                : dictionary.learn.selectAnswerHint}
            </p>
          </div>

          {/* 4 Answer Options */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeQuestion.options.map((option, idx) => {
              const optionIndex = idx as QuizOptionIndex;
              const isSubmitted = Boolean(activeQuestionResult);
              const isSelected =
                activeQuestionResult?.selectedIndex === optionIndex;
              const isCorrectOption =
                activeQuestionResult?.correctIndex === optionIndex;

              let optionStyle =
                'border-slate-700 bg-[#0B0D11] text-slate-200 hover:border-amber-500/60';
              if (isSubmitted) {
                if (isCorrectOption) {
                  optionStyle =
                    'border-emerald-500 bg-emerald-500/15 text-emerald-100';
                } else if (isSelected && !isCorrectOption) {
                  optionStyle =
                    'border-rose-500 bg-rose-500/15 text-rose-100';
                } else {
                  optionStyle =
                    'border-slate-800 bg-[#0B0D11]/60 text-slate-500';
                }
              }

              return (
                <button
                  key={optionIndex}
                  type="button"
                  disabled={isSubmitted}
                  onClick={() => void controller.submitQuizAnswer(optionIndex)}
                  className={`flex min-h-[54px] items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${optionStyle}`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-current/25 font-mono text-xs font-semibold">
                    {OPTION_LETTERS[optionIndex]}
                  </span>
                  <span className="flex-1 leading-snug">
                    {i18n.resolveLocalizedText(option)}
                  </span>
                  {isSubmitted && isCorrectOption && (
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  )}
                  {isSubmitted && isSelected && !isCorrectOption && (
                    <XCircle
                      className="h-4 w-4 shrink-0 text-rose-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Evaluation Explanation */}
          {activeQuestionResult && (
            <div
              role="status"
              className={`rounded-xl border p-4 space-y-2 ${
                activeQuestionResult.isCorrect
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-rose-500/40 bg-rose-500/10'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                {activeQuestionResult.isCorrect ? (
                  <>
                    <CheckCircle2
                      className="h-4 w-4 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span className="text-emerald-200">
                      {dictionary.educational.quizCorrect}
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle
                      className="h-4 w-4 text-rose-400"
                      aria-hidden="true"
                    />
                    <span className="text-rose-200">
                      {dictionary.educational.quizIncorrect}
                    </span>
                  </>
                )}
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-200">
                <strong className="text-slate-100">
                  {dictionary.educational.quizExplanation}:
                </strong>{' '}
                {activeQuestionResult.explanation}
              </p>

              {learnMode !== 'daily' && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => controller.nextLearnQuestion()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-500 focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <span>{dictionary.learn.nextQuestionButton}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-slate-400 museum-muted">
            {dictionary.learn.noCreditForQuizNote}
          </p>
        </section>
      )}
    </div>
  );
}

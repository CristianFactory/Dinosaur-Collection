import { Lock, Search, X } from 'lucide-react';
import type { RarityId } from '@/src/core';
import { DinosaurCard, DINOSAUR_CARDS } from '@/src/themes/dinosaurs';
import { useApp } from '../state/AppContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import {
  filterAndSortDinosaurs,
  type CollectionSortBy,
  type CollectionStatusFilter,
} from '../state/collectionSelectors';

const RARITY_FILTERS: readonly ('all' | RarityId)[] = [
  'all',
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
];

export function CollectionView() {
  const { controller, state } = useApp();
  const {
    dictionary,
    locale,
    inventory,
    collectionFilters,
    preferences,
  } = state;

  const { disableMotion, effectsEnabled } = useMotionPreferences(preferences);

  const filteredCards = filterAndSortDinosaurs(DINOSAUR_CARDS, inventory, {
    ...collectionFilters,
    locale,
  });

  const statusTabs: readonly { id: CollectionStatusFilter; label: string }[] = [
    { id: 'all', label: dictionary.collection.filterAll },
    { id: 'unlocked', label: dictionary.collection.filterUnlocked },
    { id: 'locked', label: dictionary.collection.filterLocked },
    { id: 'duplicates', label: dictionary.collection.filterDuplicates },
  ];

  const sortOptions: readonly { id: CollectionSortBy; label: string }[] = [
    { id: 'number', label: dictionary.collection.sortCatalogNumber },
    { id: 'name', label: dictionary.collection.sortName },
    { id: 'rarity', label: dictionary.collection.sortRarity },
    { id: 'discoveryDate', label: dictionary.collection.sortDiscoveryDate },
  ];

  const hasActiveFilters =
    collectionFilters.search.trim().length > 0 ||
    collectionFilters.statusFilter !== 'all' ||
    collectionFilters.rarityFilter !== 'all' ||
    collectionFilters.sortBy !== 'number';

  return (
    <div className="space-y-5">
      {/* Header */}
      <header
        data-testid="collection-header"
        className="flex flex-col gap-3 border-b border-slate-800/70 pb-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="min-w-0">
          <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#F4F1EA]">
            {dictionary.collection.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-400 museum-muted">
            {dictionary.collection.subtitle}
          </p>
        </div>
        <p className="font-mono text-xs tabular-nums text-slate-300 shrink-0">
          {dictionary.collection.showingCount
            .replace('{count}', String(filteredCards.length))
            .replace('{total}', String(DINOSAUR_CARDS.length))}
        </p>
      </header>

      {/* Search & Controls */}
      <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] p-4 space-y-3.5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search Input */}
          <div className="relative md:col-span-7">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={collectionFilters.search}
              onChange={(e) =>
                controller.setCollectionFilters({ search: e.target.value })
              }
              placeholder={dictionary.collection.searchPlaceholder}
              aria-label={dictionary.collection.searchPlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#0B0D11] pr-10 pl-10 text-sm text-[#F4F1EA] placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
            {collectionFilters.search.length > 0 && (
              <button
                type="button"
                onClick={() => controller.setCollectionFilters({ search: '' })}
                aria-label={dictionary.collection.clearFilters}
                className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Sort Select */}
          <div className="md:col-span-5">
            <label className="sr-only" htmlFor="collection-sort-select">
              {dictionary.collection.sortLabel}
            </label>
            <select
              id="collection-sort-select"
              value={collectionFilters.sortBy}
              onChange={(e) =>
                controller.setCollectionFilters({
                  sortBy: e.target.value as CollectionSortBy,
                })
              }
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#0B0D11] px-3.5 text-sm text-[#F4F1EA] focus:border-amber-500 focus:outline-none"
            >
              {sortOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {dictionary.collection.sortLabel}: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Segmented Tabs */}
        <div
          role="group"
          aria-label={dictionary.collection.filterStatusLabel}
          className="flex flex-wrap gap-1.5"
        >
          {statusTabs.map((tab) => {
            const active = collectionFilters.statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  controller.setCollectionFilters({ statusFilter: tab.id })
                }
                aria-pressed={active}
                className={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  active
                    ? 'bg-amber-600 text-white'
                    : 'border border-slate-800 bg-[#0B0D11] text-slate-300 hover:border-slate-600'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Rarity Filter Strip */}
        <div
          role="group"
          aria-label={dictionary.ui.filterAllRarities}
          className="flex flex-wrap gap-1.5 border-t border-slate-800/70 pt-3"
        >
          {RARITY_FILTERS.map((rarity) => {
            const active = collectionFilters.rarityFilter === rarity;
            const label =
              rarity === 'all'
                ? dictionary.ui.filterAllRarities
                : dictionary.rarities[rarity];
            return (
              <button
                key={rarity}
                type="button"
                onClick={() =>
                  controller.setCollectionFilters({ rarityFilter: rarity })
                }
                aria-pressed={active}
                className={`min-h-[38px] rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  active
                    ? 'bg-slate-200 text-slate-950 font-semibold'
                    : 'border border-slate-800 bg-[#0B0D11] text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Responsive 100-Card Grid (2 cols on mobile, 3+ on larger screens) */}
      {filteredCards.length === 0 ? (
        <section className="museum-surface rounded-2xl border border-slate-800 bg-[#12161E] px-6 py-12 text-center space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#F4F1EA]">
            {dictionary.collection.emptyTitle}
          </h2>
          <p className="text-sm text-slate-400 museum-muted">
            {dictionary.collection.emptyBody}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => controller.resetCollectionFilters()}
              className="mt-2 inline-flex min-h-[44px] items-center rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              {dictionary.collection.clearFilters}
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {filteredCards.map((card) => {
            const entry = inventory[card.id];
            const isLocked = !entry || entry.count === 0;
            const duplicateCount = entry ? Math.max(0, entry.count - 1) : 0;

            return (
              <div key={card.id} className="relative">
                <DinosaurCard
                  card={card}
                  locale={locale}
                  isLocked={isLocked}
                  duplicateCount={duplicateCount}
                  size="full"
                  disableMotion={disableMotion}
                  effectIntensity="gallery"
                  effectsEnabled={effectsEnabled}
                  onSelect={(selected) =>
                    controller.openSpecimenDetail(selected.id)
                  }
                />
                {isLocked && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 right-3.5 z-20 flex h-7 w-7 items-center justify-center rounded-md border border-slate-700/80 bg-[#0B0D11]/90 text-slate-400"
                  >
                    <Lock className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

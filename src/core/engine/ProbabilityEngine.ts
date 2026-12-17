import type { CardDefinition } from '../types/card';
import type { RarityDefinition, RarityId } from '../types/rarity';
import { EngineError } from './errors';

export type RandomGenerator = () => number;

export interface EffectiveRarityProbability {
  rarity: RarityId;
  configuredWeight: number;
  normalizedProbability: number;
  availableCardCount: number;
}

export interface ActiveRarityPool<TMetadata> {
  rarity: RarityId;
  weight: number;
  cards: CardDefinition<TMetadata>[];
}

export function defaultCryptoRandom(): number {
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buffer);
    return buffer[0] / 4294967296;
  }
  return Math.random();
}

export class ProbabilityEngine {
  private readonly rng: RandomGenerator;

  constructor(rng: RandomGenerator = defaultCryptoRandom) {
    this.rng = rng;
  }

  public buildActivePools<TMetadata>(
    rarities: Record<RarityId, RarityDefinition>,
    cards: readonly CardDefinition<TMetadata>[],
    weightsOverride?: Partial<Record<RarityId, number>>,
  ): ActiveRarityPool<TMetadata>[] {
    if (cards.length === 0) {
      throw new EngineError(
        'NO_CARDS_AVAILABLE',
        'Cannot build probability pools from an empty card list',
      );
    }

    const cardsByRarity = new Map<RarityId, CardDefinition<TMetadata>[]>();
    for (const card of cards) {
      if (!rarities[card.rarity]) {
        throw new EngineError(
          'INVALID_PROBABILITY_CONFIG',
          `Card "${card.id}" references undefined rarity "${card.rarity}"`,
        );
      }
      const list = cardsByRarity.get(card.rarity) ?? [];
      list.push(card);
      cardsByRarity.set(card.rarity, list);
    }

    if (weightsOverride) {
      for (const [rarityKey, overrideWeight] of Object.entries(
        weightsOverride,
      )) {
        if (!rarities[rarityKey as RarityId]) {
          throw new EngineError(
            'INVALID_PROBABILITY_CONFIG',
            `Probability override references unknown rarity "${rarityKey}"`,
          );
        }
        if (
          overrideWeight !== undefined &&
          (!Number.isFinite(overrideWeight) || overrideWeight < 0)
        ) {
          throw new EngineError(
            'INVALID_PROBABILITY_CONFIG',
            `Invalid override weight (${overrideWeight}) for rarity "${rarityKey}"`,
          );
        }
      }
    }

    const orderedRarities = Object.values(rarities).sort(
      (a, b) => a.order - b.order,
    );

    const activePools: ActiveRarityPool<TMetadata>[] = [];

    for (const rarityDef of orderedRarities) {
      const baseWeight = rarityDef.weight;
      if (!Number.isFinite(baseWeight) || baseWeight < 0) {
        throw new EngineError(
          'INVALID_PROBABILITY_CONFIG',
          `Invalid weight (${baseWeight}) for rarity "${rarityDef.id}"`,
        );
      }

      const effectiveWeight =
        weightsOverride && weightsOverride[rarityDef.id] !== undefined
          ? (weightsOverride[rarityDef.id] as number)
          : baseWeight;

      const availableCards = cardsByRarity.get(rarityDef.id) ?? [];

      // Exclude rarities with 0 cards or 0 weight so draws never fail.
      if (availableCards.length > 0 && effectiveWeight > 0) {
        activePools.push({
          rarity: rarityDef.id,
          weight: effectiveWeight,
          cards: availableCards,
        });
      }
    }

    if (activePools.length === 0) {
      throw new EngineError(
        'NO_CARDS_AVAILABLE',
        'No active rarity pools with both positive weight and available cards',
      );
    }

    return activePools;
  }

  public getEffectiveProbabilities<TMetadata>(
    rarities: Record<RarityId, RarityDefinition>,
    cards: readonly CardDefinition<TMetadata>[],
    weightsOverride?: Partial<Record<RarityId, number>>,
  ): EffectiveRarityProbability[] {
    const pools = this.buildActivePools(rarities, cards, weightsOverride);
    const totalWeight = pools.reduce((sum, pool) => sum + pool.weight, 0);

    return pools.map((pool) => ({
      rarity: pool.rarity,
      configuredWeight: pool.weight,
      normalizedProbability: pool.weight / totalWeight,
      availableCardCount: pool.cards.length,
    }));
  }

  public drawRarity<TMetadata>(
    pools: readonly ActiveRarityPool<TMetadata>[],
  ): ActiveRarityPool<TMetadata> {
    if (pools.length === 0) {
      throw new EngineError(
        'NO_CARDS_AVAILABLE',
        'Cannot draw rarity from empty active pools',
      );
    }

    const totalWeight = pools.reduce((sum, pool) => sum + pool.weight, 0);
    if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
      throw new EngineError(
        'INVALID_PROBABILITY_CONFIG',
        `Total active rarity weight must be positive, received ${totalWeight}`,
      );
    }

    const roll = this.sampleUnitInterval() * totalWeight;
    let cumulative = 0;

    for (const pool of pools) {
      cumulative += pool.weight;
      if (roll < cumulative) {
        return pool;
      }
    }

    return pools[pools.length - 1];
  }

  public drawCard<TMetadata>(
    rarities: Record<RarityId, RarityDefinition>,
    cards: readonly CardDefinition<TMetadata>[],
    weightsOverride?: Partial<Record<RarityId, number>>,
  ): CardDefinition<TMetadata> {
    const activePools = this.buildActivePools(rarities, cards, weightsOverride);
    const chosenPool = this.drawRarity(activePools);
    const cardIndex = Math.floor(
      this.sampleUnitInterval() * chosenPool.cards.length,
    );
    const safeIndex = Math.min(cardIndex, chosenPool.cards.length - 1);
    return chosenPool.cards[safeIndex];
  }

  private sampleUnitInterval(): number {
    const value = this.rng();
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      if (value === 1) {
        return 0.999999999999;
      }
      throw new EngineError(
        'INVALID_PROBABILITY_CONFIG',
        `Random generator must return a value in [0, 1), received ${value}`,
      );
    }
    return value;
  }
}

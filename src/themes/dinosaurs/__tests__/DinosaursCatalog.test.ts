import assert from 'node:assert/strict';
import test from 'node:test';
import { IDBFactory } from 'fake-indexeddb';
import { CollectionEngine, type RarityId } from '@/src/core';
import { I18nService, WebIndexedDBStorage } from '@/src/platform';
import {
  checkDinosaurQuestionAnswer,
  DINOSAUR_CARDS,
  DINOSAUR_COLLECTION_ID,
  DINOSAUR_QUESTIONS,
  DINOSAUR_THEME_PACK,
  EXPECTED_DINOSAUR_TOTAL,
  EXPECTED_RARITY_DISTRIBUTION,
  getDinosaurByCardNumber,
  getDinosaurById,
  getDinosaurQuestionById,
  getDinosaurQuestionsByDifficulty,
  getDinosaursByPeriod,
  getDinosaursByRarity,
  getDinosaurThemeLabels,
  getQuestionForDinosaur,
  validateDinosaurCatalog,
} from '../index';

test('1. Exact total count of 100 dinosaurs and 100 questions passes full validator', () => {
  const report = validateDinosaurCatalog(DINOSAUR_THEME_PACK, DINOSAUR_QUESTIONS);

  assert.equal(
    report.isValid,
    true,
    `Catalog validation errors:\n${report.errors.join('\n')}`,
  );
  assert.equal(report.totalCards, EXPECTED_DINOSAUR_TOTAL);
  assert.equal(report.totalQuestions, EXPECTED_DINOSAUR_TOTAL);
  assert.equal(DINOSAUR_CARDS.length, 100);
  assert.equal(DINOSAUR_QUESTIONS.length, 100);
});

test('2. Exact rarity distribution matches 35/25/18/12/7/3', () => {
  const report = validateDinosaurCatalog(DINOSAUR_THEME_PACK, DINOSAUR_QUESTIONS);

  assert.deepEqual(report.rarityCounts, EXPECTED_RARITY_DISTRIBUTION);

  for (const [rarity, expectedCount] of Object.entries(EXPECTED_RARITY_DISTRIBUTION) as Array<
    [RarityId, number]
  >) {
    assert.equal(getDinosaursByRarity(rarity).length, expectedCount);
  }
});

test('3. Card numbers 1..100, IDs, and scientific names are strictly unique and sorted', () => {
  const ids = new Set(DINOSAUR_CARDS.map((card) => card.id));
  const scientificNames = new Set(DINOSAUR_CARDS.map((card) => card.metadata.scientificName));
  const cardNumbers = DINOSAUR_CARDS.map((card) => card.cardNumber);

  assert.equal(ids.size, 100);
  assert.equal(scientificNames.size, 100);
  assert.deepEqual(
    cardNumbers,
    Array.from({ length: 100 }, (_, i) => i + 1),
  );
});

test('4. Scientific rigor: uncertainty handling preserves null when reliable height/weight lacks evidence', () => {
  const procompsognathus = getDinosaurById('dino_026_procompsognathus');
  assert.ok(procompsognathus);
  assert.equal(procompsognathus.metadata.heightMeters, null);
  assert.equal(procompsognathus.metadata.weightKg, null);
  assert.equal(procompsognathus.metadata.evidenceStatus, 'active_debate');

  const leaellynasaura = getDinosaurById('dino_031_leaellynasaura');
  assert.ok(leaellynasaura);
  assert.equal(leaellynasaura.metadata.heightMeters, null);
  assert.equal(leaellynasaura.metadata.weightKg, null);

  for (const card of DINOSAUR_CARDS) {
    assert.ok(card.metadata.scientificSources.length >= 1, `Missing sources on ${card.id}`);
    assert.ok(card.metadata.continents.length >= 1, `Missing continents on ${card.id}`);
    assert.ok(
      ['triassic', 'jurassic', 'cretaceous'].includes(card.metadata.geologicalPeriod),
      `Invalid period on ${card.id}`,
    );
  }

  assert.ok(getDinosaursByPeriod('triassic').length >= 1);
  assert.ok(getDinosaursByPeriod('jurassic').length >= 1);
  assert.ok(getDinosaursByPeriod('cretaceous').length >= 1);
});

test('5. Educational quiz bank: 1:1 mapping, 4 distinct options, unique questions, zero economic reward', () => {
  assert.ok(getDinosaurQuestionsByDifficulty('easy').length > 0);
  assert.ok(getDinosaurQuestionsByDifficulty('medium').length > 0);
  assert.ok(getDinosaurQuestionsByDifficulty('hard').length > 0);

  const sampleCard = getDinosaurByCardNumber(98);
  assert.ok(sampleCard);
  assert.equal(sampleCard.id, 'dino_098_tyrannosaurus');

  const question = getQuestionForDinosaur(sampleCard.id);
  assert.ok(question);
  assert.equal(getDinosaurQuestionById(question.id), question);

  const correctEval = checkDinosaurQuestionAnswer(question.id, question.correctIndex);
  assert.equal(correctEval.isCorrect, true);
  assert.equal(correctEval.dinosaurId, sampleCard.id);
  assert.equal('rewardCredits' in correctEval, false);

  const wrongIndex = ((question.correctIndex + 1) % 4) as 0 | 1 | 2 | 3;
  const wrongEval = checkDinosaurQuestionAnswer(question.id, wrongIndex);
  assert.equal(wrongEval.isCorrect, false);
  assert.equal(wrongEval.correctIndex, question.correctIndex);

  assert.throws(() => checkDinosaurQuestionAnswer('non_existent_question', 0));
});

test('6. Full trilingual localization integrates cleanly with Phase 2 I18nService', async () => {
  const i18nEs = new I18nService('es');
  const i18nFr = new I18nService('fr');
  const i18nEn = new I18nService('en');

  assert.equal(i18nEs.resolveLocalizedText(DINOSAUR_THEME_PACK.appName), 'Dinosaur Collection');
  assert.equal(getDinosaurThemeLabels('es').periods.triassic, 'Triásico');
  assert.equal(getDinosaurThemeLabels('fr').periods.jurassic, 'Jurassique');
  assert.equal(getDinosaurThemeLabels('en').periods.cretaceous, 'Cretaceous');

  for (const card of DINOSAUR_CARDS) {
    assert.ok(card.subtitle, `Missing subtitle on ${card.id}`);
    assert.ok(i18nEs.resolveLocalizedText(card.subtitle).trim().length > 0);
    assert.ok(i18nFr.resolveLocalizedText(card.subtitle).trim().length > 0);
    assert.ok(i18nEn.resolveLocalizedText(card.subtitle).trim().length > 0);
    assert.ok(i18nEs.resolveLocalizedText(card.quiz.question).trim().length > 0);
    assert.ok(i18nFr.resolveLocalizedText(card.quiz.question).trim().length > 0);
    assert.ok(i18nEn.resolveLocalizedText(card.quiz.question).trim().length > 0);
  }
});

test('7. Validator catches broken catalog/question invariants', () => {
  const brokenPack = {
    ...DINOSAUR_THEME_PACK,
    cards: DINOSAUR_THEME_PACK.cards.slice(0, 99),
  };
  const brokenReport = validateDinosaurCatalog(brokenPack, DINOSAUR_QUESTIONS);
  assert.equal(brokenReport.isValid, false);
  assert.ok(brokenReport.errors.some((err) => err.includes('Expected 100 dinosaur cards')));
});

test('8. End-to-end integration with Phase 1 CollectionEngine and Phase 2 WebIndexedDBStorage', async () => {
  const storage = new WebIndexedDBStorage({
    databaseName: `dino-catalog-test-${Date.now()}`,
    indexedDBFactory: new IDBFactory(),
  });
  await storage.initialize();

  const engine = new CollectionEngine({
    theme: DINOSAUR_THEME_PACK,
    storage,
    rng: () => 0.1,
  });
  await engine.initialize();

  for (let i = 0; i < 10; i++) {
    await engine.grantAdReward(`ad-test-${i}`);
  }

  const walletBefore = engine.getWallet();
  const expectedBalance = 10 * DINOSAUR_THEME_PACK.creditRules.rewardPerAd;
  assert.equal(walletBefore.balance, expectedBalance);

  const unlockResult = await engine.unlockRandomCard(DINOSAUR_COLLECTION_ID);
  assert.equal(unlockResult.isNew, true);
  assert.equal(
    unlockResult.remainingBalance,
    expectedBalance - DINOSAUR_THEME_PACK.creditRules.unlockCost,
  );

  const unlockedCard = getDinosaurById(unlockResult.card.id);
  assert.ok(unlockedCard);
  assert.equal(unlockedCard.id, unlockResult.card.id);

  const stats = engine.getCollectionProgress(DINOSAUR_COLLECTION_ID);
  assert.equal(stats.totalCards, 100);
  assert.equal(stats.uniqueUnlocked, 1);

  const probabilities = engine.getEffectiveProbabilities(DINOSAUR_COLLECTION_ID);
  assert.equal(probabilities.length, 6);
  const weightSum = probabilities.reduce((acc, item) => acc + item.normalizedProbability, 0);
  assert.ok(Math.abs(weightSum - 1) < 1e-6);

  await storage.close();
});

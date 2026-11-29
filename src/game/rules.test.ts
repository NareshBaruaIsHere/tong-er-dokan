import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveCupRecipe,
  stepKettle,
  createIdleKettle,
  createEmptyTray,
  evaluateServeAttempt,
  calculateOrderReward,
  generateCustomerOrder,
  describeCupContents,
  evaluateNewAchievements,
  formatShareScoreCard,
} from './rules';

test('resolveCupRecipe identifies Lal Cha, Dudh Cha, Lebu Cha, and Malai Cha accurately', () => {
  assert.equal(resolveCupRecipe(['tea_base', 'sugar']), 'lal_cha');
  assert.equal(resolveCupRecipe(['sugar', 'tea_base']), 'lal_cha');
  assert.equal(resolveCupRecipe(['tea_base', 'milk', 'sugar']), 'dudh_cha');
  assert.equal(resolveCupRecipe(['tea_base', 'lemon', 'sugar']), 'lebu_cha');
  assert.equal(
    resolveCupRecipe(['tea_base', 'milk', 'milk', 'sugar', 'malai']),
    'malai_cha'
  );
  assert.equal(
    resolveCupRecipe(['tea_base', 'milk', 'sugar', 'malai']),
    'malai_cha'
  );

  // Incomplete or invalid combinations return null
  assert.equal(resolveCupRecipe(['tea_base']), null);
  assert.equal(resolveCupRecipe(['milk', 'sugar']), null);
  assert.equal(resolveCupRecipe(['tea_base', 'milk', 'lemon', 'sugar']), null);
});

test('describeCupContents flags curdled/spoiled tea mixes', () => {
  const spoiled = describeCupContents(['tea_base', 'milk', 'lemon']);
  assert.equal(spoiled.isRuined, true);
  assert.equal(spoiled.matchedRecipe, null);

  const valid = describeCupContents(['tea_base', 'sugar']);
  assert.equal(valid.isRuined, false);
  assert.equal(valid.matchedRecipe, 'lal_cha');
});

test('stepKettle transitions from brewing to ready and eventually burned after slow overboil grace period', () => {
  let kettle = createIdleKettle();
  kettle = { ...kettle, status: 'brewing' };

  // Halfway through brewing (2.0s base)
  kettle = stepKettle(kettle, 1.0, false);
  assert.equal(kettle.status, 'brewing');
  assert.ok(kettle.progress > 0.4 && kettle.progress < 0.6);

  // Finish brewing
  kettle = stepKettle(kettle, 1.2, false);
  assert.equal(kettle.status, 'ready');
  assert.equal(kettle.progress, 1);

  // Leave unattended past slow overboil grace period (22s)
  kettle = stepKettle(kettle, 22.5, false);
  assert.equal(kettle.status, 'burned');
});

test('evaluateServeAttempt fulfills matching single and multi-item customer orders and rejects wrong items', () => {
  const customer = generateCustomerOrder(1, 0, () => 0.1);
  customer.requestedItems = ['dudh_cha', 'biscuit'];
  customer.fulfilledItems = [false, false];

  // Wrong tea (Lal Cha instead of Dudh Cha)
  const wrongTray = {
    cupIngredients: ['tea_base', 'sugar'] as const,
    snacks: [],
  };
  const wrongAttempt = evaluateServeAttempt(
    { cupIngredients: [...wrongTray.cupIngredients], snacks: [] },
    customer
  );
  assert.equal(wrongAttempt.success, false);

  // Correct full delivery (Dudh Cha + Biscuit together)
  const fullTray = {
    cupIngredients: ['tea_base', 'milk', 'sugar'] as const,
    snacks: ['biscuit'] as const,
  };
  const goodAttempt = evaluateServeAttempt(
    { cupIngredients: [...fullTray.cupIngredients], snacks: [...fullTray.snacks] },
    customer
  );
  assert.equal(goodAttempt.success, true);
  assert.equal(goodAttempt.orderCompleted, true);
  assert.deepEqual(goodAttempt.deliveredItems, ['dudh_cha', 'biscuit']);
  assert.deepEqual(goodAttempt.remainingTray, createEmptyTray());
});

test('calculateOrderReward computes base prices, 2x Office Boro Bhai speed tip, streak bonus, and premium tea upgrade', () => {
  const customer = {
    patience: 38,
    maxPatience: 42,
    archetype: 'office_commuter' as const,
  };

  // Dudh Cha (15) + Shingara (15) = 30 base + 6 speed tip (3 * 2.0)
  const reward = calculateOrderReward(['dudh_cha', 'shingara'], customer, []);
  assert.equal(reward.baseTaka, 30);
  assert.equal(reward.tipTaka, 6);
  assert.equal(reward.keptStreak, true);
  assert.equal(reward.totalTaka, 36);

  // With Sreemangal Tea Leaves upgrade (+5 Taka on teas)
  const upgradedReward = calculateOrderReward(
    ['dudh_cha', 'shingara'],
    customer,
    ['sreemangal_leaves']
  );
  assert.equal(upgradedReward.baseTaka, 35);
});

test('evaluateNewAchievements and formatShareScoreCard work accurately', () => {
  const unlocked = evaluateNewAchievements(['first_100_taka'], {
    lifetimeTaka: 150,
    currentStreak: 5,
    rainyServes: 5,
    servedMalaiCha: true,
    dayReached: 5,
  });
  assert.deepEqual(unlocked, [
    'streak_5x',
    'rainy_hero',
    'malai_master',
    'day_5_veteran',
  ]);

  const card = formatShareScoreCard({
    day: 3,
    dayTakaEarned: 185,
    customersServed: 9,
    bestStreak: 6,
    highScore: 210,
    url: 'https://example.com',
  });
  assert.ok(card.includes('Day 3 Hisab'));
  assert.ok(card.includes('৳185'));
  assert.ok(card.includes('Customers Served: 9'));
  assert.ok(card.includes('6x'));
});

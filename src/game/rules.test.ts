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
  buildTongGossipTickerItems,
  evaluateDay1TutorialGuide,
} from './rules';
import { getSeasonForDay, seasonalThemeManager } from './pixelRenderer';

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

test('buildTongGossipTickerItems includes context-aware headlines for load-shedding, rain, and active customers', () => {
  const items = buildTongGossipTickerItems({
    day: 5,
    isRainy: true,
    isLoadShedding: true,
    hasIpsLight: false,
    comboCount: 4,
    isKettleOverboiling: true,
    activeArchetypes: ['rickshaw_mama', 'office_commuter'],
    customersServed: 7,
  });

  assert.ok(items.some((h) => h.includes('কেটলি সতর্কবার্তা')));
  assert.ok(items.some((h) => h.includes('লোডশেডিং')));
  assert.ok(items.some((h) => h.includes('বৃষ্টির খবর')));
  assert.ok(items.some((h) => h.includes('রিকশা মামার আড্ডা')));
});

test('SeasonalThemeManager cycles between Winter and Summer every 7 days', () => {
  for (let d = 1; d <= 7; d++) {
    assert.equal(getSeasonForDay(d), 'Winter');
    const winterTheme = seasonalThemeManager.getTheme(d);
    assert.equal(winterTheme.season, 'Winter');
    assert.equal(winterTheme.hasLightSteam, true);
    assert.equal(winterTheme.hasWarmScarves, true);
    assert.equal(winterTheme.hasIcedDrinks, false);
    assert.equal(winterTheme.dayInCycle, d);
  }

  for (let d = 8; d <= 14; d++) {
    assert.equal(getSeasonForDay(d), 'Summer');
    const summerTheme = seasonalThemeManager.getTheme(d);
    assert.equal(summerTheme.season, 'Summer');
    assert.equal(summerTheme.hasBrightColors, true);
    assert.equal(summerTheme.hasIcedDrinks, true);
    assert.equal(summerTheme.hasWarmScarves, false);
    assert.equal(summerTheme.dayInCycle, d - 7);
  }

  for (let d = 15; d <= 21; d++) {
    assert.equal(getSeasonForDay(d), 'Winter');
  }

  for (let d = 22; d <= 28; d++) {
    assert.equal(getSeasonForDay(d), 'Summer');
  }
});

test('evaluateDay1TutorialGuide progresses through kettle, ingredients, serving, and completed steps on Day 1', () => {
  const customer = generateCustomerOrder(1, 0, () => 0.1);
  customer.requestedItems = ['lal_cha'];
  customer.fulfilledItems = [false];

  // Step 1: Kettle (empty tray)
  const step1 = evaluateDay1TutorialGuide({
    day: 1,
    kettle1: { status: 'ready', progress: 1, overboilProgress: 0 },
    tray: createEmptyTray(),
    customers: [customer, null, null],
    customersServed: 0,
    tutorialDismissed: false,
  });
  assert.ok(step1);
  assert.equal(step1.step, 'kettle');
  assert.equal(step1.stepNumber, 1);
  assert.equal(step1.highlightKettle, true);

  // Step 2: Ingredients (tea_base poured, needs sugar for Lal Cha)
  const step2 = evaluateDay1TutorialGuide({
    day: 1,
    kettle1: { status: 'brewing', progress: 0.4, overboilProgress: 0 },
    tray: { cupIngredients: ['tea_base'], snacks: [] },
    customers: [customer, null, null],
    customersServed: 0,
    tutorialDismissed: false,
  });
  assert.ok(step2);
  assert.equal(step2.step, 'ingredients');
  assert.equal(step2.stepNumber, 2);
  assert.deepEqual(step2.highlightedIngredients, ['sugar']);

  // Step 3: Serving (Lal Cha complete on tray)
  const step3 = evaluateDay1TutorialGuide({
    day: 1,
    kettle1: { status: 'brewing', progress: 0.8, overboilProgress: 0 },
    tray: { cupIngredients: ['tea_base', 'sugar'], snacks: [] },
    customers: [customer, null, null],
    customersServed: 0,
    tutorialDismissed: false,
  });
  assert.ok(step3);
  assert.equal(step3.step, 'serving');
  assert.equal(step3.stepNumber, 3);
  assert.equal(step3.highlightedCustomerSlot, 0);

  // Completed step once first customer is served
  const stepDone = evaluateDay1TutorialGuide({
    day: 1,
    kettle1: createIdleKettle(),
    tray: createEmptyTray(),
    customers: [null, null, null],
    customersServed: 1,
    tutorialDismissed: false,
  });
  assert.ok(stepDone);
  assert.equal(stepDone.step, 'completed');

  // Inactive on Day 2+ or when dismissed
  assert.equal(
    evaluateDay1TutorialGuide({
      day: 2,
      kettle1: createIdleKettle(),
      tray: createEmptyTray(),
      customers: [customer, null, null],
      customersServed: 0,
      tutorialDismissed: false,
    }),
    null
  );
  assert.equal(
    evaluateDay1TutorialGuide({
      day: 1,
      kettle1: createIdleKettle(),
      tray: createEmptyTray(),
      customers: [customer, null, null],
      customersServed: 0,
      tutorialDismissed: true,
    }),
    null
  );
});



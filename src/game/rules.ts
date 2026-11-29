/**
 * Pure game rules, recipe matching, kettle state transitions, scoring, achievements, and customer logic
 * for Tong-er Dokan (টং-এর দোকান) Phase 3.
 */

export type IngredientId = 'tea_base' | 'milk' | 'sugar' | 'lemon' | 'malai';
export type SnackId = 'biscuit' | 'shingara' | 'somucha';
export type MenuItemId =
  | 'lal_cha'
  | 'dudh_cha'
  | 'lebu_cha'
  | 'malai_cha'
  | 'biscuit'
  | 'shingara'
  | 'somucha';

export type KettleStatus = 'idle' | 'brewing' | 'ready' | 'burned';

export interface KettleState {
  status: KettleStatus;
  progress: number; // 0 to 1 for brewing
  overboilProgress: number; // 0 to 1 after ready before burning
}

export interface ServingTrayState {
  cupIngredients: IngredientId[];
  snacks: SnackId[];
}

export type CustomerArchetypeId = 'office_commuter' | 'uni_student' | 'rickshaw_mama';

export interface CustomerArchetype {
  id: CustomerArchetypeId;
  name: string;
  bengaliName: string;
  patienceSeconds: number;
  tipMultiplier: number;
  preferredItems: MenuItemId[][];
  praisePhrases: string[];
}

export interface CustomerSlot {
  slotIndex: number; // 0, 1, 2
  id: string;
  archetype: CustomerArchetypeId;
  name: string;
  requestedItems: MenuItemId[];
  fulfilledItems: boolean[];
  patience: number; // current remaining seconds
  maxPatience: number;
  arrivedAt: number;
  bobPhase: number;
  reaction: 'none' | 'happy' | 'angry';
  reactionTimer: number;
}

export type UpgradeId =
  | 'faster_kettle'
  | 'second_burner'
  | 'ips_light'
  | 'sreemangal_leaves';

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  bengaliTag: string;
  cost: number;
  description: string;
}

export type AchievementId =
  | 'first_100_taka'
  | 'streak_5x'
  | 'rainy_hero'
  | 'malai_master'
  | 'day_5_veteran';

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  bengaliTitle: string;
  description: string;
  badgeColor: string;
}

export interface MenuItemDefinition {
  id: MenuItemId;
  name: string;
  bengaliName: string;
  shortLabel: string;
  basePrice: number;
  unlockDay: number;
  isTea: boolean;
  requiredIngredients: IngredientId[];
  snackId?: SnackId;
}

export const SHIFT_DURATION_SECONDS = 90;
export const BASE_BREW_TIME_SECONDS = 2.0;
// Slow, forgiving overboil grace period so players have plenty of time before tea burns
export const BASE_OVERBOIL_GRACE_SECONDS = 22.0;

export const MENU_ITEMS: Record<MenuItemId, MenuItemDefinition> = {
  lal_cha: {
    id: 'lal_cha',
    name: 'Lal Cha',
    bengaliName: 'লাল চা',
    shortLabel: 'Lal',
    basePrice: 10,
    unlockDay: 1,
    isTea: true,
    requiredIngredients: ['tea_base', 'sugar'],
  },
  dudh_cha: {
    id: 'dudh_cha',
    name: 'Dudh Cha',
    bengaliName: 'দুধ চা',
    shortLabel: 'Dudh',
    basePrice: 15,
    unlockDay: 1,
    isTea: true,
    requiredIngredients: ['tea_base', 'milk', 'sugar'],
  },
  lebu_cha: {
    id: 'lebu_cha',
    name: 'Lebu Cha',
    bengaliName: 'লেবু চা',
    shortLabel: 'Lebu',
    basePrice: 15,
    unlockDay: 1,
    isTea: true,
    requiredIngredients: ['tea_base', 'lemon', 'sugar'],
  },
  biscuit: {
    id: 'biscuit',
    name: 'Biscuit',
    bengaliName: 'বিস্কুট',
    shortLabel: 'Biscuit',
    basePrice: 10,
    unlockDay: 1,
    isTea: false,
    requiredIngredients: [],
    snackId: 'biscuit',
  },
  shingara: {
    id: 'shingara',
    name: 'Shingara',
    bengaliName: 'সিঙ্গারা',
    shortLabel: 'Shingara',
    basePrice: 15,
    unlockDay: 1,
    isTea: false,
    requiredIngredients: [],
    snackId: 'shingara',
  },
  somucha: {
    id: 'somucha',
    name: 'Somucha',
    bengaliName: 'সমুচা',
    shortLabel: 'Somucha',
    basePrice: 20,
    unlockDay: 2,
    isTea: false,
    requiredIngredients: [],
    snackId: 'somucha',
  },
  malai_cha: {
    id: 'malai_cha',
    name: 'Malai Cha',
    bengaliName: 'মালাই চা',
    shortLabel: 'Malai',
    basePrice: 30,
    unlockDay: 3,
    isTea: true,
    requiredIngredients: ['tea_base', 'milk', 'milk', 'sugar', 'malai'],
  },
};

export const UPGRADES: UpgradeDefinition[] = [
  {
    id: 'faster_kettle',
    name: 'Brass Kettle',
    bengaliTag: 'পিতলের কেতলি',
    cost: 150,
    description: 'Brews tea 30% faster and extends overboil grace time.',
  },
  {
    id: 'second_burner',
    name: 'Double Stove',
    bengaliTag: 'ডাবল চুলা',
    cost: 300,
    description: 'Unlocks a 2nd simultaneous tea kettle for rush hours.',
  },
  {
    id: 'ips_light',
    name: 'IPS Emergency LED',
    bengaliTag: 'জরুরি বাতি',
    cost: 250,
    description: 'Keeps the stall fully lit during load-shedding nights.',
  },
  {
    id: 'sreemangal_leaves',
    name: 'Sreemangal Leaves',
    bengaliTag: 'শ্রীমঙ্গলের চাপাতা',
    cost: 450,
    description: 'Increases the selling price of every tea recipe by +৳5.',
  },
];

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_100_taka',
    title: 'First ৳100 Earned',
    bengaliTitle: 'প্রথম ১০০ টাকা',
    description: 'Earn ৳100 or more across your shifts at the dokan.',
    badgeColor: '#fbbf24',
  },
  {
    id: 'streak_5x',
    title: '5x Serve Streak',
    bengaliTitle: 'টানা ৫ অর্ডার',
    description: 'Reach a 5x consecutive serve streak before patience hits red.',
    badgeColor: '#34d399',
  },
  {
    id: 'rainy_hero',
    title: 'Rainy Day Hero',
    bengaliTitle: 'বৃষ্টির দিনের বন্ধু',
    description: 'Serve 5 customers hot tea or snacks during Monsoon Rain.',
    badgeColor: '#38bdf8',
  },
  {
    id: 'malai_master',
    title: 'Malai Master',
    bengaliTitle: 'মালাই ওস্তাদ',
    description: 'Brew and serve a rich cup of special Malai Cha.',
    badgeColor: '#fde047',
  },
  {
    id: 'day_5_veteran',
    title: 'Day 5 Veteran',
    bengaliTitle: 'পাকা দোকানদার',
    description: 'Successfully operate your neighborhood tong stall to Day 5.',
    badgeColor: '#f472b6',
  },
];

// Generous, slow, relaxing waiting periods so players never feel rushed!
export const CUSTOMER_ARCHETYPES: Record<CustomerArchetypeId, CustomerArchetype> = {
  office_commuter: {
    id: 'office_commuter',
    name: 'Office Boro Bhai',
    bengaliName: 'অফিস বড় ভাই',
    patienceSeconds: 42, // Faster than others, still plenty of time, awards 2x speed tips!
    tipMultiplier: 2.0,
    preferredItems: [
      ['lal_cha'],
      ['dudh_cha'],
      ['lal_cha', 'biscuit'],
      ['dudh_cha', 'somucha'],
    ],
    praisePhrases: ['"দারুণ চা!"', '"একদম কড়া!"', '"খুব ভালো!"'],
  },
  uni_student: {
    id: 'uni_student',
    name: 'Varsity Student',
    bengaliName: 'ভার্সিটি আড্ডা',
    patienceSeconds: 52,
    tipMultiplier: 1.35,
    preferredItems: [
      ['lebu_cha'],
      ['lal_cha', 'shingara'],
      ['lebu_cha', 'shingara'],
      ['shingara'],
      ['lal_cha', 'somucha'],
    ],
    praisePhrases: ['"জমে গেছে মামা!"', '"সেরা চা!"', '"দারুণ সিঙ্গারা!"'],
  },
  rickshaw_mama: {
    id: 'rickshaw_mama',
    name: 'Rickshaw Mama',
    bengaliName: 'রিকশা মামা',
    patienceSeconds: 64, // High patience dependable regular
    tipMultiplier: 1.2,
    preferredItems: [
      ['dudh_cha', 'biscuit'],
      ['dudh_cha'],
      ['biscuit'],
      ['lal_cha', 'biscuit'],
    ],
    praisePhrases: ['"মনটা ভরে গেল!"', '"সাবাস মামা!"', '"খাঁটি দুধ চা!"'],
  },
};

export function createEmptyTray(): ServingTrayState {
  return {
    cupIngredients: [],
    snacks: [],
  };
}

export function createIdleKettle(): KettleState {
  return {
    status: 'idle',
    progress: 0,
    overboilProgress: 0,
  };
}

/**
 * Normalizes a cup's ingredient array into a MenuItemId if it matches a valid tea recipe,
 * or null if incomplete/invalid.
 */
export function resolveCupRecipe(ingredients: IngredientId[]): MenuItemId | null {
  if (ingredients.length === 0) return null;
  if (!ingredients.includes('tea_base')) return null;

  const counts: Record<IngredientId, number> = {
    tea_base: 0,
    milk: 0,
    sugar: 0,
    lemon: 0,
    malai: 0,
  };

  for (const ing of ingredients) {
    counts[ing] = (counts[ing] || 0) + 1;
  }

  // Only 1 tea_base allowed per cup
  if (counts.tea_base !== 1) return null;

  // Lal Cha: Brewed Tea + Sugar
  if (
    counts.sugar === 1 &&
    counts.milk === 0 &&
    counts.lemon === 0 &&
    counts.malai === 0
  ) {
    return 'lal_cha';
  }

  // Dudh Cha: Brewed Tea + Milk + Sugar
  if (
    counts.sugar === 1 &&
    counts.milk === 1 &&
    counts.lemon === 0 &&
    counts.malai === 0
  ) {
    return 'dudh_cha';
  }

  // Lebu Cha: Brewed Tea + Lemon + Sugar
  if (
    counts.sugar === 1 &&
    counts.lemon === 1 &&
    counts.milk === 0 &&
    counts.malai === 0
  ) {
    return 'lebu_cha';
  }

  // Malai Cha: Brewed Tea + Milk (1 or 2) + Sugar + Malai (or Double Milk + Sugar)
  if (
    counts.sugar === 1 &&
    ((counts.milk >= 1 && counts.malai === 1) ||
      (counts.milk === 2 && counts.malai >= 0)) &&
    counts.lemon === 0
  ) {
    if (counts.malai === 1 || counts.milk === 2) {
      return 'malai_cha';
    }
  }

  return null;
}

/**
 * Describes what is currently inside the cup on the tray for clear player feedback.
 */
export function describeCupContents(ingredients: IngredientId[]): {
  label: string;
  matchedRecipe: MenuItemId | null;
  isRuined: boolean;
} {
  if (ingredients.length === 0) {
    return { label: 'Empty', matchedRecipe: null, isRuined: false };
  }

  const matched = resolveCupRecipe(ingredients);
  if (matched) {
    return {
      label: MENU_ITEMS[matched].name,
      matchedRecipe: matched,
      isRuined: false,
    };
  }

  // Check if ruined (e.g. both milk and lemon, or too many ingredients)
  const hasMilk = ingredients.includes('milk');
  const hasLemon = ingredients.includes('lemon');
  const sugarCount = ingredients.filter((i) => i === 'sugar').length;
  const lemonCount = ingredients.filter((i) => i === 'lemon').length;
  const milkCount = ingredients.filter((i) => i === 'milk').length;

  if (
    (hasMilk && hasLemon) ||
    sugarCount > 1 ||
    lemonCount > 1 ||
    milkCount > 2 ||
    ingredients.length > 5
  ) {
    return {
      label: 'Spoiled Mix',
      matchedRecipe: null,
      isRuined: true,
    };
  }

  const names: Record<IngredientId, string> = {
    tea_base: 'Tea',
    milk: 'Milk',
    sugar: 'Sugar',
    lemon: 'Lemon',
    malai: 'Malai',
  };

  return {
    label: ingredients.map((i) => names[i]).join('+'),
    matchedRecipe: null,
    isRuined: false,
  };
}

/**
 * Returns the list of finished MenuItemIds currently sitting on the player's Serving Tray.
 */
export function getTrayReadyItems(tray: ServingTrayState): MenuItemId[] {
  const items: MenuItemId[] = [];
  const cupRecipe = resolveCupRecipe(tray.cupIngredients);
  if (cupRecipe) {
    items.push(cupRecipe);
  }
  for (const snack of tray.snacks) {
    items.push(snack);
  }
  return items;
}

/**
 * Advances kettle state by dt seconds.
 */
export function stepKettle(
  kettle: KettleState,
  dt: number,
  hasFasterKettle: boolean
): KettleState {
  if (kettle.status === 'idle' || kettle.status === 'burned') {
    return kettle;
  }

  const brewDuration = hasFasterKettle
    ? BASE_BREW_TIME_SECONDS * 0.7
    : BASE_BREW_TIME_SECONDS;
  const overboilDuration = hasFasterKettle
    ? BASE_OVERBOIL_GRACE_SECONDS * 1.4
    : BASE_OVERBOIL_GRACE_SECONDS;

  if (kettle.status === 'brewing') {
    const nextProgress = kettle.progress + dt / brewDuration;
    if (nextProgress >= 1) {
      return {
        status: 'ready',
        progress: 1,
        overboilProgress: 0,
      };
    }
    return {
      ...kettle,
      progress: nextProgress,
    };
  }

  if (kettle.status === 'ready') {
    const nextOverboil = kettle.overboilProgress + dt / overboilDuration;
    if (nextOverboil >= 1) {
      return {
        status: 'burned',
        progress: 1,
        overboilProgress: 1,
      };
    }
    return {
      ...kettle,
      overboilProgress: nextOverboil,
    };
  }

  return kettle;
}

/**
 * Computes item sell price + speed tip based on customer patience ratio, streak combo, weather bonus, and unlocked upgrades.
 */
export function calculateOrderReward(
  deliveredItems: MenuItemId[],
  customer: Pick<CustomerSlot, 'patience' | 'maxPatience' | 'archetype'>,
  unlockedUpgrades: UpgradeId[],
  comboCount: number = 0,
  isRainy: boolean = false
): {
  baseTaka: number;
  tipTaka: number;
  totalTaka: number;
  keptStreak: boolean;
} {
  const hasPremiumLeaves = unlockedUpgrades.includes('sreemangal_leaves');
  let baseTaka = 0;

  for (const itemId of deliveredItems) {
    const def = MENU_ITEMS[itemId];
    baseTaka += def.basePrice + (def.isTea && hasPremiumLeaves ? 5 : 0);
  }

  const patienceRatio = Math.max(
    0,
    Math.min(1, customer.patience / Math.max(1, customer.maxPatience))
  );
  const archetypeDef = CUSTOMER_ARCHETYPES[customer.archetype];

  // Streak continues as long as order is served before patience hits Red (> 0.25)
  const keptStreak = patienceRatio > 0.25;

  // Tip awarded when patience is in Green (>55%) or Yellow (>30%)
  let tipTaka = 0;
  if (patienceRatio > 0.6) {
    tipTaka = Math.round(3 * archetypeDef.tipMultiplier);
  } else if (patienceRatio > 0.3) {
    tipTaka = Math.round(1.5 * archetypeDef.tipMultiplier);
  }

  // Monsoon rain bonus tip on hot teas and fried snacks
  if (isRainy) {
    tipTaka += deliveredItems.length * 2;
  }

  // Streak bonus tip
  if (keptStreak && comboCount >= 2) {
    tipTaka += Math.min(10, comboCount * 2);
  }

  return {
    baseTaka,
    tipTaka,
    totalTaka: baseTaka + tipTaka,
    keptStreak,
  };
}

/**
 * Checks whether the current serving tray can fulfill any (or all) of a customer's unfulfilled items.
 */
export function evaluateServeAttempt(
  tray: ServingTrayState,
  customer: CustomerSlot
): {
  success: boolean;
  deliveredItems: MenuItemId[];
  nextFulfilledItems: boolean[];
  orderCompleted: boolean;
  remainingTray: ServingTrayState;
  reason?: string;
} {
  const cupRecipe = resolveCupRecipe(tray.cupIngredients);
  const hasPartialOrInvalidCup =
    tray.cupIngredients.length > 0 && cupRecipe === null;

  const readyItems = getTrayReadyItems(tray);
  if (readyItems.length === 0) {
    return {
      success: false,
      deliveredItems: [],
      nextFulfilledItems: [...customer.fulfilledItems],
      orderCompleted: false,
      remainingTray: tray,
      reason: hasPartialOrInvalidCup
        ? 'Add Sugar/Milk/Lemon to finish tea!'
        : 'Brew tea or tap a snack first!',
    };
  }

  const nextFulfilled = [...customer.fulfilledItems];
  const deliveredItems: MenuItemId[] = [];
  let cupConsumed = false;
  const remainingSnacks: SnackId[] = [];

  if (cupRecipe) {
    const matchIdx = customer.requestedItems.findIndex(
      (req, idx) => req === cupRecipe && !nextFulfilled[idx]
    );
    if (matchIdx !== -1) {
      nextFulfilled[matchIdx] = true;
      deliveredItems.push(cupRecipe);
      cupConsumed = true;
    }
  }

  for (const snack of tray.snacks) {
    const matchIdx = customer.requestedItems.findIndex(
      (req, idx) => req === snack && !nextFulfilled[idx]
    );
    if (matchIdx !== -1) {
      nextFulfilled[matchIdx] = true;
      deliveredItems.push(snack);
    } else {
      remainingSnacks.push(snack);
    }
  }

  if (deliveredItems.length === 0) {
    const requestedNames = customer.requestedItems
      .filter((_, idx) => !customer.fulfilledItems[idx])
      .map((id) => MENU_ITEMS[id].name)
      .join(' + ');
    return {
      success: false,
      deliveredItems: [],
      nextFulfilledItems: [...customer.fulfilledItems],
      orderCompleted: false,
      remainingTray: tray,
      reason: `Wants ${requestedNames}!`,
    };
  }

  const orderCompleted = nextFulfilled.every(Boolean);

  return {
    success: true,
    deliveredItems,
    nextFulfilledItems: nextFulfilled,
    orderCompleted,
    remainingTray: {
      cupIngredients: cupConsumed ? [] : tray.cupIngredients,
      snacks: remainingSnacks,
    },
  };
}

/**
 * Generates a customer order scaled to the current day and weather event.
 * Waiting period is slow and comfortable so players can enjoy preparing teas and snacks.
 */
export function generateCustomerOrder(
  day: number,
  slotIndex: number,
  seedRandom: () => number = Math.random,
  isRainy: boolean = false
): CustomerSlot {
  const archetypes: CustomerArchetypeId[] = [
    'office_commuter',
    'uni_student',
    'rickshaw_mama',
  ];
  const archetypeId =
    archetypes[
      (slotIndex + Math.floor(seedRandom() * archetypes.length)) %
        archetypes.length
    ] || 'office_commuter';
  const arch = CUSTOMER_ARCHETYPES[archetypeId];

  const availableCombos = arch.preferredItems.filter((combo) =>
    combo.every((itemId) => MENU_ITEMS[itemId].unlockDay <= day)
  );

  // On Day 1, favor single-item orders 75% of the time so players can comfortably learn recipes
  let chosenCombo: MenuItemId[] =
    availableCombos[Math.floor(seedRandom() * availableCombos.length)] || [
      'lal_cha',
    ];
  if (day === 1 && chosenCombo.length > 1 && seedRandom() < 0.75) {
    chosenCombo = [chosenCombo[0]];
  }

  if (day >= 2 && seedRandom() < 0.25) {
    chosenCombo =
      seedRandom() < 0.5 ? ['lal_cha', 'somucha'] : ['somucha'];
  }

  if (day >= 3 && seedRandom() < 0.28) {
    chosenCombo =
      seedRandom() < 0.5 ? ['malai_cha'] : ['malai_cha', 'biscuit'];
  } else if (isRainy && seedRandom() < 0.45) {
    chosenCombo =
      day >= 2 && seedRandom() < 0.4
        ? ['dudh_cha', 'somucha']
        : ['dudh_cha', 'shingara'];
  }

  // Slow, relaxing patience decay on Day 1, and very gentle scaling on higher days
  const daySpeedFactor =
    day === 1 ? 1.25 : Math.max(0.85, 1.15 - (day - 1) * 0.04);
  const maxPatience = Math.round(arch.patienceSeconds * daySpeedFactor);

  return {
    slotIndex,
    id: `cust_${Date.now()}_${slotIndex}_${Math.floor(seedRandom() * 10000)}`,
    archetype: archetypeId,
    name: arch.name,
    requestedItems: [...chosenCombo],
    fulfilledItems: chosenCombo.map(() => false),
    patience: maxPatience,
    maxPatience,
    arrivedAt: Date.now(),
    bobPhase: seedRandom() * Math.PI * 2,
    reaction: 'none',
    reactionTimer: 0,
  };
}

/**
 * Evaluates newly unlocked achievements based on current session and lifetime stats.
 */
export function evaluateNewAchievements(
  alreadyUnlocked: AchievementId[],
  stats: {
    lifetimeTaka: number;
    currentStreak: number;
    rainyServes: number;
    servedMalaiCha: boolean;
    dayReached: number;
  }
): AchievementId[] {
  const newlyUnlocked: AchievementId[] = [];
  const check = (id: AchievementId, condition: boolean) => {
    if (condition && !alreadyUnlocked.includes(id)) {
      newlyUnlocked.push(id);
    }
  };

  check('first_100_taka', stats.lifetimeTaka >= 100);
  check('streak_5x', stats.currentStreak >= 5);
  check('rainy_hero', stats.rainyServes >= 5);
  check('malai_master', stats.servedMalaiCha);
  check('day_5_veteran', stats.dayReached >= 5);

  return newlyUnlocked;
}

/**
 * Formats the Bangla-English Share Score text card for Mobile Share / PC Clipboard.
 */
export function formatShareScoreCard(stats: {
  day: number;
  dayTakaEarned: number;
  customersServed: number;
  bestStreak: number;
  highScore: number;
  url?: string;
}): string {
  const link = stats.url || 'https://tong-er-dokan.ai.studio';
  return [
    `☕ টং-এর দোকান (Tong-er Dokan) — Day ${stats.day} Hisab!`,
    `💰 Today's Earning: ৳${stats.dayTakaEarned} (Best: ৳${stats.highScore})`,
    `🧑‍🤝‍🧑 Customers Served: ${stats.customersServed} | 🔥 Best Streak: ${stats.bestStreak}x`,
    `Can you run the busiest roadside tea stall? Play here: ${link}`,
  ].join('\n');
}

/**
 * Generates funny, context-aware local tea stall gossip & news items for the retro HUD scrolling ticker.
 */
export function buildTongGossipTickerItems(context: {
  day: number;
  isRainy: boolean;
  isLoadShedding: boolean;
  hasIpsLight: boolean;
  comboCount: number;
  isKettleOverboiling: boolean;
  activeArchetypes: CustomerArchetypeId[];
  customersServed: number;
}): string[] {
  const headlines: string[] = [];

  if (context.isKettleOverboiling) {
    headlines.push(
      '🫖 কেটলি সতর্কবার্তা: চা টগবগ করে ফুটছে! পুড়ে যাওয়ার আগেই তাড়াতাড়ি কাপে ঢালুন! (Kettle is about to overboil!)'
    );
  }

  if (context.isLoadShedding) {
    if (context.hasIpsLight) {
      headlines.push(
        '⚡ লোডশেডিং স্পেশাল: পুরো মহল্লায় কারেন্ট নেই, কিন্তু মামার টং-এ IPS আর হারিকেন দুই-ই জ্বলছে—দোকানে উপচে পড়া ভিড়!'
      );
    } else {
      headlines.push(
        '🕯 লোডশেডিং গুজব: কারেন্ট চলে গেছে! রিকশা মামার দাবি—হারিকেন ও মোমবাতির আলোয় দুধ চায়ের স্বাদ দ্বিগুণ হয়ে যায়!'
      );
    }
  }

  if (context.isRainy) {
    headlines.push(
      '🌧 বৃষ্টির খবর: বাইরে ঝুম বৃষ্টি! গরম চা আর মচমচে সিঙ্গারার সাথে খুশি কাস্টমাররা +৳2 এক্সট্রা বকশিশ দিচ্ছে!'
    );
  }

  if (context.comboCount >= 3) {
    headlines.push(
      `🔥 ব্রেকিং রেকর্ড: মামার হাতের জাদুতে টানা ${context.comboCount}x ফায়ার স্ট্রিক! আশেপাশের ৩ গলির মানুষ আপনার চায়ের ভক্ত!`
    );
  }

  if (context.activeArchetypes.includes('office_commuter')) {
    headlines.push(
      '💼 অফিসের বড় ভাই: "মামা, কড়া করে এক কাপ চা দেন তো! বসের ফাইল জমা দিতে হবে—তাড়াতাড়ি দিলে ডাবল টিপস পাকা!"'
    );
  }

  if (context.activeArchetypes.includes('rickshaw_mama')) {
    headlines.push(
      '🚲 রিকশা মামার আড্ডা: "সারা শহর খ্যাপ মেরে এসে এই টং-এর এক কাপ কড়া দুধ চা আর বিস্কুট না খেলে পেডেল ঘোরে না!"'
    );
  }

  if (context.activeArchetypes.includes('uni_student')) {
    headlines.push(
      '🎒 ভার্সিটি গসিপ: "কাল সকালে অ্যাসাইনমেন্ট জমা, আজকে লাল চা আর সিঙ্গারা খেয়ে সারা রাত গ্রুপ স্টাডি চলবে!"'
    );
  }

  if (context.day >= 3) {
    headlines.push(
      '🥛 মহল্লা রিভিউ: মামার স্পেশাল ঘন মালাই চায়ের সুনাম এখন পুরো শহরে—কাপ শেষ হওয়ার আগেই অর্ডার আসছে!'
    );
  }

  if (context.customersServed >= 5) {
    headlines.push(
      `☕ টং হিসাব: আজ ইতিমধ্যে ${context.customersServed} জন কাস্টমার খুশি মনে চা খেয়ে গেছেন—ক্যাশবাক্স ভরে উঠছে!`
    );
  }

  // Always include colorful everyday tong-stall gossip
  headlines.push(
    '📰 মহল্লার খবর: পাশের গলির মুরব্বি আজকেও বাকিতে চা খেতে চেয়েছিলেন—মামা হাসিমুখে "নগদ ছাড়া বাকি নাই" বোর্ড দেখিয়ে দিয়েছেন!',
    '🏏 টং টিভি তর্ক: বেঞ্চে বসে দুই কাস্টমারের তুমুল ক্রিকেট আড্ডা চলছে—চায়ের কাপে উঠছে আসল ঝড়!'
  );

  return headlines;
}

export type TutorialStepId = 'kettle' | 'ingredients' | 'serving' | 'completed';

export interface TutorialStepGuide {
  step: TutorialStepId;
  stepNumber: 1 | 2 | 3;
  title: string;
  bengaliTitle: string;
  instruction: string;
  bengaliHint: string;
  highlightKettle: boolean;
  highlightedIngredients: IngredientId[];
  highlightedSnacks: SnackId[];
  highlightedCustomerSlot: number | null;
  highlightClearTray: boolean;
}

/**
 * Pure state machine that evaluates the active Day 1 Tutorial step (Kettle -> Ingredients -> Serving -> Completed)
 * based on the current kettle, tray, and customer state.
 */
export function evaluateDay1TutorialGuide(params: {
  day: number;
  kettle1: KettleState;
  tray: ServingTrayState;
  customers: (CustomerSlot | null)[];
  customersServed: number;
  tutorialDismissed: boolean;
}): TutorialStepGuide | null {
  const {
    day,
    kettle1,
    tray,
    customers,
    customersServed,
    tutorialDismissed,
  } = params;

  if (day !== 1 || tutorialDismissed) {
    return null;
  }

  if (customersServed >= 1) {
    return {
      step: 'completed',
      stepNumber: 3,
      title: 'TUTORIAL COMPLETE!',
      bengaliTitle: 'সাবাস! আপনি এখন পাকা চা-ওয়ালা!',
      instruction:
        'Great job! Keep brewing cha & serving snacks before customer patience runs out.',
      bengaliHint: 'এভাবেই অর্ডার দেখে গরম চা ও নাশতা পরিবেশন করে যান!',
      highlightKettle: false,
      highlightedIngredients: [],
      highlightedSnacks: [],
      highlightedCustomerSlot: null,
      highlightClearTray: false,
    };
  }

  // 1. Check if the tray already has a finished item that can be served to a waiting customer
  for (let i = 0; i < customers.length; i++) {
    const cust = customers[i];
    if (cust && evaluateServeAttempt(tray, cust).success) {
      return {
        step: 'serving',
        stepNumber: 3,
        title: 'STEP 3/3: SERVE ORDER',
        bengaliTitle: '৩য় ধাপ: চা পরিবেশন',
        instruction: `Order ready! Tap the green SERVE ★ button on Slot ${i + 1} (or press SPACE) to serve & earn Taka!`,
        bengaliHint: 'অর্ডার প্রস্তুত! সবুজ SERVE ★ বাটনে ট্যাপ করে চা দিন!',
        highlightKettle: false,
        highlightedIngredients: [],
        highlightedSnacks: [],
        highlightedCustomerSlot: i,
        highlightClearTray: false,
      };
    }
  }

  // 2. Check if the player accidentally created a spoiled mix in the cup
  const cupStatus = describeCupContents(tray.cupIngredients);
  if (cupStatus.isRuined) {
    return {
      step: 'ingredients',
      stepNumber: 2,
      title: 'STEP 2/3: CLEAR CUP',
      bengaliTitle: 'কাপ পরিষ্কার করুন',
      instruction:
        'Milk and Lemon curdled the tea! Tap CLEAR TRAY to pour a fresh cup.',
      bengaliHint: 'CLEAR TRAY বাটনে ট্যাপ করে আবার নতুন করে চা বানান।',
      highlightKettle: false,
      highlightedIngredients: [],
      highlightedSnacks: [],
      highlightedCustomerSlot: null,
      highlightClearTray: true,
    };
  }

  // Find the first waiting customer and their first unfulfilled requested item
  const firstCustomer = customers.find((c): c is CustomerSlot => c !== null) || null;
  const targetItemId: MenuItemId =
    firstCustomer?.requestedItems.find(
      (_, idx) => !firstCustomer.fulfilledItems[idx]
    ) || 'lal_cha';
  const targetItemDef = MENU_ITEMS[targetItemId];

  // 3. If the target order is a tea and the cup doesn't have brewed tea ('tea_base') yet -> STEP 1: KETTLE
  if (targetItemDef.isTea && !tray.cupIngredients.includes('tea_base')) {
    const kettleInstruction =
      kettle1.status === 'ready'
        ? 'Kettle is hot & ready! Tap KETTLE [1] below to pour brewed tea into your cup.'
        : kettle1.status === 'brewing'
          ? 'Kettle is boiling! Wait a moment until it turns green, then tap KETTLE [1] to pour.'
          : kettle1.status === 'burned'
            ? 'Kettle overboiled! Tap KETTLE [1] to clean it, then tap again to brew.'
            : 'Tap KETTLE [1] below to boil fresh tea on the stove!';

    return {
      step: 'kettle',
      stepNumber: 1,
      title: 'STEP 1/3: TEA KETTLE',
      bengaliTitle: '১ম ধাপ: কেটলি থেকে চা',
      instruction: kettleInstruction,
      bengaliHint: 'নিচের KETTLE [1] বাটনে ট্যাপ করে কাপে গরম লিকার চা ঢালুন!',
      highlightKettle: true,
      highlightedIngredients: [],
      highlightedSnacks: [],
      highlightedCustomerSlot: null,
      highlightClearTray: false,
    };
  }

  // 4. STEP 2: INGREDIENTS (or SNACK) to finish the customer's requested item
  if (targetItemDef.isTea) {
    // Determine which ingredients are still needed in the cup
    const remainingNeeded: IngredientId[] = [];
    const currentCounts: Record<string, number> = {};
    for (const ing of tray.cupIngredients) {
      currentCounts[ing] = (currentCounts[ing] || 0) + 1;
    }

    const reqCounts: Record<string, number> = {};
    for (const reqIng of targetItemDef.requiredIngredients) {
      if (reqIng === 'tea_base') continue;
      reqCounts[reqIng] = (reqCounts[reqIng] || 0) + 1;
    }

    for (const [ingKey, neededCount] of Object.entries(reqCounts)) {
      const haveCount = currentCounts[ingKey] || 0;
      if (haveCount < neededCount) {
        remainingNeeded.push(ingKey as IngredientId);
      }
    }

    // Check if the player added an ingredient that doesn't belong in this customer's tea
    const hasWrongIngredient = tray.cupIngredients.some(
      (ing) =>
        ing !== 'tea_base' && !targetItemDef.requiredIngredients.includes(ing)
    );

    if (hasWrongIngredient) {
      return {
        step: 'ingredients',
        stepNumber: 2,
        title: 'STEP 2/3: RESET CUP',
        bengaliTitle: 'অর্ডার অনুযায়ী চা বানান',
        instruction: `Customer wants ${targetItemDef.name}! Tap CLEAR TRAY to reset the cup, or finish this tea for another customer.`,
        bengaliHint: `কাস্টমার চেয়েছেন ${targetItemDef.bengaliName}! CLEAR TRAY চেপে নতুন কাপ নিন।`,
        highlightKettle: false,
        highlightedIngredients: [],
        highlightedSnacks: [],
        highlightedCustomerSlot: null,
        highlightClearTray: true,
      };
    }

    const ingLabels: Record<IngredientId, string> = {
      tea_base: 'KETTLE [1]',
      sugar: 'SUGAR [2]',
      milk: 'MILK [3]',
      lemon: 'LEMON [4]',
      malai: 'MALAI [8]',
    };

    const nextButtonsText = remainingNeeded
      .map((id) => ingLabels[id])
      .join(' + ');

    return {
      step: 'ingredients',
      stepNumber: 2,
      title: 'STEP 2/3: MIX TEA',
      bengaliTitle: '২য় ধাপ: উপকরণ মেশান',
      instruction: `Customer wants ${targetItemDef.name} (${targetItemDef.bengaliName})! Tap ${nextButtonsText || 'SUGAR [2]'} to mix the cup.`,
      bengaliHint: `${targetItemDef.bengaliName} বানাতে হাইলাইট করা বাটনে ট্যাপ করুন!`,
      highlightKettle: false,
      highlightedIngredients: remainingNeeded,
      highlightedSnacks: [],
      highlightedCustomerSlot: null,
      highlightClearTray: false,
    };
  }

  // If the customer's first unfulfilled item is a direct-tap snack (Biscuit / Shingara)
  const snackId: SnackId = targetItemDef.snackId || 'biscuit';
  return {
    step: 'ingredients',
    stepNumber: 2,
    title: 'STEP 2/3: ADD SNACK',
    bengaliTitle: '২য় ধাপ: ট্রেতে নাশতা নিন',
    instruction: `Customer wants ${targetItemDef.name} (${targetItemDef.bengaliName})! Tap the glowing ${targetItemDef.name.toUpperCase()} button below.`,
    bengaliHint: `নিচের হাইলাইট করা ${targetItemDef.bengaliName} বাটনে ট্যাপ করুন!`,
    highlightKettle: false,
    highlightedIngredients: [],
    highlightedSnacks: [snackId],
    highlightedCustomerSlot: null,
    highlightClearTray: false,
  };
}



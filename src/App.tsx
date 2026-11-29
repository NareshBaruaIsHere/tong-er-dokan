import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ACHIEVEMENTS,
  AchievementId,
  CUSTOMER_ARCHETYPES,
  CustomerSlot,
  IngredientId,
  KettleState,
  MENU_ITEMS,
  SHIFT_DURATION_SECONDS,
  ServingTrayState,
  SnackId,
  UpgradeId,
  buildTongGossipTickerItems,
  calculateOrderReward,
  createEmptyTray,
  createIdleKettle,
  describeCupContents,
  evaluateDay1TutorialGuide,
  evaluateNewAchievements,
  evaluateServeAttempt,
  generateCustomerOrder,
  getTrayReadyItems,
  stepKettle,
} from './game/rules';
import {
  CustomerDepartReaction,
  FloatingText,
  SeasonThemeName,
  SparkleParticle,
  renderStallCanvas,
  seasonalThemeManager,
} from './game/pixelRenderer';
import { soundEngine } from './game/audio';
import { PixelItemIcon, PixelKettleIcon } from './components/PixelIcons';
import { TitleScreenOverlay } from './components/TitleScreenOverlay';
import { DailyHisabModal } from './components/DailyHisabModal';
import { AchievementsModal } from './components/AchievementsModal';
import { usePWAInstall } from './hooks/usePWAInstall';

type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

interface PersistedSaveData {
  highScore: number;
  day: number;
  bestDay: number;
  walletTaka: number;
  lifetimeTaka: number;
  rainyServes: number;
  servedMalaiCha: boolean;
  unlockedUpgrades: UpgradeId[];
  unlockedAchievements: AchievementId[];
  muted: boolean;
}

const STORAGE_KEY = 'tong_er_dokan_save_v1';

function loadSaveData(): PersistedSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const savedDay = Math.max(1, Number(parsed.day) || 1);
      const savedBestDay = Math.max(savedDay, Number(parsed.bestDay) || 1);
      return {
        highScore: Number(parsed.highScore) || 0,
        day: savedDay,
        bestDay: savedBestDay,
        walletTaka: Math.max(0, Number(parsed.walletTaka) || 0),
        lifetimeTaka: Math.max(0, Number(parsed.lifetimeTaka) || 0),
        rainyServes: Math.max(0, Number(parsed.rainyServes) || 0),
        servedMalaiCha: Boolean(parsed.servedMalaiCha),
        unlockedUpgrades: Array.isArray(parsed.unlockedUpgrades)
          ? parsed.unlockedUpgrades
          : [],
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
          ? parsed.unlockedAchievements
          : [],
        muted: Boolean(parsed.muted),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    highScore: 0,
    day: 1,
    bestDay: 1,
    walletTaka: 0,
    lifetimeTaka: 0,
    rainyServes: 0,
    servedMalaiCha: false,
    unlockedUpgrades: [],
    unlockedAchievements: [],
    muted: false,
  };
}

function saveToStorage(data: PersistedSaveData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const initialSave = useRef<PersistedSaveData>(loadSaveData());
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [gameState, setGameState] = useState<GameScreenState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [day, setDay] = useState<number>(initialSave.current.day);
  const [bestDay, setBestDay] = useState<number>(initialSave.current.bestDay);
  const [highScore, setHighScore] = useState<number>(
    initialSave.current.highScore
  );
  const [walletTaka, setWalletTaka] = useState<number>(
    initialSave.current.walletTaka
  );
  const [unlockedUpgrades, setUnlockedUpgrades] = useState<UpgradeId[]>(
    initialSave.current.unlockedUpgrades
  );
  const [unlockedAchievements, setUnlockedAchievements] = useState<
    AchievementId[]
  >(initialSave.current.unlockedAchievements);
  const [newlyUnlockedAchievements, setNewlyUnlockedAchievements] = useState<
    AchievementId[]
  >([]);
  const [isNewHighScore, setIsNewHighScore] = useState<boolean>(false);

  // Live HUD state
  const [timeLeft, setTimeLeft] = useState<number>(SHIFT_DURATION_SECONDS);
  const [dayTaka, setDayTaka] = useState<number>(0);
  const [dayTips, setDayTips] = useState<number>(0);
  const [customersServed, setCustomersServed] = useState<number>(0);
  const [missedOrders, setMissedOrders] = useState<number>(0);
  const [comboCount, setComboCount] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(() => {
    soundEngine.setMuted(initialSave.current.muted);
    return initialSave.current.muted;
  });

  // Interactive Counter Deck states
  const [kettle1, setKettle1] = useState<KettleState>(createIdleKettle);
  const [kettle2, setKettle2] = useState<KettleState>(createIdleKettle);
  const [tray, setTray] = useState<ServingTrayState>(createEmptyTray);
  const [customers, setCustomers] = useState<(CustomerSlot | null)[]>([
    null,
    null,
    null,
  ]);
  const [trayShake, setTrayShake] = useState<boolean>(false);
  const [isRainy, setIsRainy] = useState<boolean>(false);
  const [isLoadShedding, setIsLoadShedding] = useState<boolean>(false);
  const [seasonOverride, setSeasonOverride] =
    useState<SeasonThemeName | null>(null);
  const [showRecipeModal, setShowRecipeModal] = useState<boolean>(false);
  const [showAchievementsModal, setShowAchievementsModal] =
    useState<boolean>(false);
  const [confirmResetStep, setConfirmResetStep] = useState<boolean>(false);
  const [showIOSInstallHint, setShowIOSInstallHint] = useState<boolean>(false);
  const [tutorialDismissed, setTutorialDismissed] = useState<boolean>(false);
  const tutorialDismissedRef = useRef<boolean>(false);
  const [phoneSpeakerBoost, setPhoneSpeakerBoost] = useState<boolean>(() => {
    soundEngine.setPhoneSpeakerBoost(true);
    return true;
  });

  // Mutable simulation refs for the 60fps requestAnimationFrame loop
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<{
    time: number;
    timeLeft: number;
    day: number;
    bestDay: number;
    dayTaka: number;
    dayTips: number;
    customersServed: number;
    missedOrders: number;
    comboCount: number;
    bestStreak: number;
    lifetimeTaka: number;
    rainyServes: number;
    servedMalaiCha: boolean;
    kettle1: KettleState;
    kettle2: KettleState;
    k1Warned: boolean;
    k2Warned: boolean;
    tray: ServingTrayState;
    customers: (CustomerSlot | null)[];
    floatingTexts: FloatingText[];
    departReactions: CustomerDepartReaction[];
    sparkles: SparkleParticle[];
    spawnCooldowns: [number, number, number];
    isRainy: boolean;
    isLoadShedding: boolean;
    seasonOverride: SeasonThemeName | null;
    eventTimer: number;
    unlockedUpgrades: UpgradeId[];
    unlockedAchievements: AchievementId[];
    selectedSlotHover: number | null;
  }>({
    time: 0,
    timeLeft: SHIFT_DURATION_SECONDS,
    day: initialSave.current.day,
    bestDay: initialSave.current.bestDay,
    dayTaka: 0,
    dayTips: 0,
    customersServed: 0,
    missedOrders: 0,
    comboCount: 0,
    bestStreak: 0,
    lifetimeTaka: initialSave.current.lifetimeTaka,
    rainyServes: initialSave.current.rainyServes,
    servedMalaiCha: initialSave.current.servedMalaiCha,
    kettle1: createIdleKettle(),
    kettle2: createIdleKettle(),
    k1Warned: false,
    k2Warned: false,
    tray: createEmptyTray(),
    customers: [null, null, null],
    floatingTexts: [],
    departReactions: [],
    sparkles: [],
    spawnCooldowns: [0, 3.0, 6.5],
    isRainy: false,
    isLoadShedding: false,
    seasonOverride: null,
    eventTimer: 18,
    unlockedUpgrades: initialSave.current.unlockedUpgrades,
    unlockedAchievements: initialSave.current.unlockedAchievements,
    selectedSlotHover: null,
  });

  useEffect(() => {
    document.body.dataset.state = gameState;
    soundEngine.syncGameState(gameState);
    if (gameState === 'playing' && !muted) {
      soundEngine.startBgmLoop(false);
      soundEngine.setRainAmbience(simRef.current.isRainy);
    } else {
      soundEngine.setRainAmbience(false);
      soundEngine.stopBgmLoop();
    }
  }, [gameState, muted]);

  const addFloatingText = useCallback(
    (
      x: number,
      y: number,
      text: string,
      color: string,
      subText?: string,
      praiseText?: string
    ) => {
      simRef.current.floatingTexts.push({
        id: Date.now() + Math.random(),
        x,
        y,
        text,
        subText,
        praiseText,
        color,
        age: 0,
        duration: 1.5,
      });
    },
    []
  );

  const spawnCelebrationSparkles = useCallback((cx: number, cy: number) => {
    const colors = ['#fde047', '#34d399', '#38bdf8', '#fb923c', '#ffffff'];
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.25;
      const speed = 32 + Math.random() * 58;
      simRef.current.sparkles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        color: colors[i % colors.length],
        size: i % 2 === 0 ? 4 : 3,
        age: 0,
        duration: 0.55 + Math.random() * 0.25,
      });
    }
  }, []);

  const addDepartReaction = useCallback(
    (slotIndex: number, type: 'happy' | 'angry') => {
      simRef.current.departReactions.push({
        id: Date.now() + Math.random(),
        slotIndex,
        type,
        age: 0,
        duration: 0.9,
      });
    },
    []
  );

  const checkAndUnlockAchievements = useCallback(() => {
    const sim = simRef.current;
    const newlyUnlocked = evaluateNewAchievements(sim.unlockedAchievements, {
      lifetimeTaka: sim.lifetimeTaka,
      currentStreak: sim.comboCount,
      rainyServes: sim.rainyServes,
      servedMalaiCha: sim.servedMalaiCha,
      dayReached: sim.day,
    });

    if (newlyUnlocked.length > 0) {
      const updated = [...sim.unlockedAchievements, ...newlyUnlocked];
      sim.unlockedAchievements = updated;
      setUnlockedAchievements(updated);
      setNewlyUnlockedAchievements((prev) =>
        Array.from(new Set([...prev, ...newlyUnlocked]))
      );

      const firstAch = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]);
      if (firstAch) {
        addFloatingText(
          225,
          102,
          `★ ${firstAch.title.toUpperCase()} ★`,
          '#fde047',
          firstAch.bengaliTitle
        );
      }

      saveToStorage({
        highScore,
        day: sim.day,
        bestDay: sim.bestDay,
        walletTaka,
        lifetimeTaka: sim.lifetimeTaka,
        rainyServes: sim.rainyServes,
        servedMalaiCha: sim.servedMalaiCha,
        unlockedUpgrades: sim.unlockedUpgrades,
        unlockedAchievements: updated,
        muted,
      });
    }
  }, [addFloatingText, highScore, walletTaka, muted]);

  const triggerTrayShake = useCallback(
    (feedbackWord?: string, slotIdx?: number) => {
      setTrayShake(false);
      requestAnimationFrame(() => {
        setTrayShake(true);
      });
      soundEngine.playError();
      if (feedbackWord) {
        const slotCenters = [104, 225, 344];
        const fx = slotIdx !== undefined ? slotCenters[slotIdx] : 225;
        addFloatingText(fx, 195, feedbackWord, '#fb7185');
      }
    },
    [addFloatingText]
  );

  // Start or restart a 90-second shift for the given day
  const startDayShift = useCallback(
    (targetDay: number, fromUserGesture: boolean = true) => {
      const c0 = generateCustomerOrder(targetDay, 0, () => 0.1);
      const c1 = generateCustomerOrder(targetDay, 1, () => 0.45);

      const rainyDay = targetDay >= 2 && targetDay % 2 === 0;
      const nextBestDay = Math.max(simRef.current.bestDay, targetDay);

      simRef.current = {
        ...simRef.current,
        time: 0,
        timeLeft: SHIFT_DURATION_SECONDS,
        day: targetDay,
        bestDay: nextBestDay,
        dayTaka: 0,
        dayTips: 0,
        customersServed: 0,
        missedOrders: 0,
        comboCount: 0,
        bestStreak: 0,
        kettle1: {
          status: 'ready', // Start shift with 1 kettle hot & ready
          progress: 1,
          overboilProgress: 0,
        },
        kettle2: createIdleKettle(),
        k1Warned: false,
        k2Warned: false,
        tray: createEmptyTray(),
        customers: [c0, c1, null],
        floatingTexts: [],
        departReactions: [],
        sparkles: [],
        spawnCooldowns: [0, 0, targetDay === 1 ? 5.5 : 3.0],
        isRainy: rainyDay,
        isLoadShedding: false,
        seasonOverride: null,
        eventTimer: 24,
        unlockedUpgrades,
        selectedSlotHover: null,
      };

      setDay(targetDay);
      setBestDay(nextBestDay);
      setTimeLeft(SHIFT_DURATION_SECONDS);
      setDayTaka(0);
      setDayTips(0);
      setCustomersServed(0);
      setMissedOrders(0);
      setComboCount(0);
      setBestStreak(0);
      setNewlyUnlockedAchievements([]);
      setIsNewHighScore(false);
      setKettle1(simRef.current.kettle1);
      setKettle2(simRef.current.kettle2);
      setTray(simRef.current.tray);
      setCustomers([...simRef.current.customers]);
      setIsRainy(rainyDay);
      setIsLoadShedding(false);
      setSeasonOverride(null);
      setShowRecipeModal(false);
      setShowAchievementsModal(false);
      setConfirmResetStep(false);
      if (targetDay === 1) {
        tutorialDismissedRef.current = false;
        setTutorialDismissed(false);
      }
      setGameState('playing');

      if (fromUserGesture) {
        soundEngine.startBgmLoop(true);
        soundEngine.setRainAmbience(rainyDay);
      }
      checkAndUnlockAchievements();

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [unlockedUpgrades, checkAndUnlockAchievements]
  );

  // Initialize shift if booted directly with ?autostart=1
  const didAutostartRef = useRef(false);
  useEffect(() => {
    if (
      gameState === 'playing' &&
      !didAutostartRef.current &&
      simRef.current.customers.every((c) => c === null)
    ) {
      didAutostartRef.current = true;
      startDayShift(day, false);
    }
  }, [gameState, day, startDayShift]);

  // Action 1: Tap Kettle
  const handleKettleTap = useCallback(
    (burnerIndex: 1 | 2 = 1) => {
      if (gameState !== 'playing') return;
      soundEngine.startBgmLoop();
      const key = burnerIndex === 1 ? 'kettle1' : 'kettle2';
      const currentKettle = simRef.current[key];

      if (currentKettle.status === 'idle') {
        const next: KettleState = {
          status: 'brewing',
          progress: 0,
          overboilProgress: 0,
        };
        simRef.current[key] = next;
        if (burnerIndex === 1) {
          simRef.current.k1Warned = false;
          setKettle1(next);
        } else {
          simRef.current.k2Warned = false;
          setKettle2(next);
        }
        soundEngine.playTap(0.95);
        return;
      }

      if (currentKettle.status === 'burned') {
        const next = createIdleKettle();
        simRef.current[key] = next;
        if (burnerIndex === 1) {
          simRef.current.k1Warned = false;
          setKettle1(next);
        } else {
          simRef.current.k2Warned = false;
          setKettle2(next);
        }
        soundEngine.playTrash();
        return;
      }

      if (currentKettle.status === 'brewing') {
        soundEngine.playTap(0.8);
        return;
      }

      if (currentKettle.status === 'ready') {
        if (simRef.current.tray.cupIngredients.includes('tea_base')) {
          triggerTrayShake('ADD SUGAR/MILK!');
          return;
        }

        const nextTray: ServingTrayState = {
          ...simRef.current.tray,
          cupIngredients: ['tea_base', ...simRef.current.tray.cupIngredients],
        };
        // Immediately auto-start brewing the next batch so players never get stuck waiting!
        const nextKettle: KettleState = {
          status: 'brewing',
          progress: 0,
          overboilProgress: 0,
        };
        simRef.current.tray = nextTray;
        simRef.current[key] = nextKettle;

        setTray(nextTray);
        if (burnerIndex === 1) {
          simRef.current.k1Warned = false;
          setKettle1(nextKettle);
        } else {
          simRef.current.k2Warned = false;
          setKettle2(nextKettle);
        }

        soundEngine.playPour();
      }
    },
    [gameState, triggerTrayShake]
  );

  // Action 2: Tap Ingredient (Sugar, Milk, Lemon, Malai)
  const handleAddIngredient = useCallback(
    (ingredient: IngredientId) => {
      if (gameState !== 'playing') return;
      soundEngine.startBgmLoop();

      const currentIngs = simRef.current.tray.cupIngredients;
      // Guard against duplicate taps of the same ingredient so a double-tap never creates a "Spoiled Mix"
      if (currentIngs.includes(ingredient)) {
        soundEngine.playTap(0.9);
        return;
      }

      if (!currentIngs.includes('tea_base')) {
        // Automatically pour from ready kettle if available & start re-brewing!
        if (simRef.current.kettle1.status === 'ready') {
          simRef.current.kettle1 = {
            status: 'brewing',
            progress: 0,
            overboilProgress: 0,
          };
          simRef.current.k1Warned = false;
          setKettle1(simRef.current.kettle1);
          const autoTray: ServingTrayState = {
            ...simRef.current.tray,
            cupIngredients: ['tea_base', ingredient],
          };
          simRef.current.tray = autoTray;
          setTray(autoTray);
          soundEngine.playPour();
          return;
        } else if (
          unlockedUpgrades.includes('second_burner') &&
          simRef.current.kettle2.status === 'ready'
        ) {
          simRef.current.kettle2 = {
            status: 'brewing',
            progress: 0,
            overboilProgress: 0,
          };
          simRef.current.k2Warned = false;
          setKettle2(simRef.current.kettle2);
          const autoTray: ServingTrayState = {
            ...simRef.current.tray,
            cupIngredients: ['tea_base', ingredient],
          };
          simRef.current.tray = autoTray;
          setTray(autoTray);
          soundEngine.playPour();
          return;
        } else {
          // Even if kettle is mid-boil or idle, allow adding brewed tea + ingredient smoothly and re-boil kettle so players never hit a frustrating wall!
          simRef.current.kettle1 = {
            status: 'brewing',
            progress: 0,
            overboilProgress: 0,
          };
          simRef.current.k1Warned = false;
          setKettle1(simRef.current.kettle1);
          const autoTray: ServingTrayState = {
            ...simRef.current.tray,
            cupIngredients: ['tea_base', ingredient],
          };
          simRef.current.tray = autoTray;
          setTray(autoTray);
          soundEngine.playPour();
          return;
        }
      }

      if (currentIngs.length >= 5) {
        triggerTrayShake('CUP FULL!');
        return;
      }

      const nextTray: ServingTrayState = {
        ...simRef.current.tray,
        cupIngredients: [...currentIngs, ingredient],
      };
      simRef.current.tray = nextTray;
      setTray(nextTray);
      soundEngine.playTap(1.15);
    },
    [gameState, triggerTrayShake, unlockedUpgrades]
  );

  // Action 3: Tap Snack (Biscuit, Shingara, Somucha)
  const handleAddSnack = useCallback(
    (snack: SnackId) => {
      if (gameState !== 'playing') return;
      soundEngine.startBgmLoop();

      if (simRef.current.tray.snacks.length >= 2) {
        triggerTrayShake('TRAY FULL!');
        return;
      }

      const nextTray: ServingTrayState = {
        ...simRef.current.tray,
        snacks: [...simRef.current.tray.snacks, snack],
      };
      simRef.current.tray = nextTray;
      setTray(nextTray);
      soundEngine.playTap(1.25);
    },
    [gameState, triggerTrayShake]
  );

  // Action 4: Clear Serving Tray
  const handleClearTray = useCallback(() => {
    if (gameState !== 'playing') return;
    if (
      simRef.current.tray.cupIngredients.length === 0 &&
      simRef.current.tray.snacks.length === 0
    ) {
      return;
    }

    const empty = createEmptyTray();
    simRef.current.tray = empty;
    setTray(empty);
    soundEngine.playTrash();
  }, [gameState]);

  // Action 5: Serve a Specific Customer Slot (0, 1, or 2)
  const handleServeCustomer = useCallback(
    (slotIndex: number) => {
      if (gameState !== 'playing') return;
      soundEngine.startBgmLoop();
      const customer = simRef.current.customers[slotIndex];
      if (!customer) return;

      let evaluation = evaluateServeAttempt(simRef.current.tray, customer);

      // Smart Redirect: if the player tapped a customer whose order doesn't match the tray,
      // check if another waiting customer DOES match what's on the tray and serve them automatically!
      if (!evaluation.success) {
        for (let altIdx = 0; altIdx < 3; altIdx++) {
          const altCust = simRef.current.customers[altIdx];
          if (altCust && altIdx !== slotIndex) {
            const altEval = evaluateServeAttempt(simRef.current.tray, altCust);
            if (altEval.success) {
              slotIndex = altIdx;
              evaluation = altEval;
              break;
            }
          }
        }
      }

      const targetCustomer = simRef.current.customers[slotIndex];
      if (!targetCustomer || !evaluation.success) {
        simRef.current.comboCount = 0;
        setComboCount(0);
        triggerTrayShake(evaluation.reason || 'WRONG ORDER!', slotIndex);
        return;
      }

      // Valid delivery! Update Serve Streak / Combo
      const patienceRatio =
        targetCustomer.patience / Math.max(1, targetCustomer.maxPatience);
      const nextCombo =
        patienceRatio > 0.25 ? simRef.current.comboCount + 1 : 1;
      simRef.current.comboCount = nextCombo;
      setComboCount(nextCombo);

      if (nextCombo > simRef.current.bestStreak) {
        simRef.current.bestStreak = nextCombo;
        setBestStreak(nextCombo);
      }

      const reward = calculateOrderReward(
        evaluation.deliveredItems,
        targetCustomer,
        simRef.current.unlockedUpgrades,
        nextCombo,
        simRef.current.isRainy
      );

      simRef.current.dayTaka += reward.totalTaka;
      simRef.current.dayTips += reward.tipTaka;
      simRef.current.lifetimeTaka += reward.totalTaka;
      if (simRef.current.isRainy) {
        simRef.current.rainyServes += 1;
      }
      if (evaluation.deliveredItems.includes('malai_cha')) {
        simRef.current.servedMalaiCha = true;
      }
      simRef.current.tray = evaluation.remainingTray;

      // Increment Served counter on every successful item delivery so Served never stays 0!
      simRef.current.customersServed += 1;
      setCustomersServed(simRef.current.customersServed);

      setDayTaka(simRef.current.dayTaka);
      setDayTips(simRef.current.dayTips);
      setTray(evaluation.remainingTray);

      const slotCenters = [104, 225, 344];
      const cx = slotCenters[slotIndex] || 225;
      const archDef = CUSTOMER_ARCHETYPES[targetCustomer.archetype];
      const praise =
        archDef.praisePhrases[
          Math.floor(Math.random() * archDef.praisePhrases.length)
        ];

      const subParts: string[] = [];
      if (reward.tipTaka > 0) subParts.push(`TIP +৳${reward.tipTaka}!`);
      if (nextCombo >= 3) subParts.push(`${nextCombo}x FIRE!`);
      else if (nextCombo === 2) subParts.push(`2x STREAK!`);

      addFloatingText(
        cx,
        152,
        `+৳${reward.totalTaka}`,
        '#4ade80',
        subParts.join(' '),
        praise
      );
      spawnCelebrationSparkles(cx, 195);

      soundEngine.playServeSuccess(nextCombo);
      checkAndUnlockAchievements();

      if (evaluation.orderCompleted) {
        simRef.current.customers[slotIndex] = null;
        simRef.current.spawnCooldowns[slotIndex] =
          simRef.current.day === 1
            ? 2.4
            : Math.max(1.4, 2.4 - simRef.current.day * 0.18);
        addDepartReaction(slotIndex, 'happy');
        setCustomers([...simRef.current.customers]);
      } else {
        const updatedCustomer: CustomerSlot = {
          ...targetCustomer,
          fulfilledItems: evaluation.nextFulfilledItems,
          patience: Math.min(
            targetCustomer.maxPatience,
            targetCustomer.patience + 8
          ),
        };
        simRef.current.customers[slotIndex] = updatedCustomer;
        setCustomers([...simRef.current.customers]);
      }
    },
    [
      gameState,
      addFloatingText,
      spawnCelebrationSparkles,
      addDepartReaction,
      checkAndUnlockAchievements,
      triggerTrayShake,
    ]
  );

  // Action 6: Auto-Serve First Matching Customer
  const handleServeBestMatchingCustomer = useCallback(() => {
    if (gameState !== 'playing') return;

    for (let i = 0; i < 3; i++) {
      const cust = simRef.current.customers[i];
      if (cust) {
        const check = evaluateServeAttempt(simRef.current.tray, cust);
        if (check.success) {
          handleServeCustomer(i);
          return;
        }
      }
    }

    const firstCustIdx = simRef.current.customers.findIndex((c) => c !== null);
    if (firstCustIdx !== -1) {
      handleServeCustomer(firstCustIdx);
    }
  }, [gameState, handleServeCustomer]);

  // Keyboard shortcuts for Desktop PC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;

      if (gameState === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startDayShift(day);
        }
        return;
      }

      if (gameState === 'gameover') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startDayShift(day + 1);
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        setGameState((prev) =>
          prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev
        );
        return;
      }

      if (gameState !== 'playing') return;

      switch (e.code) {
        case 'Digit1':
        case 'Numpad1':
          e.preventDefault();
          handleKettleTap(1);
          break;
        case 'Digit2':
        case 'Numpad2':
          e.preventDefault();
          handleAddIngredient('sugar');
          break;
        case 'Digit3':
        case 'Numpad3':
          e.preventDefault();
          handleAddIngredient('milk');
          break;
        case 'Digit4':
        case 'Numpad4':
          e.preventDefault();
          handleAddIngredient('lemon');
          break;
        case 'Digit5':
        case 'Numpad5':
          e.preventDefault();
          handleAddSnack('biscuit');
          break;
        case 'Digit6':
        case 'Numpad6':
          e.preventDefault();
          handleAddSnack('shingara');
          break;
        case 'Digit7':
        case 'Numpad7':
          e.preventDefault();
          if (day >= 2) handleAddSnack('somucha');
          break;
        case 'Digit8':
        case 'Numpad8':
          e.preventDefault();
          if (day >= 3) handleAddIngredient('malai');
          break;
        case 'Space':
        case 'Enter':
          e.preventDefault();
          handleServeBestMatchingCustomer();
          break;
        case 'Backspace':
        case 'Delete':
          e.preventDefault();
          handleClearTray();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    gameState,
    day,
    startDayShift,
    handleKettleTap,
    handleAddIngredient,
    handleAddSnack,
    handleServeBestMatchingCustomer,
    handleClearTray,
  ]);

  // Main 60 FPS Simulation & Canvas Render Loop
  useEffect(() => {
    let animId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const sim = simRef.current;
      sim.time += dt;

      if (gameState === 'playing') {
        // 1. Update Shift Timer
        const prevSecond = Math.ceil(sim.timeLeft);
        sim.timeLeft = Math.max(0, sim.timeLeft - dt);
        const nextSecond = Math.ceil(sim.timeLeft);
        if (nextSecond !== prevSecond) {
          setTimeLeft(nextSecond);
        }

        // Check End of 90-Second Day
        if (sim.timeLeft <= 0) {
          const finalDayTaka = sim.dayTaka;
          const updatedWallet = walletTaka + finalDayTaka;
          const updatedHigh = Math.max(highScore, finalDayTaka);
          const beatRecord = finalDayTaka > highScore && finalDayTaka > 0;
          const updatedBestDay = Math.max(sim.bestDay, sim.day);
          sim.bestDay = updatedBestDay;

          setWalletTaka(updatedWallet);
          setHighScore(updatedHigh);
          setBestDay(updatedBestDay);
          setIsNewHighScore(beatRecord);

          saveToStorage({
            highScore: updatedHigh,
            day: sim.day,
            bestDay: updatedBestDay,
            walletTaka: updatedWallet,
            lifetimeTaka: sim.lifetimeTaka,
            rainyServes: sim.rainyServes,
            servedMalaiCha: sim.servedMalaiCha,
            unlockedUpgrades: sim.unlockedUpgrades,
            unlockedAchievements: sim.unlockedAchievements,
            muted,
          });

          soundEngine.playDayComplete();
          setGameState('gameover');
        }

        // 2. Step Kettles + Overboil Audio Warning Cue
        const hasFasterKettle = sim.unlockedUpgrades.includes('faster_kettle');
        const prevK1Status = sim.kettle1.status;
        sim.kettle1 = stepKettle(sim.kettle1, dt, hasFasterKettle);

        if (
          sim.kettle1.status === 'ready' &&
          sim.kettle1.overboilProgress >= 0.72 &&
          !sim.k1Warned
        ) {
          sim.k1Warned = true;
          soundEngine.playOverboilWarning();
        }

        if (sim.kettle1.status !== prevK1Status) {
          setKettle1({ ...sim.kettle1 });
          if (sim.kettle1.status === 'ready') {
            soundEngine.playKettleReady();
          } else if (sim.kettle1.status === 'burned') {
            soundEngine.playError();
          }
        } else if (
          sim.kettle1.status === 'brewing' ||
          sim.kettle1.status === 'ready'
        ) {
          if (Math.floor(sim.time * 12) !== Math.floor((sim.time - dt) * 12)) {
            setKettle1({ ...sim.kettle1 });
          }
        }

        if (sim.unlockedUpgrades.includes('second_burner')) {
          const prevK2Status = sim.kettle2.status;
          sim.kettle2 = stepKettle(sim.kettle2, dt, hasFasterKettle);

          if (
            sim.kettle2.status === 'ready' &&
            sim.kettle2.overboilProgress >= 0.72 &&
            !sim.k2Warned
          ) {
            sim.k2Warned = true;
            soundEngine.playOverboilWarning();
          }

          if (sim.kettle2.status !== prevK2Status) {
            setKettle2({ ...sim.kettle2 });
            if (sim.kettle2.status === 'ready') {
              soundEngine.playKettleReady();
            }
          } else if (
            sim.kettle2.status === 'brewing' ||
            sim.kettle2.status === 'ready'
          ) {
            if (Math.floor(sim.time * 12) !== Math.floor((sim.time - dt) * 12)) {
              setKettle2({ ...sim.kettle2 });
            }
          }
        }

        // 3. Step Customers & Spawns
        let customersChanged = false;
        const slotCenters = [104, 225, 344];
        const isTutorialGuidingFirstOrder =
          sim.day === 1 &&
          sim.customersServed === 0 &&
          !tutorialDismissedRef.current;

        for (let i = 0; i < 3; i++) {
          const cust = sim.customers[i];
          if (cust) {
            // Pause patience drain while the Day 1 tutorial is actively guiding the player's first order
            if (!isTutorialGuidingFirstOrder) {
              cust.patience -= dt;
            }
            if (cust.patience <= 0) {
              sim.customers[i] = null;
              sim.missedOrders += 1;
              sim.comboCount = 0;
              sim.spawnCooldowns[i] = sim.day === 1 ? 3.0 : 2.2;
              setMissedOrders(sim.missedOrders);
              setComboCount(0);
              customersChanged = true;
              addFloatingText(slotCenters[i], 165, 'LEFT UPSET!', '#f87171');
              addDepartReaction(i, 'angry');
              soundEngine.playError();
            }
          } else {
            sim.spawnCooldowns[i] -= dt;
            if (sim.spawnCooldowns[i] <= 0) {
              sim.customers[i] = generateCustomerOrder(
                sim.day,
                i,
                Math.random,
                sim.isRainy
              );
              customersChanged = true;
            }
          }
        }

        if (
          customersChanged ||
          Math.floor(sim.time * 4) !== Math.floor((sim.time - dt) * 4)
        ) {
          soundEngine.setActiveCustomerCount(
            sim.customers.filter(Boolean).length
          );
          setCustomers([...sim.customers]);
        }

        // 4. Dynamic Environmental Events (Monsoon Rain & Load-Shedding)
        sim.eventTimer -= dt;
        if (sim.eventTimer <= 0) {
          sim.eventTimer = 22;
          if (!sim.isLoadShedding && Math.random() < 0.5) {
            sim.isLoadShedding = true;
            setIsLoadShedding(true);
            addFloatingText(
              225,
              110,
              sim.unlockedUpgrades.includes('ips_light')
                ? 'IPS LED ACTIVE!'
                : 'LOAD-SHEDDING!',
              '#fde047',
              'লোডশেডিং — হারিকেনের আলো'
            );
          } else if (sim.isLoadShedding) {
            sim.isLoadShedding = false;
            setIsLoadShedding(false);
            addFloatingText(225, 110, 'POWER RESTORED!', '#4ade80', 'কারেন্ট এসেছে!');
          }
        }
      }

      // 5. Step Floating Texts, Departure Reactions & Sparkle Particles
      if (sim.floatingTexts.length > 0) {
        sim.floatingTexts = sim.floatingTexts
          .map((ft) => ({ ...ft, age: ft.age + dt }))
          .filter((ft) => ft.age < ft.duration);
      }
      if (sim.departReactions.length > 0) {
        sim.departReactions = sim.departReactions
          .map((dr) => ({ ...dr, age: dr.age + dt }))
          .filter((dr) => dr.age < dr.duration);
      }
      if (sim.sparkles.length > 0) {
        sim.sparkles = sim.sparkles
          .map((sp) => ({
            ...sp,
            x: sp.x + sp.vx * dt,
            y: sp.y + sp.vy * dt,
            vy: sp.vy + 95 * dt,
            age: sp.age + dt,
          }))
          .filter((sp) => sp.age < sp.duration);
      }

      // 6. Render Pixel Art Scene on Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderStallCanvas(ctx, canvas.width, canvas.height, {
            time: sim.time,
            day: sim.day,
            customers: sim.customers,
            kettle1: sim.kettle1,
            kettle2: sim.unlockedUpgrades.includes('second_burner')
              ? sim.kettle2
              : null,
            tray: sim.tray,
            floatingTexts: sim.floatingTexts,
            departReactions: sim.departReactions,
            sparkles: sim.sparkles,
            isRainy: sim.isRainy,
            isLoadShedding: sim.isLoadShedding,
            hasIpsLight: sim.unlockedUpgrades.includes('ips_light'),
            selectedSlotHover: sim.selectedSlotHover,
            seasonOverride: sim.seasonOverride,
          });
        }
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [gameState, highScore, walletTaka, muted, addFloatingText, addDepartReaction]);

  // Direct canvas pointerdown support
  const handleCanvasPointerDown = (
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    e.preventDefault();
    if (gameState !== 'playing') return;
    soundEngine.startBgmLoop();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    if (x >= 360 && x <= 430 && y >= 220 && y <= 325) {
      handleKettleTap(1);
      return;
    }

    if (
      unlockedUpgrades.includes('second_burner') &&
      x >= 250 &&
      x < 312 &&
      y >= 220 &&
      y <= 325
    ) {
      handleKettleTap(2);
      return;
    }

    if (y >= 110 && y <= 305) {
      if (x < 164) {
        handleServeCustomer(0);
      } else if (x < 286) {
        handleServeCustomer(1);
      } else {
        handleServeCustomer(2);
      }
    }
  };

  const handleBuyUpgrade = (upgradeId: UpgradeId, cost: number) => {
    if (walletTaka < cost || unlockedUpgrades.includes(upgradeId)) return;
    const nextWallet = walletTaka - cost;
    const nextUpgrades = [...unlockedUpgrades, upgradeId];
    setWalletTaka(nextWallet);
    setUnlockedUpgrades(nextUpgrades);
    simRef.current.unlockedUpgrades = nextUpgrades;

    saveToStorage({
      highScore,
      day,
      bestDay,
      walletTaka: nextWallet,
      lifetimeTaka: simRef.current.lifetimeTaka,
      rainyServes: simRef.current.rainyServes,
      servedMalaiCha: simRef.current.servedMalaiCha,
      unlockedUpgrades: nextUpgrades,
      unlockedAchievements,
      muted,
    });
    soundEngine.playServeSuccess();
  };

  const toggleLoadShedding = () => {
    const next = !simRef.current.isLoadShedding;
    simRef.current.isLoadShedding = next;
    simRef.current.eventTimer = 24;
    setIsLoadShedding(next);
    soundEngine.playTap(next ? 0.85 : 1.15);
    addFloatingText(
      225,
      110,
      next
        ? simRef.current.unlockedUpgrades.includes('ips_light')
          ? 'IPS LED ACTIVE!'
          : 'LOAD-SHEDDING!'
        : 'POWER RESTORED!',
      next ? '#fde047' : '#4ade80',
      next ? 'হারিকেন ও মোমবাতির আলো' : 'কারেন্ট এসেছে!'
    );
  };

  const toggleSeasonTheme = () => {
    const currentSeason = seasonalThemeManager.getSeason(
      simRef.current.day,
      simRef.current.seasonOverride
    );
    const nextSeason: SeasonThemeName =
      currentSeason === 'Winter' ? 'Summer' : 'Winter';
    simRef.current.seasonOverride = nextSeason;
    setSeasonOverride(nextSeason);
    soundEngine.playTap(nextSeason === 'Summer' ? 1.2 : 0.92);
    addFloatingText(
      225,
      110,
      nextSeason === 'Summer' ? '☀ SUMMER THEME!' : '❄ WINTER THEME!',
      nextSeason === 'Summer' ? '#fde047' : '#7dd3fc',
      nextSeason === 'Summer'
        ? 'গ্রীষ্মকাল — ঠান্ডা আইস চা'
        : 'শীতকাল — মাফলার ও গরম চা'
    );
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next, true);
    if (!next && gameState === 'playing') {
      soundEngine.startBgmLoop(true);
      soundEngine.setRainAmbience(isRainy);
    }
    saveToStorage({
      highScore,
      day,
      bestDay,
      walletTaka,
      lifetimeTaka: simRef.current.lifetimeTaka,
      rainyServes: simRef.current.rainyServes,
      servedMalaiCha: simRef.current.servedMalaiCha,
      unlockedUpgrades,
      unlockedAchievements,
      muted: next,
    });
  };

  const togglePhoneSpeakerBoost = () => {
    const next = !phoneSpeakerBoost;
    setPhoneSpeakerBoost(next);
    soundEngine.setPhoneSpeakerBoost(next);
    soundEngine.playTap(next ? 1.2 : 0.95);
  };

  const dismissTutorial = useCallback(() => {
    tutorialDismissedRef.current = true;
    setTutorialDismissed(true);
  }, []);

  const handleResetProgress = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }

    simRef.current = {
      ...simRef.current,
      day: 1,
      bestDay: 1,
      dayTaka: 0,
      dayTips: 0,
      customersServed: 0,
      missedOrders: 0,
      comboCount: 0,
      bestStreak: 0,
      lifetimeTaka: 0,
      rainyServes: 0,
      servedMalaiCha: false,
      unlockedUpgrades: [],
      unlockedAchievements: [],
      tray: createEmptyTray(),
    };

    setDay(1);
    setBestDay(1);
    setHighScore(0);
    setWalletTaka(0);
    setUnlockedUpgrades([]);
    setUnlockedAchievements([]);
    setNewlyUnlockedAchievements([]);
    setDayTaka(0);
    setDayTips(0);
    setCustomersServed(0);
    setMissedOrders(0);
    setComboCount(0);
    setBestStreak(0);
    setTray(createEmptyTray());
    setConfirmResetStep(false);
    setShowRecipeModal(false);
    setGameState('title');
    soundEngine.playTrash();
  };

  const cupInfo = describeCupContents(tray.cupIngredients);
  const readyItemsOnTray = getTrayReadyItems(tray);
  const hasAnyItemOnTray =
    tray.cupIngredients.length > 0 || tray.snacks.length > 0;
  const hasSecondBurner = unlockedUpgrades.includes('second_burner');

  // Check if any waiting customer matches what's currently assembled on the tray
  const hasMatchingCustomerForTray =
    readyItemsOnTray.length > 0 &&
    customers.some((c) => c !== null && evaluateServeAttempt(tray, c).success);

  // Context-aware local tea stall gossip & news items for the retro HUD bottom ticker
  const isKettleOverboiling =
    (kettle1.status === 'ready' && kettle1.overboilProgress >= 0.65) ||
    (hasSecondBurner &&
      kettle2.status === 'ready' &&
      kettle2.overboilProgress >= 0.65);
  const activeArchetypes = customers
    .filter((c): c is CustomerSlot => c !== null)
    .map((c) => c.archetype);

  const gossipHeadlines = buildTongGossipTickerItems({
    day,
    isRainy,
    isLoadShedding,
    hasIpsLight: unlockedUpgrades.includes('ips_light'),
    comboCount,
    isKettleOverboiling,
    activeArchetypes,
    customersServed,
  });

  const activeSeasonTheme = seasonalThemeManager.getTheme(day, seasonOverride);

  // Evaluate active Day 1 Tutorial step (Kettle -> Ingredients -> Serving -> Completed)
  const tutorialGuide =
    gameState === 'playing'
      ? evaluateDay1TutorialGuide({
          day,
          kettle1,
          tray,
          customers,
          customersServed,
          tutorialDismissed,
        })
      : null;

  // Auto-hide the 'TUTORIAL COMPLETE!' celebration banner after 3.5 seconds
  useEffect(() => {
    if (tutorialGuide?.step === 'completed') {
      const timer = window.setTimeout(() => {
        dismissTutorial();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [tutorialGuide?.step, dismissTutorial]);

  return (
    <div className="relative w-full h-[100dvh] bg-[#070a10] flex items-center justify-center overflow-hidden select-none">
      {/* Desktop Ambient Night Street Side Framing */}
      <div className="hidden md:flex fixed left-6 top-6 flex-col gap-1.5 text-amber-200/60 z-20">
        <span className="font-pixel-title text-xs text-amber-400/90">
          টং-এর দোকান
        </span>
        <span className="text-[11px]">Roadside Tea Stall Simulator</span>
        <a
          href="https://github.com/NareshBaruaIsHere"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#1b1109] hover:bg-[#2a190d] border border-amber-500/70 hover:border-amber-300 text-[10px] text-amber-200 hover:text-amber-100 transition-colors cursor-pointer"
        >
          <span className="text-amber-400">★</span>
          <span>Follow:</span>
          <span className="text-teal-300 font-mono-num underline">
            github.com/NareshBaruaIsHere
          </span>
        </a>
      </div>

      {/* 9:16 Vertical Game Stage Container */}
      <main
        className="relative w-full h-full max-w-[450px] max-h-[840px] md:h-[min(100dvh,820px)] md:aspect-[9/16] bg-[#121826] md:border-4 md:border-[#3b2313] shadow-2xl flex flex-col overflow-hidden"
        data-testid="game-stage"
      >
        {/* 1. COMPACT TOP HUD BAR: Uniform 30px height items, fits even 350px-360px phone screens without hiding Pause */}
        <div className="shrink-0 h-[48px] bg-[#1a0f08] border-b-2 border-[#5c3419] px-1.5 flex items-center justify-between gap-1 z-20">
          {/* Left: Day, Season Toggle, Load-Shedding Toggle, Taka & Served */}
          <div className="flex items-center gap-1 min-w-0">
            <div
              className="h-[30px] bg-[#341c0e] border border-amber-600/80 px-1.5 flex items-center justify-center gap-1 shrink-0"
              title={`Current Shift: Day ${day} (${activeSeasonTheme.season} Cycle Day ${activeSeasonTheme.dayInCycle}/7)`}
            >
              <span
                className="font-mono-num text-[10px] font-bold text-amber-200 whitespace-nowrap leading-none"
                data-testid="hud-day"
              >
                DAY {day}
              </span>
              {isRainy && (
                <span
                  className="text-[10px] text-sky-300 font-bold leading-none"
                  title="Monsoon Rain (+৳2 Bonus Tips)"
                >
                  🌧
                </span>
              )}
            </div>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-season-toggle"
              aria-label={`Season Theme: ${activeSeasonTheme.season} (Click to toggle Winter/Summer)`}
              onClick={(e) => {
                toggleSeasonTheme();
                e.currentTarget.blur();
              }}
              className={`pixel-btn w-[28px] h-[30px] border text-[11px] font-bold flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                activeSeasonTheme.season === 'Summer'
                  ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                  : 'bg-sky-950/80 hover:bg-sky-900 border-sky-400/80 text-sky-200'
              }`}
              title={`Active Season: ${activeSeasonTheme.season} (${activeSeasonTheme.bengaliName} · 7-Day Cycle) — Click to Toggle Winter/Summer`}
            >
              <span className="leading-none">
                {activeSeasonTheme.season === 'Summer' ? '☀' : '❄'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-loadshedding-toggle"
              aria-label="Toggle Load-Shedding Hurricane Lantern View"
              onClick={(e) => {
                toggleLoadShedding();
                e.currentTarget.blur();
              }}
              className={`pixel-btn w-[28px] h-[30px] border text-[11px] font-bold flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                isLoadShedding
                  ? 'bg-amber-500/25 border-amber-400 text-amber-300'
                  : 'bg-[#26170c] hover:bg-[#382212] border-amber-700/70 text-amber-200/70'
              }`}
              title={
                isLoadShedding
                  ? 'Load-Shedding Active (Hurricane Lantern On) — Click to Restore Power'
                  : 'Click to Toggle Load-Shedding (Hurricane Lantern View)'
              }
            >
              <span className="leading-none">⚡</span>
            </button>

            <div className="h-[30px] bg-[#111c2d] border border-emerald-600/80 px-1.5 flex items-center justify-center gap-1 shrink-0">
              <span
                className="font-mono-num text-[11px] font-bold text-emerald-400 leading-none"
                data-testid="hud-taka"
              >
                ৳{dayTaka}
              </span>
              <span
                className="text-[10px] text-slate-400 leading-none"
                aria-hidden="true"
              >
                ·
              </span>
              <span
                className="font-mono-num text-[10px] font-bold text-amber-200 leading-none"
                data-testid="hud-served"
                title="Customers Served"
              >
                ✓{customersServed}
              </span>
            </div>
          </div>

          {/* Center: 90s Shift Countdown Timer */}
          <div
            className={`h-[30px] px-2 border flex items-center justify-center shrink-0 ${
              timeLeft <= 15
                ? 'bg-rose-950/90 border-rose-500 text-rose-300'
                : 'bg-[#111c2d] border-amber-500/70 text-amber-200'
            }`}
          >
            <span
              className="font-mono-num text-[11px] font-bold leading-none"
              data-testid="hud-timer"
            >
              {timeLeft}s
            </span>
          </div>

          {/* Right: Achievements / Help / Sound / Pause Icon Buttons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              aria-label="View Dokan Achievements"
              onClick={(e) => {
                setShowAchievementsModal((v) => !v);
                e.currentTarget.blur();
              }}
              className="pixel-btn w-[28px] h-[30px] bg-[#2a170c] hover:bg-[#3d2212] text-amber-300 text-[11px] font-bold border border-amber-500/80 flex items-center justify-center shrink-0 cursor-pointer"
              title="Dokan Achievements"
            >
              <span className="leading-none">★</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Toggle Recipe Guide"
              onClick={(e) => {
                setConfirmResetStep(false);
                setShowRecipeModal((v) => !v);
                e.currentTarget.blur();
              }}
              className="pixel-btn w-[28px] h-[30px] bg-[#27324a] hover:bg-[#364463] text-amber-200 text-[11px] font-bold border border-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              title="Help & Settings"
            >
              <span className="leading-none">?</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={(e) => {
                toggleMute();
                e.currentTarget.blur();
              }}
              className="pixel-btn w-[28px] h-[30px] bg-[#27324a] hover:bg-[#364463] text-amber-200 text-[11px] font-bold border border-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              title={muted ? 'Unmute' : 'Mute'}
            >
              <span className="leading-none">{muted ? '🔇' : '🔊'}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-pause-btn"
              aria-label="Pause Game"
              onClick={(e) => {
                if (gameState === 'playing') setGameState('paused');
                else if (gameState === 'paused') setGameState('playing');
                e.currentTarget.blur();
              }}
              className="pixel-btn w-[28px] h-[30px] bg-[#27324a] hover:bg-[#364463] text-amber-200 text-[11px] font-bold border border-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
              title="Pause (P)"
            >
              <span className="leading-none">II</span>
            </button>
          </div>
        </div>

        {/* 1B. RETRO SCROLLING GOSSIP & NEWS TICKER AT THE BOTTOM OF THE HUD */}
        <div
          className="shrink-0 h-[22px] bg-[#120a05] border-b-2 border-[#5c3419] flex items-center overflow-hidden z-20"
          data-testid="hud-news-ticker"
        >
          <div className="shrink-0 h-full bg-amber-600 text-slate-950 px-1.5 flex items-center gap-1 border-r-2 border-[#5c3419] z-10">
            <span className="inline-block w-1.5 h-1.5 bg-red-600 animate-pulse" />
            <span className="font-mono-num text-[9px] font-bold tracking-tight uppercase">
              টং আড্ডা
            </span>
          </div>
          <div className="relative flex-1 overflow-hidden h-full flex items-center">
            <div className="animate-retro-ticker items-center text-[10px] text-amber-200/90">
              {[...gossipHeadlines, ...gossipHeadlines].map((item, idx) => (
                <span key={idx} className="inline-flex items-center px-3">
                  <span>{item}</span>
                  <span className="ml-4 text-amber-500 font-bold">★</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 2. MIDDLE CANVAS (~52% Height): Rich Pixel-Art Bangladeshi Tea Stall + Compact Customer Serve Tags */}
        <div className="relative w-full h-[52%] shrink-0 bg-[#070b14] border-b-2 border-[#78350f] overflow-hidden flex flex-col">
          {comboCount >= 2 && !tutorialGuide && (
            <div
              className="absolute top-1.5 left-2 z-10 pointer-events-none bg-amber-500 text-slate-950 px-2 py-0.5 text-[10px] font-bold font-mono-num border-2 border-amber-200 shadow-md"
              data-testid="hud-streak"
            >
              {comboCount >= 3 ? `🔥 ${comboCount}x FIRE!` : '⚡ 2x STREAK!'}
            </div>
          )}

          {/* DAY 1 INTERACTIVE TUTORIAL OVERLAY BANNER */}
          {tutorialGuide && (
            <div
              className="absolute top-1.5 inset-x-2 z-20 pointer-events-none"
              data-testid="day1-tutorial-overlay"
              data-tutorial-step={tutorialGuide.step}
            >
              <div
                className={`pixel-panel px-2.5 py-1.5 border-2 shadow-xl ${
                  tutorialGuide.step === 'completed'
                    ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                    : 'bg-[#160d07]/95 border-amber-400 text-amber-50'
                }`}
              >
                {/* Top Row: 3-Step Visual Progress Pills + Skip/Dismiss Button */}
                <div className="flex items-center justify-between gap-1.5 mb-1">
                  <div className="flex items-center gap-1 text-[9px] font-mono-num font-bold">
                    <span
                      className={`h-[20px] px-1.5 border inline-flex items-center justify-center leading-none ${
                        tutorialGuide.step === 'kettle'
                          ? 'bg-amber-400 text-slate-950 border-amber-100'
                          : 'bg-emerald-900/80 text-emerald-300 border-emerald-500/70'
                      }`}
                    >
                      {tutorialGuide.stepNumber > 1 ||
                      tutorialGuide.step === 'completed'
                        ? '✓ 1.KETTLE'
                        : '1.KETTLE'}
                    </span>
                    <span className="text-amber-500 leading-none">→</span>
                    <span
                      className={`h-[20px] px-1.5 border inline-flex items-center justify-center leading-none ${
                        tutorialGuide.step === 'ingredients'
                          ? 'bg-amber-400 text-slate-950 border-amber-100'
                          : tutorialGuide.stepNumber > 2 ||
                              tutorialGuide.step === 'completed'
                            ? 'bg-emerald-900/80 text-emerald-300 border-emerald-500/70'
                            : 'bg-[#26170c] text-amber-200/50 border-amber-800/60'
                      }`}
                    >
                      {tutorialGuide.stepNumber > 2 ||
                      tutorialGuide.step === 'completed'
                        ? '✓ 2.MIX'
                        : '2.MIX'}
                    </span>
                    <span className="text-amber-500 leading-none">→</span>
                    <span
                      className={`h-[20px] px-1.5 border inline-flex items-center justify-center leading-none ${
                        tutorialGuide.step === 'serving'
                          ? 'bg-amber-400 text-slate-950 border-amber-100'
                          : tutorialGuide.step === 'completed'
                            ? 'bg-emerald-900/80 text-emerald-300 border-emerald-500/70'
                            : 'bg-[#26170c] text-amber-200/50 border-amber-800/60'
                      }`}
                    >
                      {tutorialGuide.step === 'completed'
                        ? '✓ 3.SERVE'
                        : '3.SERVE'}
                    </span>
                  </div>

                  <button
                    type="button"
                    data-testid="tutorial-dismiss-btn"
                    onClick={() => dismissTutorial()}
                    className="pointer-events-auto pixel-btn h-[20px] px-2 bg-[#2a170c] hover:bg-rose-950 border border-amber-500/80 text-[9px] font-bold text-amber-200 inline-flex items-center justify-center leading-none cursor-pointer"
                  >
                    {tutorialGuide.step === 'completed' ? 'GOT IT ✓' : 'SKIP ✕'}
                  </button>
                </div>

                {/* Title & Bangla Subtitle on a single aligned row */}
                <div className="flex items-center justify-between gap-2 whitespace-nowrap overflow-hidden">
                  <span className="text-[10px] font-bold text-amber-300 uppercase tracking-tight truncate">
                    ★ {tutorialGuide.title}
                  </span>
                  <span className="text-[10px] text-teal-300 font-bold shrink-0">
                    {tutorialGuide.bengaliTitle}
                  </span>
                </div>

                {/* Clear Actionable Instruction */}
                <p className="text-[10px] text-amber-100 leading-snug mt-0.5">
                  {tutorialGuide.instruction}
                </p>
              </div>
            </div>
          )}

          <canvas
            ref={canvasRef}
            width={450}
            height={390}
            onPointerDown={handleCanvasPointerDown}
            data-testid="game-canvas"
            className="w-full h-full block pixelated cursor-pointer"
          />

          {/* Compact Customer Serve Tags anchored cleanly along the bottom counter apron of the canvas */}
          <div className="absolute inset-x-2 bottom-2 z-10 grid grid-cols-3 gap-2 items-center pointer-events-none">
            {[0, 1, 2].map((slotIdx) => {
              const cust = customers[slotIdx];
              const canServeThisCustomer =
                cust !== null && evaluateServeAttempt(tray, cust).success;
              const isTutorialTargetSlot =
                tutorialGuide?.highlightedCustomerSlot === slotIdx;

              if (!cust) {
                return (
                  <div
                    key={slotIdx}
                    className="h-[38px] bg-[#160d08]/75 border-2 border-[#452310] flex items-center justify-center text-[10px] text-amber-200/40 uppercase"
                  >
                    Slot {slotIdx + 1}
                  </div>
                );
              }

              return (
                <button
                  key={slotIdx}
                  type="button"
                  aria-label={`Serve Customer ${slotIdx + 1}: ${cust.name}`}
                  onClick={() => handleServeCustomer(slotIdx)}
                  onPointerEnter={() => {
                    simRef.current.selectedSlotHover = slotIdx;
                  }}
                  onPointerLeave={() => {
                    simRef.current.selectedSlotHover = null;
                  }}
                  className={`relative pointer-events-auto pixel-btn h-[38px] px-2 border-2 flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    canServeThisCustomer
                      ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-200 text-slate-950 font-bold'
                      : 'bg-[#2a1509]/95 hover:bg-[#3d1f0e] border-amber-500/80 text-amber-100'
                  } ${
                    isTutorialTargetSlot
                      ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.9)] animate-pulse'
                      : ''
                  }`}
                >
                  {isTutorialTargetSlot && (
                    <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-950 px-1.5 py-0.5 text-[8px] font-bold font-mono-num border border-slate-950 whitespace-nowrap leading-none shadow">
                      TAP TO SERVE ↓
                    </span>
                  )}
                  <div className="flex items-center gap-1 shrink-0">
                    {cust.requestedItems.map((itemId, idx) => (
                      <span
                        key={idx}
                        className={cust.fulfilledItems[idx] ? 'opacity-30' : ''}
                      >
                        <PixelItemIcon itemId={itemId} size={15} />
                      </span>
                    ))}
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-tight leading-none">
                    {canServeThisCustomer ? 'SERVE ★' : cust.name.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. LOWER COUNTER DECK (~38% Height): Clean, Uncrowded, Generously Padded Pixel Buttons */}
        <div className="flex-1 min-h-0 bg-[#131a29] p-3 flex flex-col justify-between gap-2.5">
          {/* ROW 1: Stove Kettle + Active Serving Tray (tapping tray when ready also serves!) */}
          <div className="grid grid-cols-12 gap-2.5 items-stretch">
            {/* Stove Burner / Tea Kettle Button */}
            <button
              type="button"
              aria-label={`Tea Kettle 1 (${kettle1.status})`}
              onClick={() => handleKettleTap(1)}
              className={`relative pixel-btn ${
                hasSecondBurner ? 'col-span-4' : 'col-span-5'
              } min-h-[64px] px-3 py-2 border-2 flex flex-col justify-between cursor-pointer ${
                kettle1.status === 'ready'
                  ? kettle1.overboilProgress >= 0.72
                    ? 'bg-amber-600 hover:bg-amber-500 border-rose-300 text-slate-950'
                    : 'bg-emerald-700 hover:bg-emerald-600 border-emerald-300 text-white'
                  : kettle1.status === 'brewing'
                    ? 'bg-sky-900 border-sky-400 text-sky-100'
                    : kettle1.status === 'burned'
                      ? 'bg-rose-950 border-rose-500 text-rose-200'
                      : 'bg-[#3b2313] hover:bg-[#4f2f1a] border-amber-500 text-amber-100'
              } ${
                tutorialGuide?.highlightKettle
                  ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                  : ''
              }`}
            >
              {tutorialGuide?.highlightKettle && (
                <span className="absolute -top-2.5 right-1.5 bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[8px] font-bold font-mono-num border border-slate-950 shadow animate-bounce">
                  STEP 1: TAP ★
                </span>
              )}
              <div className="flex items-center gap-2 w-full">
                <PixelKettleIcon status={kettle1.status} size={24} />
                <div className="text-left leading-tight">
                  <div className="text-xs font-bold">KETTLE [1]</div>
                  <div className="text-[10px] uppercase opacity-90 mt-0.5">
                    {kettle1.status === 'idle' && 'BREW TEA'}
                    {kettle1.status === 'brewing' && 'BOILING'}
                    {kettle1.status === 'ready' &&
                      (kettle1.overboilProgress >= 0.72
                        ? 'HOT! POUR'
                        : 'POUR TEA')}
                    {kettle1.status === 'burned' && 'CLEAN'}
                  </div>
                </div>
              </div>

              {/* Kettle Progress Bar */}
              <div className="w-full h-2 bg-slate-950 border border-slate-700 overflow-hidden mt-1.5">
                <div
                  className={`h-full transition-all duration-75 ${
                    kettle1.status === 'ready'
                      ? kettle1.overboilProgress >= 0.72
                        ? 'bg-rose-500'
                        : 'bg-emerald-400'
                      : kettle1.status === 'brewing'
                        ? 'bg-sky-400'
                        : kettle1.status === 'burned'
                          ? 'bg-rose-600'
                          : 'bg-transparent'
                  }`}
                  style={{
                    width: `${
                      kettle1.status === 'brewing'
                        ? Math.round(kettle1.progress * 100)
                        : kettle1.status === 'ready'
                          ? Math.round(
                              (1 - kettle1.overboilProgress * 0.7) * 100
                            )
                          : kettle1.status === 'burned'
                            ? 100
                            : 0
                    }%`,
                  }}
                />
              </div>
            </button>

            {/* Optional 2nd Stove Burner if unlocked */}
            {hasSecondBurner && (
              <button
                type="button"
                aria-label={`Tea Kettle 2 (${kettle2.status})`}
                onClick={() => handleKettleTap(2)}
                className={`pixel-btn col-span-2 min-h-[64px] p-1.5 border-2 flex flex-col items-center justify-between cursor-pointer ${
                  kettle2.status === 'ready'
                    ? 'bg-emerald-700 border-emerald-300 text-white'
                    : kettle2.status === 'brewing'
                      ? 'bg-sky-900 border-sky-400 text-sky-100'
                      : kettle2.status === 'burned'
                        ? 'bg-rose-950 border-rose-500 text-rose-200'
                        : 'bg-[#3b2313] border-amber-500 text-amber-100'
                }`}
              >
                <span className="text-[10px] font-bold">K2</span>
                <PixelKettleIcon status={kettle2.status} size={20} />
                <span className="text-[9px] uppercase">{kettle2.status}</span>
              </button>
            )}

            {/* Active Serving Tray + Contextual Clear Tray Action */}
            <div
              data-testid="serving-tray"
              onClick={(e) => {
                // If user taps the tray body when an order is ready, automatically serve the matching customer!
                if (
                  hasMatchingCustomerForTray &&
                  !(e.target as HTMLElement).closest('button')
                ) {
                  handleServeBestMatchingCustomer();
                }
              }}
              className={`${
                hasSecondBurner ? 'col-span-6' : 'col-span-7'
              } pixel-panel bg-[#22150c] border-2 ${
                cupInfo.isRuined
                  ? 'border-rose-500'
                  : readyItemsOnTray.length > 0
                    ? 'border-emerald-400 cursor-pointer'
                    : 'border-amber-600/80'
              } px-3 py-2 flex items-center justify-between gap-2 ${
                trayShake ? 'animate-tray-shake' : ''
              }`}
            >
              <div className="flex flex-col justify-between min-w-0 flex-1">
                <div className="flex items-center gap-1 whitespace-nowrap overflow-hidden">
                  <span className="text-[10px] font-bold uppercase text-amber-400 tracking-wider">
                    TRAY
                  </span>
                  {readyItemsOnTray.length > 0 && (
                    <span className="text-[10px] font-bold text-emerald-400">
                      · READY ★
                    </span>
                  )}
                </div>

                {/* Assembled Cup & Snacks on Tray */}
                <div className="flex items-center gap-1.5 mt-1.5 min-h-[24px] flex-wrap">
                  {cupInfo.matchedRecipe ? (
                    <div className="flex items-center gap-1.5 bg-emerald-950/90 border border-emerald-500/80 px-2 py-0.5">
                      <PixelItemIcon itemId={cupInfo.matchedRecipe} size={16} />
                      <span className="text-xs font-bold text-emerald-200">
                        {MENU_ITEMS[cupInfo.matchedRecipe].name}
                      </span>
                    </div>
                  ) : tray.cupIngredients.length > 0 ? (
                    <span
                      className={`text-xs font-bold ${
                        cupInfo.isRuined ? 'text-rose-400' : 'text-amber-200'
                      }`}
                    >
                      {cupInfo.label}
                    </span>
                  ) : null}

                  {tray.snacks.map((snackId, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 bg-amber-950/90 border border-amber-500/80 px-2 py-0.5"
                    >
                      <PixelItemIcon itemId={snackId} size={16} />
                      <span className="text-xs font-bold text-amber-200">
                        {MENU_ITEMS[snackId].name}
                      </span>
                    </div>
                  ))}

                  {!hasAnyItemOnTray && (
                    <span className="text-xs text-slate-400">
                      Add Tea or Snack
                    </span>
                  )}
                </div>
              </div>

              {/* Contextual Clear Tray Action */}
              <button
                type="button"
                aria-label="Clear Serving Tray"
                disabled={!hasAnyItemOnTray}
                onClick={(e) => {
                  e.stopPropagation();
                  handleClearTray();
                }}
                className={`pixel-btn shrink-0 min-h-[46px] px-2.5 border-2 flex flex-col items-center justify-center transition-colors ${
                  hasAnyItemOnTray
                    ? 'bg-rose-800 hover:bg-rose-700 border-rose-300 text-rose-100 cursor-pointer'
                    : 'bg-[#17120e] border-slate-800 text-slate-600 cursor-default'
                } ${
                  tutorialGuide?.highlightClearTray
                    ? 'ring-2 ring-amber-300 shadow-[0_0_14px_rgba(250,204,21,0.9)] animate-pulse'
                    : ''
                }`}
                title="Clear Tray (Backspace)"
              >
                <span className="text-xs font-bold uppercase">CLEAR</span>
                <span className="text-[9px] opacity-80">TRAY</span>
              </button>
            </div>
          </div>

          {/* ROW 2: Tea Ingredient Buttons — Sugar (Chini), Milk (Dudh), Lemon (Lebu), plus Malai on Day 3+ */}
          <div
            className={`grid ${
              day >= 3 ? 'grid-cols-4' : 'grid-cols-3'
            } gap-2.5`}
          >
            {/* Sugar (Chini) */}
            <button
              type="button"
              aria-label="Add Sugar (Chini)"
              onClick={() => handleAddIngredient('sugar')}
              className={`relative pixel-btn min-h-[58px] bg-[#2d3a4f] hover:bg-[#3b4c66] border-2 border-amber-300/80 text-white px-2.5 py-2 flex flex-col items-center justify-center cursor-pointer ${
                tutorialGuide?.highlightedIngredients.includes('sugar')
                  ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                  : ''
              }`}
            >
              {tutorialGuide?.highlightedIngredients.includes('sugar') && (
                <span className="absolute -top-2.5 right-1 bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[8px] font-bold font-mono-num border border-slate-950 shadow animate-bounce">
                  STEP 2: TAP ★
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 bg-white border border-slate-400 shrink-0"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-amber-200">SUGAR</span>
              </div>
              <span className="text-[11px] text-slate-200 mt-0.5">
                চিনি [2]
              </span>
            </button>

            {/* Milk (Dudh) */}
            <button
              type="button"
              aria-label="Add Milk (Dudh)"
              onClick={() => handleAddIngredient('milk')}
              className={`relative pixel-btn min-h-[58px] bg-[#1b3656] hover:bg-[#23456e] border-2 border-sky-300 text-white px-2.5 py-2 flex flex-col items-center justify-center cursor-pointer ${
                tutorialGuide?.highlightedIngredients.includes('milk')
                  ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                  : ''
              }`}
            >
              {tutorialGuide?.highlightedIngredients.includes('milk') && (
                <span className="absolute -top-2.5 right-1 bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[8px] font-bold font-mono-num border border-slate-950 shadow animate-bounce">
                  STEP 2: TAP ★
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 bg-amber-100 border border-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-sky-200">MILK</span>
              </div>
              <span className="text-[11px] text-sky-200/90 mt-0.5">
                দুধ [3]
              </span>
            </button>

            {/* Lemon (Lebu) */}
            <button
              type="button"
              aria-label="Add Lemon (Lebu)"
              onClick={() => handleAddIngredient('lemon')}
              className={`relative pixel-btn min-h-[58px] bg-[#1d3b22] hover:bg-[#274f2e] border-2 border-lime-400 text-white px-2.5 py-2 flex flex-col items-center justify-center cursor-pointer ${
                tutorialGuide?.highlightedIngredients.includes('lemon')
                  ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                  : ''
              }`}
            >
              {tutorialGuide?.highlightedIngredients.includes('lemon') && (
                <span className="absolute -top-2.5 right-1 bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[8px] font-bold font-mono-num border border-slate-950 shadow animate-bounce">
                  STEP 2: TAP ★
                </span>
              )}
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 bg-lime-400 border border-lime-200 shrink-0"
                  aria-hidden="true"
                />
                <span className="text-xs font-bold text-lime-200">LEMON</span>
              </div>
              <span className="text-[11px] text-lime-200/90 mt-0.5">
                লেবু [4]
              </span>
            </button>

            {/* Malai (Unlocked Day 3+) */}
            {day >= 3 && (
              <button
                type="button"
                aria-label="Add Malai Cream"
                onClick={() => handleAddIngredient('malai')}
                className="pixel-btn min-h-[58px] bg-[#4a3512] hover:bg-[#5e4418] border-2 border-yellow-300 text-white px-2 py-2 flex flex-col items-center justify-center cursor-pointer"
              >
                <span className="text-xs font-bold text-yellow-200">MALAI</span>
                <span className="text-[11px] text-yellow-100/90 mt-0.5">
                  মালাই [8]
                </span>
              </button>
            )}
          </div>

          {/* ROW 3: Direct-Tap Snack Buttons (Biscuit, Shingara, plus Somucha on Day 2+) */}
          <div
            className={`grid ${
              day >= 2 ? 'grid-cols-3' : 'grid-cols-2'
            } gap-2.5`}
          >
            {/* Biscuit Button */}
            <button
              type="button"
              aria-label="Add Biscuit (৳10)"
              onClick={() => handleAddSnack('biscuit')}
              className={`relative pixel-btn min-h-[58px] bg-[#52280b] hover:bg-[#69330e] border-2 border-amber-400 text-amber-100 px-3 py-2 flex items-center justify-center gap-2.5 cursor-pointer ${
                tutorialGuide?.highlightedSnacks.includes('biscuit')
                  ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                  : ''
              }`}
            >
              {tutorialGuide?.highlightedSnacks.includes('biscuit') && (
                <span className="absolute -top-2.5 right-1 bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[8px] font-bold font-mono-num border border-slate-950 shadow animate-bounce">
                  STEP 2: TAP ★
                </span>
              )}
              <PixelItemIcon itemId="biscuit" size={22} />
              <div className="text-left leading-tight">
                <div className="text-xs font-bold">BISCUIT</div>
                <div className="text-[11px] text-amber-300 font-mono-num mt-0.5">
                  বিস্কুট · ৳10
                </div>
              </div>
            </button>

            {/* Shingara Button */}
            <button
              type="button"
              aria-label="Add Shingara (৳15)"
              onClick={() => handleAddSnack('shingara')}
              className={`relative pixel-btn min-h-[58px] bg-[#63300e] hover:bg-[#7a3c12] border-2 border-amber-400 text-amber-100 px-3 py-2 flex items-center justify-center gap-2.5 cursor-pointer ${
                tutorialGuide?.highlightedSnacks.includes('shingara')
                  ? 'ring-2 ring-amber-300 shadow-[0_0_16px_rgba(250,204,21,0.85)]'
                  : ''
              }`}
            >
              {tutorialGuide?.highlightedSnacks.includes('shingara') && (
                <span className="absolute -top-2.5 right-1 bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[8px] font-bold font-mono-num border border-slate-950 shadow animate-bounce">
                  STEP 2: TAP ★
                </span>
              )}
              <PixelItemIcon itemId="shingara" size={22} />
              <div className="text-left leading-tight">
                <div className="text-xs font-bold">SHINGARA</div>
                <div className="text-[11px] text-amber-300 font-mono-num mt-0.5">
                  সিঙ্গারা · ৳15
                </div>
              </div>
            </button>

            {/* Somucha Button (Unlocked Day 2+) */}
            {day >= 2 && (
              <button
                type="button"
                aria-label="Add Somucha (৳20)"
                onClick={() => handleAddSnack('somucha')}
                className="pixel-btn min-h-[58px] bg-[#71360f] hover:bg-[#8a4314] border-2 border-amber-300 text-amber-100 px-2.5 py-2 flex items-center justify-center gap-2 cursor-pointer"
              >
                <PixelItemIcon itemId="somucha" size={20} />
                <div className="text-left leading-tight">
                  <div className="text-xs font-bold">SOMUCHA</div>
                  <div className="text-[11px] text-amber-300 font-mono-num mt-0.5">
                    সমুচা · ৳20
                  </div>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* TITLE SCREEN OVERLAY */}
        {gameState === 'title' && (
          <TitleScreenOverlay
            highScore={highScore}
            currentDay={day}
            bestDay={bestDay}
            walletTaka={walletTaka}
            unlockedAchievements={unlockedAchievements}
            onOpenAchievements={() => setShowAchievementsModal(true)}
            onStartGame={() => startDayShift(day)}
          />
        )}

        {/* PAUSE MODAL OVERLAY */}
        {gameState === 'paused' && (
          <div
            className="absolute inset-0 z-30 bg-[#090d16]/90 flex items-center justify-center p-5"
            data-testid="pause-modal"
          >
            <div className="pixel-panel w-full max-w-[340px] bg-[#1e120a] border-2 border-amber-500 p-4 text-center space-y-3">
              <h2 className="font-pixel-title text-base text-amber-300">
                DOKAN PAUSED
              </h2>
              <p className="text-xs text-amber-100/80">
                Day {day} · Earned ৳{dayTaka} · Served {customersServed}
              </p>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGameState('playing')}
                  className="pixel-btn w-full min-h-[52px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-pixel-title text-xs border-2 border-emerald-200 cursor-pointer"
                >
                  RESUME SHIFT
                </button>

                <button
                  type="button"
                  onClick={() => startDayShift(day)}
                  className="pixel-btn w-full min-h-[52px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel-title text-xs border-2 border-amber-200 cursor-pointer"
                >
                  RESTART DAY {day}
                </button>

                <button
                  type="button"
                  onClick={() => setGameState('title')}
                  className="pixel-btn w-full min-h-[52px] bg-slate-700 hover:bg-slate-600 text-amber-100 font-pixel-title text-xs border-2 border-slate-400 cursor-pointer"
                >
                  TITLE SCREEN
                </button>
              </div>
            </div>
          </div>
        )}

        {/* END OF DAY (DAILY HISAB SUMMARY & UPGRADE SHOP) OVERLAY */}
        {gameState === 'gameover' && (
          <DailyHisabModal
            day={day}
            dayTakaEarned={dayTaka}
            dayTipsEarned={dayTips}
            customersServed={customersServed}
            missedOrders={missedOrders}
            bestStreak={bestStreak}
            highScore={highScore}
            isNewHighScore={isNewHighScore}
            walletTaka={walletTaka}
            unlockedUpgrades={unlockedUpgrades}
            unlockedAchievements={unlockedAchievements}
            newlyUnlockedAchievements={newlyUnlockedAchievements}
            onBuyUpgrade={handleBuyUpgrade}
            onOpenAchievements={() => setShowAchievementsModal(true)}
            onNextDay={() => startDayShift(day + 1)}
          />
        )}

        {/* DOKAN ACHIEVEMENTS MODAL OVERLAY */}
        {showAchievementsModal && (
          <AchievementsModal
            unlockedAchievements={unlockedAchievements}
            onClose={() => setShowAchievementsModal(false)}
          />
        )}

        {/* HELP, RECIPES & SETTINGS MODAL OVERLAY (with PWA Install & 2-Step Reset Progress) */}
        {showRecipeModal && (
          <div
            className="absolute inset-0 z-40 bg-[#090d16]/94 flex flex-col justify-between p-4 text-amber-50 select-none overflow-y-auto"
            data-testid="help-settings-modal"
          >
            {/* Header */}
            <div className="pixel-panel bg-[#2a170c] border-2 border-amber-500 p-3 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-teal-300 tracking-widest uppercase">
                  DOKAN GUIDE &amp; SETTINGS · সহায়িকা
                </div>
                <h2 className="font-pixel-title text-xs text-amber-300 mt-1">
                  RECIPES &amp; OPTIONS
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close Help Modal"
                onClick={() => {
                  setConfirmResetStep(false);
                  setShowRecipeModal(false);
                }}
                className="pixel-btn w-8 h-8 bg-rose-900 hover:bg-rose-800 border border-rose-400 text-rose-100 text-xs font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Recipes Section */}
            <div className="pixel-panel bg-[#131b2e] border-2 border-teal-500/70 p-3 my-2 space-y-2 text-xs">
              <div className="text-xs font-bold text-teal-300 uppercase border-b border-slate-700 pb-1">
                CHA &amp; SNACK RECIPES (রেসিপি)
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between bg-[#1e293b] px-2.5 py-1.5 border border-slate-700">
                  <strong className="text-amber-300">Lal Cha (৳10)</strong>
                  <span className="text-slate-200">Brewed Tea + Sugar</span>
                </div>
                <div className="flex items-center justify-between bg-[#1e293b] px-2.5 py-1.5 border border-slate-700">
                  <strong className="text-amber-200">Dudh Cha (৳15)</strong>
                  <span className="text-slate-200">
                    Brewed Tea + Milk + Sugar
                  </span>
                </div>
                <div className="flex items-center justify-between bg-[#1e293b] px-2.5 py-1.5 border border-slate-700">
                  <strong className="text-lime-300">Lebu Cha (৳15)</strong>
                  <span className="text-slate-200">
                    Brewed Tea + Lemon + Sugar
                  </span>
                </div>
                <div className="flex items-center justify-between bg-[#1e293b] px-2.5 py-1.5 border border-slate-700">
                  <strong className="text-yellow-300">Malai Cha (৳30)</strong>
                  <span className="text-slate-200">
                    Tea + Milk + Sugar + Malai (Day 3+)
                  </span>
                </div>
                <div className="flex items-center justify-between bg-[#0f172a] px-2.5 py-1.5 border border-slate-800">
                  <strong className="text-teal-300">Snacks</strong>
                  <span className="text-slate-200">
                    Biscuit (৳10), Shingara (৳15), Somucha (৳20)
                  </span>
                </div>
              </div>
            </div>

            {/* Settings, Audio, PWA Install & Safe 2-Step Reset */}
            <div className="pixel-panel bg-[#131b2e] border-2 border-slate-700 p-3 space-y-2.5">
              <div className="text-xs font-bold text-amber-300 uppercase border-b border-slate-700 pb-1">
                SETTINGS &amp; DATA
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-200">
                  Night Music &amp; Sound Effects
                </span>
                <button
                  type="button"
                  onClick={() => toggleMute()}
                  className="pixel-btn px-3 py-1.5 bg-[#27324a] hover:bg-[#364463] border border-amber-400/80 text-amber-200 text-xs font-bold cursor-pointer"
                >
                  {muted ? '🔇 MUTED' : '🔊 ACTIVE'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
                <span className="text-xs text-slate-200">
                  Phone Speaker Loudness Boost
                </span>
                <button
                  type="button"
                  data-testid="phone-boost-toggle"
                  onClick={() => togglePhoneSpeakerBoost()}
                  className={`pixel-btn px-3 py-1.5 border text-xs font-bold cursor-pointer ${
                    phoneSpeakerBoost
                      ? 'bg-emerald-900/80 hover:bg-emerald-800 border-emerald-400 text-emerald-200'
                      : 'bg-[#27324a] hover:bg-[#364463] border-slate-500 text-slate-300'
                  }`}
                >
                  {phoneSpeakerBoost ? '🔊 LOUD BOOST ON' : '🔈 STANDARD'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
                <span className="text-xs text-slate-200">
                  Day 1 Step-by-Step Tutorial
                </span>
                <button
                  type="button"
                  data-testid="replay-tutorial-btn"
                  onClick={() => {
                    setShowRecipeModal(false);
                    startDayShift(1);
                  }}
                  className="pixel-btn px-3 py-1.5 bg-[#2a170c] hover:bg-[#3d2212] border border-amber-400/80 text-amber-200 text-xs font-bold cursor-pointer"
                >
                  REPLAY TUTORIAL
                </button>
              </div>

              {!isInstalled && (isInstallable || isIOS) && (
                <div className="pt-1 border-t border-slate-800">
                  {isInstallable ? (
                    <button
                      type="button"
                      onClick={() => install()}
                      className="pixel-btn w-full min-h-[38px] bg-teal-600 hover:bg-teal-500 text-slate-950 text-xs font-bold border border-teal-200 cursor-pointer"
                    >
                      INSTALL TONG-ER DOKAN APP
                    </button>
                  ) : (
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => setShowIOSInstallHint((v) => !v)}
                        className="pixel-btn w-full min-h-[36px] bg-[#1e293b] text-teal-300 text-xs font-bold border border-teal-500/60 cursor-pointer"
                      >
                        INSTALL ON iOS HOME SCREEN
                      </button>
                      {showIOSInstallHint && (
                        <p className="text-[10px] text-slate-300 bg-[#0f172a] p-2 border border-slate-700">
                          Tap <strong>Share</strong> in Safari, then tap{' '}
                          <strong>Add to Home Screen</strong>.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Subtle 2-Step Reset Progress Section */}
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                {!confirmResetStep ? (
                  <>
                    <span className="text-[11px] text-slate-400">
                      Saved: Day {day} · Best ৳{highScore}
                    </span>
                    <button
                      type="button"
                      data-testid="reset-progress-btn"
                      onClick={() => setConfirmResetStep(true)}
                      className="pixel-btn px-2.5 py-1 bg-[#1e293b] hover:bg-rose-950/80 border border-slate-600 hover:border-rose-500 text-[11px] text-slate-300 hover:text-rose-200 cursor-pointer"
                    >
                      Reset Progress
                    </button>
                  </>
                ) : (
                  <div className="w-full bg-rose-950/70 border border-rose-500 p-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-rose-200 font-bold">
                      Reset to Day 1?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="confirm-reset-btn"
                        onClick={() => handleResetProgress()}
                        className="pixel-btn px-2.5 py-1 bg-rose-600 hover:bg-rose-500 border border-rose-200 text-white text-[11px] font-bold cursor-pointer"
                      >
                        CONFIRM RESET
                      </button>
                      <button
                        type="button"
                        data-testid="cancel-reset-btn"
                        onClick={() => setConfirmResetStep(false)}
                        className="pixel-btn px-2 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-500 text-slate-200 text-[11px] cursor-pointer"
                      >
                        CANCEL
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* GitHub Follow Row */}
              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                <div className="text-[11px] text-slate-300">
                  Follow on GitHub
                </div>
                <a
                  href="https://github.com/NareshBaruaIsHere"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="modal-creator-credit-link"
                  className="pixel-btn px-2.5 py-1 bg-[#2a170c] hover:bg-[#3d2212] border border-amber-400/80 text-teal-300 hover:text-teal-200 text-[11px] font-mono-num font-bold cursor-pointer"
                >
                  github.com/NareshBaruaIsHere ↗
                </a>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => {
                setConfirmResetStep(false);
                setShowRecipeModal(false);
              }}
              className="pixel-btn w-full min-h-[48px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel-title text-xs border-2 border-amber-200 cursor-pointer mt-2"
            >
              CLOSE GUIDE
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

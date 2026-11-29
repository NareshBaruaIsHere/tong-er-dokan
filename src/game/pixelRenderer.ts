import {
  CustomerSlot,
  KettleState,
  MenuItemId,
  ServingTrayState,
  evaluateServeAttempt,
  resolveCupRecipe,
} from './rules';

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  subText?: string;
  praiseText?: string;
  color: string;
  age: number;
  duration: number;
}

export interface CustomerDepartReaction {
  id: number;
  slotIndex: number;
  type: 'happy' | 'angry';
  age: number;
  duration: number;
}

export interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  duration: number;
}

export type SeasonThemeName = 'Winter' | 'Summer';

export interface SeasonalThemeConfig {
  season: SeasonThemeName;
  bengaliName: string;
  dayInCycle: number; // 1..7
  daysUntilSwitch: number; // 1..7
  skyOuterBg: string;
  skyBackdrop: string;
  skyTopBand: string;
  skyMidBand: string;
  skyBottomBand: string;
  skylinePrimary: string;
  skylineSecondary: string;
  windowFrame: string;
  windowGlow: string;
  roofMain: string;
  roofRib: string;
  roofHighlight: string;
  counterTop: string;
  counterLip: string;
  apronTileA: string;
  apronTileB: string;
  fairyBulbEven: string;
  fairyBulbOdd: string;
  hasLightSteam: boolean;
  hasWarmScarves: boolean;
  hasIcedDrinks: boolean;
  hasBrightColors: boolean;
}

export const SEASON_CYCLE_DAYS = 7;

/**
 * Pure helper that determines the active season ('Winter' or 'Summer') from the current day number,
 * cycling every 7 days (Days 1-7: Winter, Days 8-14: Summer, Days 15-21: Winter, etc.).
 */
export function getSeasonForDay(day: number): SeasonThemeName {
  const safeDay = Math.max(1, Math.floor(day || 1));
  const cycleBlock = Math.floor((safeDay - 1) / SEASON_CYCLE_DAYS);
  return cycleBlock % 2 === 0 ? 'Winter' : 'Summer';
}

/**
 * Manages the 7-day seasonal theme cycle between 'Winter' (light steam effects + warm scarf-wearing customers)
 * and 'Summer' (brighter tropical palette + chilled iced drinks).
 */
export class SeasonalThemeManager {
  getSeason(day: number, override?: SeasonThemeName | null): SeasonThemeName {
    if (override === 'Winter' || override === 'Summer') {
      return override;
    }
    return getSeasonForDay(day);
  }

  getTheme(day: number, override?: SeasonThemeName | null): SeasonalThemeConfig {
    const safeDay = Math.max(1, Math.floor(day || 1));
    const dayInCycle = ((safeDay - 1) % SEASON_CYCLE_DAYS) + 1;
    const daysUntilSwitch = SEASON_CYCLE_DAYS - dayInCycle + 1;
    const season = this.getSeason(safeDay, override);

    if (season === 'Summer') {
      return {
        season: 'Summer',
        bengaliName: 'গ্রীষ্মকাল',
        dayInCycle,
        daysUntilSwitch,
        skyOuterBg: '#0b1528',
        skyBackdrop: '#2b190d',
        skyTopBand: '#102544',
        skyMidBand: '#183760',
        skyBottomBand: '#214a7a',
        skylinePrimary: '#152642',
        skylineSecondary: '#1c3154',
        windowFrame: '#92400e',
        windowGlow: '#fde047',
        roofMain: '#3b4f6b',
        roofRib: '#526a8a',
        roofHighlight: '#7c96b8',
        counterTop: '#b45309',
        counterLip: '#f59e0b',
        apronTileA: '#14b8a6',
        apronTileB: '#fbbf24',
        fairyBulbEven: '#fde047',
        fairyBulbOdd: '#38bdf8',
        hasLightSteam: false,
        hasWarmScarves: false,
        hasIcedDrinks: true,
        hasBrightColors: true,
      };
    }

    return {
      season: 'Winter',
      bengaliName: 'শীতকাল',
      dayInCycle,
      daysUntilSwitch,
      skyOuterBg: '#070b14',
      skyBackdrop: '#1f1209',
      skyTopBand: '#0b1324',
      skyMidBand: '#111c33',
      skyBottomBand: '#192742',
      skylinePrimary: '#0f172a',
      skylineSecondary: '#131d33',
      windowFrame: '#78350f',
      windowGlow: '#fbbf24',
      roofMain: '#334155',
      roofRib: '#475569',
      roofHighlight: '#64748b',
      counterTop: '#92400e',
      counterLip: '#d97706',
      apronTileA: '#0d9488',
      apronTileB: '#f59e0b',
      fairyBulbEven: '#fde047',
      fairyBulbOdd: '#2dd4bf',
      hasLightSteam: true,
      hasWarmScarves: true,
      hasIcedDrinks: false,
      hasBrightColors: false,
    };
  }
}

export const seasonalThemeManager = new SeasonalThemeManager();

export interface SceneRenderState {
  time: number;
  day: number;
  customers: (CustomerSlot | null)[];
  kettle1: KettleState;
  kettle2: KettleState | null;
  tray: ServingTrayState;
  floatingTexts: FloatingText[];
  departReactions: CustomerDepartReaction[];
  sparkles: SparkleParticle[];
  isRainy: boolean;
  isLoadShedding: boolean;
  hasIpsLight: boolean;
  selectedSlotHover: number | null;
  seasonOverride?: SeasonThemeName | null;
}

// Helper for crisp integer pixel rectangles
function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// Helper to draw a detailed 20x20 pixel-art icon for an order item (supports Winter steaming cups & Summer iced drinks)
export function drawMenuItemIcon(
  ctx: CanvasRenderingContext2D,
  itemId: MenuItemId,
  x: number,
  y: number,
  time: number = 0,
  season: SeasonThemeName = 'Winter'
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const isSummerIced = season === 'Summer';

  if (
    itemId === 'lal_cha' ||
    itemId === 'dudh_cha' ||
    itemId === 'lebu_cha' ||
    itemId === 'malai_cha'
  ) {
    // Saucer base & dark pixel outline
    pxRect(ctx, rx + 2, ry + 15, 16, 3, '#090d16');
    pxRect(
      ctx,
      rx + 3,
      ry + 15,
      14,
      2,
      isSummerIced ? '#bae6fd' : '#94a3b8'
    );

    // Glass cup dark outline
    pxRect(ctx, rx + 3, ry + 3, 14, 13, '#090d16');
    // Glass walls (frosty cyan tint in Summer, warm slate glass in Winter)
    pxRect(
      ctx,
      rx + 4,
      ry + 4,
      12,
      11,
      isSummerIced ? '#e0f2fe' : '#cbd5e1'
    );
    pxRect(ctx, rx + 5, ry + 4, 10, 10, '#1e293b');

    let teaMain = isSummerIced ? '#ea580c' : '#c2410c'; // Brighter iced amber-crimson in Summer
    let teaShade = isSummerIced ? '#c2410c' : '#9a3412';
    let frothColor = isSummerIced ? '#fed7aa' : '#fb923c';

    if (itemId === 'dudh_cha') {
      teaMain = isSummerIced ? '#facc15' : '#eab308';
      teaShade = isSummerIced ? '#eab308' : '#ca8a04';
      frothColor = '#fef9c3';
    } else if (itemId === 'lebu_cha') {
      teaMain = isSummerIced ? '#f59e0b' : '#d97706';
      teaShade = isSummerIced ? '#d97706' : '#b45309';
      frothColor = '#fde047';
    } else if (itemId === 'malai_cha') {
      teaMain = '#fde047';
      teaShade = '#facc15';
      frothColor = '#ffffff';
    }

    // Tea liquid fill & right-side shading
    pxRect(ctx, rx + 5, ry + 6, 10, 8, teaMain);
    pxRect(ctx, rx + 12, ry + 6, 3, 8, teaShade);
    // Froth/rim top
    pxRect(ctx, rx + 5, ry + 5, 10, 2, frothColor);
    // Glass vertical specular highlight
    pxRect(ctx, rx + 6, ry + 6, 2, 7, 'rgba(255,255,255,0.52)');

    if (isSummerIced) {
      // Summer Iced Drink: diagonal striped straw + floating translucent ice cubes + frosty condensation beads
      const iceBob = time > 0 ? Math.round(Math.sin(time * 5 + rx) * 0.6) : 0;
      // Striped drinking straw poking out top-left
      pxRect(ctx, rx + 4, ry, 2, 5, '#f43f5e');
      pxRect(ctx, rx + 3, ry, 2, 2, '#ffffff');
      // Two floating pixel ice cubes (বরফ)
      pxRect(ctx, rx + 6, ry + 5 + iceBob, 3, 3, '#e0f2fe');
      pxRect(ctx, rx + 6, ry + 5 + iceBob, 2, 2, '#ffffff');
      pxRect(ctx, rx + 10, ry + 6 - iceBob, 3, 3, '#bae6fd');
      pxRect(ctx, rx + 10, ry + 6 - iceBob, 2, 2, '#ffffff');
      // Chilled outer glass condensation droplets
      pxRect(ctx, rx + 3, ry + 8, 1, 2, '#7dd3fc');
      pxRect(ctx, rx + 16, ry + 10, 1, 2, '#7dd3fc');
    } else if (time > 0) {
      // Winter Enhanced Light Steam wisps rising above hot tea
      const wispShift = Math.round(Math.sin(time * 6 + rx) * 1.5);
      pxRect(ctx, rx + 7 + wispShift, ry + 1, 2, 2, 'rgba(255,255,255,0.72)');
      pxRect(ctx, rx + 11 - wispShift, ry, 2, 2, 'rgba(255,255,255,0.58)');
      pxRect(
        ctx,
        rx + 9 + Math.round(Math.cos(time * 5 + ry) * 1),
        ry - 2,
        2,
        2,
        'rgba(224,242,254,0.46)'
      );
    }

    // Specific garnish badge
    if (itemId === 'lebu_cha') {
      pxRect(ctx, rx + 13, ry + 1, 5, 5, '#15803d');
      pxRect(ctx, rx + 14, ry + 2, 3, 3, '#84cc16');
      pxRect(ctx, rx + 15, ry + 3, 1, 1, '#fef08a');
    } else if (itemId === 'dudh_cha') {
      pxRect(
        ctx,
        rx + 8,
        ry + 9,
        4,
        2,
        isSummerIced ? '#e0f2fe' : '#fffbeb'
      );
    } else if (itemId === 'malai_cha') {
      pxRect(ctx, rx + 4, ry + 3, 12, 3, '#fffbeb');
      pxRect(ctx, rx + 9, ry + 3, 2, 2, '#ea580c');
    }
  } else if (itemId === 'biscuit') {
    pxRect(ctx, rx + 1, ry + 4, 18, 12, '#090d16');
    pxRect(ctx, rx + 2, ry + 5, 16, 10, '#92400e');
    pxRect(ctx, rx + 3, ry + 6, 14, 8, '#f59e0b');
    pxRect(ctx, rx + 4, ry + 7, 12, 6, '#fbbf24');
    pxRect(ctx, rx + 6, ry + 9, 2, 2, '#92400e');
    pxRect(ctx, rx + 11, ry + 9, 2, 2, '#92400e');
  } else if (itemId === 'shingara') {
    pxRect(ctx, rx + 7, ry + 2, 6, 3, '#090d16');
    pxRect(ctx, rx + 5, ry + 5, 10, 4, '#090d16');
    pxRect(ctx, rx + 3, ry + 9, 14, 7, '#090d16');
    pxRect(ctx, rx + 8, ry + 3, 4, 3, '#d97706');
    pxRect(ctx, rx + 6, ry + 6, 8, 4, '#f59e0b');
    pxRect(ctx, rx + 4, ry + 10, 12, 5, '#d97706');
    pxRect(ctx, rx + 5, ry + 13, 10, 2, '#92400e');
    pxRect(ctx, rx + 8, ry + 6, 2, 6, '#fde68a');
  } else if (itemId === 'somucha') {
    pxRect(ctx, rx + 2, ry + 4, 16, 12, '#090d16');
    pxRect(ctx, rx + 3, ry + 5, 14, 10, '#b45309');
    pxRect(ctx, rx + 4, ry + 6, 12, 8, '#fbbf24');
    pxRect(ctx, rx + 5, ry + 7, 9, 5, '#fef08a');
    pxRect(ctx, rx + 5, ry + 11, 8, 2, '#d97706');
  }
}

/**
 * Draws a rich, shaded pixel-art Bangladeshi customer character sprite with unique outfits
 * and seasonal variations (Winter warm woolen scarves + breath steam puffs; Summer brighter breezy outfits):
 * - Office Boro Bhai (tie & briefcase badge)
 * - Varsity Student (backpack & kurta)
 * - Rickshaw Mama (gamcha around neck & headband)
 */
function drawCustomerSprite(
  ctx: CanvasRenderingContext2D,
  customer: CustomerSlot,
  centerX: number,
  baseY: number,
  time: number,
  canServeNow: boolean,
  theme: SeasonalThemeConfig
) {
  const patienceRatio = customer.patience / Math.max(1, customer.maxPatience);
  const isImpatient = patienceRatio <= 0.25;
  const isPartiallyServed = customer.fulfilledItems.some(Boolean);

  // Vertical breathing & excitement bob
  const bobSpeed = isImpatient ? 9.5 : canServeNow ? 7.2 : 3.2;
  const bobAmp = isImpatient ? 1.6 : 1.8;
  const bobOffset = Math.round(
    Math.sin(time * bobSpeed + customer.bobPhase) * bobAmp
  );

  // Subtle lateral weight-shifting from foot to foot & independent head/eye gaze
  const weightWave = Math.sin(
    time * (isImpatient ? 3.8 : 1.45) + customer.bobPhase * 1.3
  );
  const shiftX = Math.abs(weightWave) > 0.58 ? Math.sign(weightWave) : 0;
  const headWave = Math.cos(time * 1.85 + customer.bobPhase * 2.1);
  const headShiftX = Math.abs(headWave) > 0.65 ? Math.sign(headWave) : 0;

  // Eye pupil glance direction (-1 = looking at snacks, 0 = center tray, +1 = looking at steaming kettle)
  const gazeWave = Math.sin(time * 1.2 + customer.bobPhase * 1.7);
  const gazeX = canServeNow
    ? 0
    : gazeWave > 0.45
      ? 1
      : gazeWave < -0.45
        ? -1
        : 0;

  // Natural blinking with occasional quick double-blink
  const blinkCycle = (time * 0.85 + customer.bobPhase) % 4.2;
  const isBlinking =
    (blinkCycle > 3.82 && blinkCycle < 3.96) ||
    (blinkCycle > 4.04 && blinkCycle < 4.16);

  const x = Math.round(centerX - 24 + shiftX);
  const y = Math.round(baseY + bobOffset);
  const hx = x + headShiftX;
  const scarfSway = Math.round(Math.sin(time * 2.6 + customer.bobPhase) * 1);

  if (canServeNow) {
    const pulse = Math.round(Math.sin(time * 9) * 2);
    pxRect(
      ctx,
      x + 2 - pulse,
      y - 2 - pulse,
      44 + pulse * 2,
      74 + pulse,
      'rgba(52, 211, 153, 0.24)'
    );
  }

  // Dark pixel silhouette outline for head & torso
  pxRect(ctx, hx + 9, y + 1, 30, 29, '#090d16');
  pxRect(ctx, x + 4, y + 30, 40, 42, '#090d16');

  if (customer.archetype === 'office_commuter') {
    // Office Boro Bhai: Parted dark hair, spectacles with lens glint, formal shirt, crimson tie, wristwatch check & briefcase sway
    pxRect(ctx, hx + 11, y + 3, 26, 8, '#0f172a');
    pxRect(ctx, hx + 10, y + 7, 4, 9, '#0f172a');
    pxRect(ctx, hx + 34, y + 7, 4, 9, '#0f172a');
    pxRect(ctx, hx + 15, y + 4, 8, 2, '#334155');

    // Face
    pxRect(ctx, hx + 12, y + 10, 24, 18, '#d29052');
    pxRect(ctx, hx + 31, y + 10, 5, 18, '#b07238');
    pxRect(ctx, hx + 10, y + 15, 2, 5, '#b07238');
    pxRect(ctx, hx + 36, y + 15, 2, 5, '#b07238');

    // Spectacles
    pxRect(ctx, hx + 13, y + 14, 9, 6, '#1e293b');
    pxRect(ctx, hx + 26, y + 14, 9, 6, '#1e293b');
    pxRect(ctx, hx + 22, y + 16, 4, 2, '#1e293b');
    if (!isBlinking) {
      pxRect(ctx, hx + 15, y + 15, 5, 4, '#e0f2fe');
      pxRect(ctx, hx + 28, y + 15, 5, 4, '#e0f2fe');
      // Animated pupils glancing around + subtle glasses lens sheen
      pxRect(ctx, hx + 17 + gazeX, y + 16, 2, 2, '#090d16');
      pxRect(ctx, hx + 30 + gazeX, y + 16, 2, 2, '#090d16');
      if (headShiftX !== 0) {
        pxRect(ctx, hx + 15, y + 15, 1, 2, '#ffffff');
        pxRect(ctx, hx + 28, y + 15, 1, 2, '#ffffff');
      }
    } else {
      // Closed eyelids behind glasses
      pxRect(ctx, hx + 15, y + 17, 5, 2, '#b07238');
      pxRect(ctx, hx + 28, y + 17, 5, 2, '#b07238');
    }

    if (isImpatient) {
      pxRect(ctx, hx + 14, y + 12, 7, 2, '#090d16');
      pxRect(ctx, hx + 27, y + 12, 7, 2, '#090d16');
      pxRect(ctx, hx + 20, y + 24, 8, 2, '#7f1d1d');
    } else if (isPartiallyServed || canServeNow) {
      pxRect(ctx, hx + 19, y + 23, 10, 3, '#7c2d12');
      pxRect(ctx, hx + 21, y + 23, 6, 2, '#ffffff');
    } else {
      pxRect(ctx, hx + 19, y + 22, 10, 2, '#1e293b');
      pxRect(ctx, hx + 21, y + 24, 6, 1, '#7c2d12');
    }

    // Neck
    pxRect(ctx, x + 19, y + 28, 10, 4, '#a16207');
    // Formal Shirt (Brighter breezy cyan-sky in Summer, classic sky-blue in Winter)
    pxRect(
      ctx,
      x + 6,
      y + 32,
      36,
      38,
      theme.hasBrightColors ? '#0ea5e9' : '#0284c7'
    );
    pxRect(
      ctx,
      x + 9,
      y + 32,
      28,
      38,
      theme.hasBrightColors ? '#7dd3fc' : '#38bdf8'
    );
    // White Collar & Crimson Tie (sways slightly with weight shift)
    pxRect(ctx, x + 16, y + 32, 16, 5, '#f8fafc');
    pxRect(ctx, x + 22 + Math.round(shiftX * 0.5), y + 35, 4, 24, '#be123c');
    pxRect(ctx, x + 23 + Math.round(shiftX * 0.5), y + 35, 2, 22, '#f43f5e');

    // Winter Warm Woolen Scarf (মাফলার) wrapped snugly around Office Boro Bhai's neck
    if (theme.hasWarmScarves) {
      pxRect(ctx, x + 12, y + 27, 24, 7, '#090d16');
      pxRect(ctx, x + 13, y + 28, 22, 5, '#9f1239');
      pxRect(ctx, x + 15, y + 29, 18, 2, '#f43f5e');
      pxRect(ctx, x + 18, y + 28, 3, 5, '#fde047');
      pxRect(ctx, x + 27, y + 28, 3, 5, '#fde047');
      // Draped scarf tails with gold stripes & fringe
      pxRect(ctx, x + 14 + scarfSway, y + 33, 7, 17, '#881337');
      pxRect(ctx, x + 15 + scarfSway, y + 33, 5, 15, '#e11d48');
      pxRect(ctx, x + 15 + scarfSway, y + 39, 5, 2, '#fde047');
      pxRect(ctx, x + 15 + scarfSway, y + 45, 5, 2, '#fde047');
      pxRect(ctx, x + 15 + scarfSway, y + 48, 2, 3, '#fef08a');
      pxRect(ctx, x + 18 + scarfSway, y + 48, 2, 3, '#fef08a');
    }

    // Leather Briefcase held on left side with subtle idle swing
    const caseBob = Math.round(Math.sin(time * 2.6 + customer.bobPhase) * 1);
    pxRect(ctx, x + 5, y + 52 + caseBob, 14, 16, '#451a03');
    pxRect(ctx, x + 6, y + 53 + caseBob, 12, 14, '#78350f');
    pxRect(ctx, x + 10, y + 50 + caseBob, 4, 3, '#fbbf24');

    // Idle wristwatch check animation on right arm when waiting or impatient
    const checkingWatch =
      isImpatient || Math.sin(time * 1.1 + customer.bobPhase) > 0.35;
    if (checkingWatch) {
      const tapY = isImpatient ? Math.round(Math.sin(time * 14) * 1) : 0;
      pxRect(
        ctx,
        x + 29,
        y + 48 + tapY,
        11,
        6,
        theme.hasBrightColors ? '#0ea5e9' : '#0284c7'
      );
      pxRect(ctx, x + 27, y + 49 + tapY, 4, 4, '#d29052'); // hand
      pxRect(ctx, x + 31, y + 49 + tapY, 2, 4, '#fbbf24'); // gold wristwatch
    }
  } else if (customer.archetype === 'uni_student') {
    // Varsity Student: Fluffy wavy hair with secondary tuft motion, ochre panjabi, backpack straps & counter finger-tapping
    const hairBounce = Math.round(
      Math.cos(time * bobSpeed + customer.bobPhase - 0.5) * 1
    );
    pxRect(ctx, hx + 10, y + 2 + hairBounce, 28, 10, '#18181b');
    pxRect(ctx, hx + 8, y + 5 + hairBounce, 32, 6, '#18181b');
    pxRect(ctx, hx + 14, y + 3 + hairBounce, 10, 2, '#3f3f46');

    pxRect(ctx, hx + 13, y + 11, 22, 17, '#e0a36e');
    pxRect(ctx, hx + 31, y + 11, 4, 17, '#c2834d');

    if (!isBlinking) {
      // Expressive eyebrows
      const browLift = canServeNow ? -1 : 0;
      pxRect(ctx, hx + 15, y + 14 + browLift, 5, 1, '#27272a');
      pxRect(ctx, hx + 28, y + 14 + browLift, 5, 1, '#27272a');

      pxRect(ctx, hx + 16 + gazeX, y + 16, 4, 4, '#090d16');
      pxRect(ctx, hx + 28 + gazeX, y + 16, 4, 4, '#090d16');
      pxRect(ctx, hx + 16 + gazeX, y + 16, 2, 2, '#ffffff');
      pxRect(ctx, hx + 28 + gazeX, y + 16, 2, 2, '#ffffff');
    } else {
      pxRect(ctx, hx + 16, y + 18, 4, 1, '#090d16');
      pxRect(ctx, hx + 28, y + 18, 4, 1, '#090d16');
    }

    if (isImpatient) {
      pxRect(ctx, hx + 15, y + 13, 6, 2, '#090d16');
      pxRect(ctx, hx + 27, y + 13, 6, 2, '#090d16');
      pxRect(ctx, hx + 20, y + 24, 8, 2, '#7f1d1d');
    } else {
      pxRect(ctx, hx + 20, y + 23, 8, 2, '#7c2d12');
      if (canServeNow || isPartiallyServed) {
        pxRect(ctx, hx + 21, y + 23, 6, 2, '#fef08a');
      }
    }

    pxRect(ctx, x + 19, y + 28, 10, 4, '#b47b48');
    // Backpack behind shoulders
    pxRect(ctx, x + 3, y + 28, 42, 34, '#334155');
    // Mustard/Amber Kurta (Brighter sunny mango-gold in Summer)
    pxRect(
      ctx,
      x + 7,
      y + 32,
      34,
      38,
      theme.hasBrightColors ? '#f59e0b' : '#d97706'
    );
    pxRect(
      ctx,
      x + 10,
      y + 32,
      27,
      38,
      theme.hasBrightColors ? '#fbbf24' : '#f59e0b'
    );
    pxRect(ctx, x + 22, y + 33, 4, 12, '#78350f');
    // Backpack Straps
    pxRect(ctx, x + 10, y + 32, 5, 36, '#1e293b');
    pxRect(ctx, x + 33, y + 32, 5, 36, '#1e293b');

    // Winter Warm Forest-Emerald & Cream Knit Scarf wrapped around Varsity Student's neck
    if (theme.hasWarmScarves) {
      pxRect(ctx, x + 12, y + 27, 24, 7, '#090d16');
      pxRect(ctx, x + 13, y + 28, 22, 5, '#065f46');
      pxRect(ctx, x + 15, y + 29, 18, 2, '#10b981');
      pxRect(ctx, x + 19, y + 28, 3, 5, '#fef3c7');
      pxRect(ctx, x + 26, y + 28, 3, 5, '#fef3c7');
      // Hanging knit scarf tail with cream stripes & tassels
      pxRect(ctx, x + 25 - scarfSway, y + 33, 7, 18, '#064e3b');
      pxRect(ctx, x + 26 - scarfSway, y + 33, 5, 16, '#10b981');
      pxRect(ctx, x + 26 - scarfSway, y + 39, 5, 2, '#fef3c7');
      pxRect(ctx, x + 26 - scarfSway, y + 45, 5, 2, '#fef3c7');
      pxRect(ctx, x + 26 - scarfSway, y + 49, 2, 3, '#ecfdf5');
      pxRect(ctx, x + 29 - scarfSway, y + 49, 2, 3, '#ecfdf5');
    }

    // Rhythmic idle hand/finger tapping near the bottom of his kurta/counter
    const tapOffset = Math.floor(time * 5 + customer.bobPhase) % 2;
    pxRect(ctx, x + 14, y + 51 - tapOffset, 5, 4, '#e0a36e');
  } else {
    // Rickshaw Mama: Checkered gamcha around neck & headband with breeze sway, weathered warm skin, emerald fatua
    pxRect(ctx, hx + 12, y + 4, 24, 8, '#1c1917');
    pxRect(ctx, hx + 11, y + 8, 26, 3, '#dc2626');
    pxRect(ctx, hx + 15, y + 8, 4, 3, '#fef2f2');
    pxRect(ctx, hx + 27, y + 8, 4, 3, '#fef2f2');

    pxRect(ctx, hx + 12, y + 11, 24, 17, '#9c6230');
    pxRect(ctx, hx + 31, y + 11, 5, 17, '#7c4a20');

    const browY = canServeNow ? y + 13 : y + 14;
    pxRect(ctx, hx + 15, browY, 6, 2, '#1c1917');
    pxRect(ctx, hx + 27, browY, 6, 2, '#1c1917');
    if (!isBlinking) {
      pxRect(ctx, hx + 16 + gazeX, y + 16, 4, 4, '#090d16');
      pxRect(ctx, hx + 28 + gazeX, y + 16, 4, 4, '#090d16');
      pxRect(ctx, hx + 16 + gazeX, y + 16, 2, 2, '#ffffff');
      pxRect(ctx, hx + 28 + gazeX, y + 16, 2, 2, '#ffffff');
    } else {
      pxRect(ctx, hx + 16, y + 18, 4, 1, '#1c1917');
      pxRect(ctx, hx + 28, y + 18, 4, 1, '#1c1917');
    }

    pxRect(ctx, hx + 13, y + 21, 22, 7, '#292524');
    pxRect(ctx, hx + 19, y + 23, 10, 2, isImpatient ? '#ef4444' : '#f8fafc');

    pxRect(ctx, x + 19, y + 28, 10, 4, '#713f12');
    // Teal-Green Fatua Shirt (Brighter tropical turquoise in Summer)
    pxRect(
      ctx,
      x + 6,
      y + 32,
      36,
      38,
      theme.hasBrightColors ? '#0d9488' : '#115e59'
    );
    pxRect(
      ctx,
      x + 10,
      y + 32,
      27,
      38,
      theme.hasBrightColors ? '#2dd4bf' : '#0d9488'
    );
    // Red-and-White Checkered Gamcha draped around neck with gentle breeze sway
    const gamchaSway = Math.round(
      Math.sin(time * 2.8 + customer.bobPhase) * 1
    );
    pxRect(ctx, x + 14, y + 30, 20, 6, '#dc2626');
    pxRect(ctx, x + 8 + gamchaSway, y + 31, 11, 36, '#dc2626');
    pxRect(ctx, x + 29 - gamchaSway, y + 31, 9, 28, '#dc2626');
    for (let gy = 34; gy < 65; gy += 7) {
      pxRect(ctx, x + 9 + gamchaSway, y + gy, 9, 3, '#fef2f2');
      if (gy < 56) {
        pxRect(ctx, x + 30 - gamchaSway, y + gy, 7, 3, '#fef2f2');
      }
    }

    // Winter Warm Golden-Ochre Woolen Shawl/Scarf wrapped snugly over Rickshaw Mama's collar
    if (theme.hasWarmScarves) {
      pxRect(ctx, x + 11, y + 27, 26, 7, '#090d16');
      pxRect(ctx, x + 12, y + 28, 24, 5, '#b45309');
      pxRect(ctx, x + 14, y + 29, 20, 2, '#f59e0b');
      pxRect(ctx, x + 17, y + 28, 3, 5, '#fef08a');
      pxRect(ctx, x + 28, y + 28, 3, 5, '#fef08a');
      pxRect(ctx, x + 18 + gamchaSway, y + 33, 12, 5, '#d97706');
      pxRect(ctx, x + 19 + gamchaSway, y + 38, 10, 2, '#fde68a');
    }
  }

  // Winter Chilly Breath Steam Puff periodically rising near the waiting customer's mouth
  if (theme.hasLightSteam) {
    const breathCycle = (time * 0.9 + customer.bobPhase) % 2.6;
    if (breathCycle < 1.35) {
      const progress = breathCycle / 1.35;
      const bx = hx + 27 + Math.round(progress * 6);
      const by = y + 21 - Math.round(progress * 7);
      const alpha = (1 - progress) * 0.52;
      ctx.fillStyle = `rgba(224, 242, 254, ${alpha.toFixed(2)})`;
      ctx.fillRect(bx, by, 3, 2);
      ctx.fillRect(bx + 2, by - 2, 2, 2);
    }
  }

  if (isImpatient && Math.floor(time * 6) % 2 === 0) {
    pxRect(ctx, hx + 38, y + 8, 4, 6, '#ef4444');
    pxRect(ctx, hx + 39, y + 9, 2, 2, '#fecaca');
  }
}

/**
 * Draws the pixel speech bubble & patience meter above a customer.
 */
function drawCustomerOrderBubble(
  ctx: CanvasRenderingContext2D,
  customer: CustomerSlot,
  centerX: number,
  topY: number,
  time: number,
  canServeNow: boolean,
  theme: SeasonalThemeConfig
) {
  const itemCount = customer.requestedItems.length;
  const bubbleW = itemCount === 1 ? 78 : 106;
  const bubbleH = 56;
  const bx = Math.round(centerX - bubbleW / 2);
  const by = Math.round(topY);

  const outerBorder = canServeNow
    ? Math.floor(time * 8) % 2 === 0
      ? '#10b981'
      : '#34d399'
    : '#090d16';
  pxRect(ctx, bx - 3, by - 3, bubbleW + 6, bubbleH + 6, '#090d16');
  pxRect(ctx, bx - 2, by - 2, bubbleW + 4, bubbleH + 4, outerBorder);

  const bubbleBg = canServeNow
    ? '#ecfdf5'
    : theme.hasIcedDrinks
      ? '#f0f9ff'
      : '#fffbeb';
  const bubbleFooter = canServeNow
    ? '#a7f3d0'
    : theme.hasIcedDrinks
      ? '#bae6fd'
      : '#fde68a';

  pxRect(ctx, bx, by, bubbleW, bubbleH, bubbleBg);
  pxRect(ctx, bx, by + bubbleH - 4, bubbleW, 4, bubbleFooter);

  // Speech bubble pointer triangle
  pxRect(ctx, centerX - 6, by + bubbleH, 12, 4, '#090d16');
  pxRect(ctx, centerX - 4, by + bubbleH, 8, 4, bubbleFooter);
  pxRect(ctx, centerX - 2, by + bubbleH + 4, 4, 3, '#090d16');

  const slotW = Math.floor(bubbleW / itemCount);
  customer.requestedItems.forEach((itemId, idx) => {
    const ix = bx + idx * slotW + Math.floor((slotW - 20) / 2);
    const iy = by + 4;
    const isDone = customer.fulfilledItems[idx];

    drawMenuItemIcon(ctx, itemId, ix, iy, time, theme.season);

    if (itemCount === 2 && idx === 0) {
      pxRect(ctx, bx + slotW - 3, by + 13, 6, 2, '#94a3b8');
      pxRect(ctx, bx + slotW - 1, by + 11, 2, 6, '#94a3b8');
    }

    ctx.fillStyle = isDone ? '#15803d' : '#0f172a';
    ctx.font = 'bold 8px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    const shortText =
      itemId === 'lal_cha'
        ? 'LAL'
        : itemId === 'dudh_cha'
          ? 'DUDH'
          : itemId === 'lebu_cha'
            ? 'LEBU'
            : itemId === 'malai_cha'
              ? 'MALAI'
              : itemId === 'biscuit'
                ? 'BISC'
                : itemId === 'somucha'
                  ? 'SOMU'
                  : 'SHING';
    ctx.fillText(shortText, bx + idx * slotW + Math.floor(slotW / 2), by + 34);

    if (isDone) {
      pxRect(ctx, ix + 13, iy + 1, 8, 8, '#090d16');
      pxRect(ctx, ix + 14, iy + 2, 6, 6, '#16a34a');
      pxRect(ctx, ix + 16, iy + 4, 2, 2, '#ffffff');
    }
  });

  // Patience Bar at bottom of bubble (Green -> Yellow -> Red)
  const ratio = Math.max(
    0,
    Math.min(1, customer.patience / customer.maxPatience)
  );
  const barX = bx + 6;
  const barY = by + 41;
  const barW = bubbleW - 12;
  const barH = 8;

  pxRect(ctx, barX - 1, barY - 1, barW + 2, barH + 2, '#0f172a');
  pxRect(ctx, barX, barY, barW, barH, '#334155');

  let barColor = '#22c55e';
  if (ratio <= 0.25) {
    barColor = '#ef4444';
  } else if (ratio <= 0.55) {
    barColor = '#eab308';
  }

  const fillW = Math.round(barW * ratio);
  pxRect(ctx, barX, barY, fillW, barH, barColor);
  pxRect(ctx, barX, barY, fillW, 2, 'rgba(255,255,255,0.38)');
}

/**
 * Selects a short, context-aware Bangla phrase for a waiting customer based on patience,
 * tray match, weather, season, load-shedding, and customer archetype.
 */
function getCustomerBanglaChatPhrase(
  customer: CustomerSlot,
  slotIndex: number,
  cycleIndex: number,
  state: SceneRenderState,
  canServeNow: boolean,
  theme: SeasonalThemeConfig
): string {
  const patienceRatio = customer.patience / Math.max(1, customer.maxPatience);
  const isPartiallyServed = customer.fulfilledItems.some(Boolean);

  if (canServeNow) {
    const readyPhrases = theme.hasIcedDrinks
      ? ['এই তো আমার চা!', 'মামা, ঠান্ডা চা দেন!', 'মামা, এদিকে দেন!']
      : ['এই তো আমার চা!', 'মামা, এদিকে দেন!', 'গরম গরম দেন!'];
    return readyPhrases[(cycleIndex + slotIndex) % readyPhrases.length];
  }

  if (patienceRatio <= 0.3) {
    const urgentPhrases = [
      'মামা, জলদি দেন!',
      'দেরি হচ্ছে তো!',
      'চা কই মামা?',
    ];
    return urgentPhrases[(cycleIndex + slotIndex) % urgentPhrases.length];
  }

  if (isPartiallyServed) {
    const partialPhrases = ['বাকিটা দেন মামা!', 'চা দারুণ হইছে!'];
    return partialPhrases[(cycleIndex + slotIndex) % partialPhrases.length];
  }

  const pool: string[] = [];

  if (state.isLoadShedding) {
    pool.push('কারেন্ট আবার গেল!', 'হারিকেনের আলো!', 'অন্ধকারে চায়ের মজা!');
  }

  if (state.isRainy) {
    pool.push('বৃষ্টিতে গরম চা!', 'আহ্, কী ঠান্ডা বাতাস!');
  }

  if (theme.season === 'Winter') {
    pool.push('শীতে গরম চা!', 'কুয়াশায় কড়া চা!');
  } else {
    pool.push('গরমে ঠান্ডা আইস চা!', 'বরফ দেওয়া চা দেন!');
  }

  if (customer.archetype === 'office_commuter') {
    pool.push('অফিসের টাইম নাই!', 'কড়া চা দিয়েন মামা!', 'বসের মিটিং আছে!');
  } else if (customer.archetype === 'uni_student') {
    pool.push('কালকে পরীক্ষা মামা!', 'গরম সিঙ্গারা আছে?', 'আড্ডা জমবে আজ!');
  } else {
    pool.push('কড়া দুধ চা দিয়েন!', 'বিস্কুটটা মচমচে?', 'এক কাপ চা দেন মামা');
  }

  const hash = Math.abs(
    Math.floor(customer.bobPhase * 10) + cycleIndex * 3 + slotIndex * 5
  );
  return pool[hash % pool.length];
}

/**
 * Displays a compact pixel bubble-chat pill with a short, context-aware
 * Bangla phrase above the currently speaking waiting customer (one active speaker at a time
 * so adjacent bubbles never collide or overlap).
 */
function drawCustomerBanglaChatBubble(
  ctx: CanvasRenderingContext2D,
  customer: CustomerSlot,
  centerX: number,
  topY: number,
  slotIndex: number,
  state: SceneRenderState,
  canServeNow: boolean,
  theme: SeasonalThemeConfig
) {
  const cycleDuration = 3.6;
  const cycleIndex = Math.floor(state.time / cycleDuration);
  const phase = state.time % cycleDuration;

  const patienceRatio = customer.patience / Math.max(1, customer.maxPatience);
  if (!canServeNow && patienceRatio > 0.3 && phase > 2.95) {
    return;
  }

  const phrase = getCustomerBanglaChatPhrase(
    customer,
    slotIndex,
    cycleIndex,
    state,
    canServeNow,
    theme
  );

  let alpha = 0.96;
  if (!canServeNow && patienceRatio > 0.3) {
    if (phase < 0.22) alpha = (phase / 0.22) * 0.96;
    else if (phase > 2.65) alpha = ((2.95 - phase) / 0.3) * 0.96;
  }

  const bobY = Math.round(Math.sin(state.time * 4 + slotIndex * 2) * 1.5);
  const pillW = 98;
  const pillH = 16;
  const px = Math.round(centerX - pillW / 2);
  const py = Math.round(topY + bobY);

  const isUrgent = patienceRatio <= 0.3 && !canServeNow;
  const borderCol = canServeNow
    ? '#34d399'
    : isUrgent
      ? '#f87171'
      : '#f59e0b';
  const bgCol = canServeNow
    ? '#064e3b'
    : isUrgent
      ? '#450a0a'
      : '#261307';
  const textCol = canServeNow
    ? '#a7f3d0'
    : isUrgent
      ? '#fecaca'
      : '#fef08a';

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Pixel pill outer outline, border & fill
  pxRect(ctx, px - 2, py - 2, pillW + 4, pillH + 4, '#090d16');
  pxRect(ctx, px - 1, py - 1, pillW + 2, pillH + 2, borderCol);
  pxRect(ctx, px, py, pillW, pillH, bgCol);

  // Tiny downward speech tail pointing toward the customer order bubble
  pxRect(ctx, centerX - 3, py + pillH, 6, 3, '#090d16');
  pxRect(ctx, centerX - 2, py + pillH, 4, 2, borderCol);

  // Crisp Bangla phrase text
  ctx.fillStyle = '#090d16';
  ctx.font = 'bold 9px "Silkscreen", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(phrase, centerX + 1, py + 12);
  ctx.fillStyle = textCol;
  ctx.fillText(phrase, centerX, py + 11);

  ctx.restore();
}

/**
 * Draws the steaming brass tea kettle on the stove burner with rising steam particles
 * (enhanced in Winter with extra light steam clouds) and an audio-visual warning pulse right before it overboils.
 */
function drawBrassKettle(
  ctx: CanvasRenderingContext2D,
  kettle: KettleState,
  x: number,
  y: number,
  time: number,
  label: string,
  theme: SeasonalThemeConfig
) {
  const isOverboilWarning =
    kettle.status === 'ready' && kettle.overboilProgress >= 0.72;

  const shakeX = isOverboilWarning
    ? Math.round(Math.sin(time * 40) * 2.2)
    : kettle.status === 'ready'
      ? Math.round(Math.sin(time * 22) * 1.0)
      : kettle.status === 'brewing'
        ? Math.round(Math.sin(time * 12) * 0.5)
        : 0;
  const kx = Math.round(x + shakeX);
  const ky = Math.round(y);

  // Subtle warning pulse halo when kettle is close to overboiling
  if (isOverboilWarning && Math.floor(time * 10) % 2 === 0) {
    pxRect(ctx, x + 2, y - 2, 52, 46, 'rgba(239, 68, 68, 0.28)');
  }

  // Burner iron stand
  pxRect(ctx, x + 5, y + 38, 46, 7, '#090d16');
  pxRect(ctx, x + 6, y + 39, 44, 5, '#1e293b');
  pxRect(ctx, x + 10, y + 43, 6, 6, '#090d16');
  pxRect(ctx, x + 40, y + 43, 6, 6, '#090d16');

  if (kettle.status === 'brewing' || kettle.status === 'ready') {
    const flameFlicker = Math.floor(time * 16) % 2 === 0 ? 2 : 0;
    pxRect(ctx, x + 15, y + 39, 26, 4, '#38bdf8');
    pxRect(ctx, x + 18, y + 36 - flameFlicker, 20, 4, '#f97316');
    pxRect(ctx, x + 22, y + 35 - flameFlicker, 12, 3, '#fef08a');
  }

  const bodyMain = kettle.status === 'burned' ? '#3f3f46' : '#d97706';
  const bodyHighlight = kettle.status === 'burned' ? '#71717a' : '#fbbf24';
  const bodyShadow = kettle.status === 'burned' ? '#18181b' : '#92400e';

  // Handle
  pxRect(ctx, kx + 13, ky + 1, 26, 5, '#090d16');
  pxRect(ctx, kx + 14, ky + 2, 24, 3, '#475569');
  pxRect(ctx, kx + 12, ky + 5, 4, 9, '#090d16');
  pxRect(ctx, kx + 36, ky + 5, 4, 9, '#090d16');

  // Spout
  pxRect(ctx, kx + 41, ky + 14, 8, 10, '#090d16');
  pxRect(ctx, kx + 42, ky + 15, 6, 8, bodyMain);
  pxRect(ctx, kx + 46, ky + 11, 5, 7, bodyHighlight);

  // Lid
  pxRect(ctx, kx + 21, ky + 8, 10, 4, '#090d16');
  pxRect(ctx, kx + 22, ky + 9, 8, 3, bodyShadow);
  pxRect(ctx, kx + 16, ky + 12, 20, 3, bodyHighlight);

  // Main Kettle Belly
  pxRect(ctx, kx + 8, ky + 14, 36, 24, '#090d16');
  pxRect(ctx, kx + 10, ky + 15, 32, 22, bodyShadow);
  pxRect(ctx, kx + 11, ky + 15, 28, 20, bodyMain);
  pxRect(ctx, kx + 14, ky + 17, 15, 14, bodyHighlight);
  pxRect(ctx, kx + 16, ky + 19, 4, 8, '#fef3c7');

  if (kettle.status !== 'idle') {
    const isSmoke = kettle.status === 'burned';
    const particleCount = theme.hasLightSteam ? 6 : 4;
    for (let p = 0; p < particleCount; p++) {
      const cycle = (time * 1.6 + p * (1 / particleCount)) % 1;
      const sx = kx + 48 + Math.sin(time * 5 + p * 2) * 4 + cycle * 6;
      const sy = ky + 10 - cycle * (theme.hasLightSteam ? 32 : 26);
      const sz = Math.round(3 + cycle * 4);
      ctx.fillStyle = isSmoke
        ? `rgba(82, 82, 91, ${(1 - cycle) * 0.85})`
        : `rgba(255, 255, 255, ${(1 - cycle) * (theme.hasLightSteam ? 0.82 : 0.72)})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
    }
  } else if (theme.hasLightSteam) {
    // Gentle winter warmth steam wisps rising from the warm brass spout even when idle
    for (let p = 0; p < 3; p++) {
      const cycle = (time * 0.95 + p * 0.33) % 1;
      const sx = kx + 47 + Math.sin(time * 3 + p) * 2.5 + cycle * 4;
      const sy = ky + 10 - cycle * 18;
      ctx.fillStyle = `rgba(224, 242, 254, ${(1 - cycle) * 0.42})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), 3, 3);
    }
  }

  // Kettle Status Bar above kettle
  const barX = x + 4;
  const barY = y - 10;
  const barW = 48;
  pxRect(ctx, barX - 1, barY - 1, barW + 2, 8, '#090d16');
  pxRect(ctx, barX, barY, barW, 6, '#1e293b');

  if (kettle.status === 'brewing') {
    pxRect(ctx, barX, barY, Math.round(barW * kettle.progress), 6, '#38bdf8');
  } else if (kettle.status === 'ready') {
    const flashColor =
      isOverboilWarning && Math.floor(time * 10) % 2 === 0
        ? '#ef4444'
        : '#22c55e';
    pxRect(
      ctx,
      barX,
      barY,
      Math.round(barW * (1 - kettle.overboilProgress * 0.6)),
      6,
      flashColor
    );
  } else if (kettle.status === 'burned') {
    pxRect(ctx, barX, barY, barW, 6, '#ef4444');
  }

  ctx.fillStyle = isOverboilWarning ? '#fca5a5' : '#fde68a';
  ctx.font = 'bold 8px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(isOverboilWarning ? 'HOT! POUR' : label, x + 28, y + 55);
}

/**
 * Main canvas render function for the Street & Tong Stall (~54% height, 450x390 logical pixels)
 */
export function renderStallCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: SceneRenderState
) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const counterY = 292;
  const theme = seasonalThemeManager.getTheme(state.day, state.seasonOverride);

  // 1. Seasonal Sky & Atmospheric Street Depth (Winter crisp misty night vs Summer vibrant tropical evening)
  pxRect(ctx, 0, 0, width, height, theme.skyOuterBg);
  pxRect(ctx, 14, 48, width - 28, 250, theme.skyBackdrop);

  pxRect(ctx, 28, 54, width - 56, 95, theme.skyTopBand);
  pxRect(ctx, 28, 149, width - 56, 85, theme.skyMidBand);
  pxRect(ctx, 28, 234, width - 56, 60, theme.skyBottomBand);

  // Summer Warm Golden Horizon Glow vs Winter Crisp Cool Moonlit Mist
  if (theme.hasBrightColors && !state.isLoadShedding) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.13)';
    ctx.fillRect(28, 196, width - 56, 96);
  }

  if (!state.isRainy) {
    pxRect(
      ctx,
      376,
      68,
      12,
      12,
      theme.hasBrightColors ? '#fde047' : '#fef08a'
    );
    pxRect(ctx, 372, 66, 10, 10, theme.skyTopBand);
    const stars = [
      [62, 70],
      [125, 64],
      [210, 74],
      [295, 66],
      [340, 82],
    ];
    stars.forEach(([sx, sy], idx) => {
      if (Math.floor(state.time * 2 + idx) % 4 !== 0) {
        pxRect(ctx, sx, sy, 2, 2, '#fde68a');
      }
    });
  }

  const skyline = [
    { x: 30, y: 96, w: 58, h: 145, color: theme.skylinePrimary },
    { x: 92, y: 118, w: 52, h: 125, color: theme.skylineSecondary },
    { x: 148, y: 104, w: 62, h: 138, color: theme.skylinePrimary },
    { x: 252, y: 112, w: 58, h: 130, color: theme.skylineSecondary },
    { x: 314, y: 92, w: 56, h: 150, color: theme.skylinePrimary },
    { x: 374, y: 108, w: 46, h: 135, color: theme.skylineSecondary },
  ];
  skyline.forEach((b, bIdx) => {
    pxRect(ctx, b.x, b.y, b.w, b.h, b.color);
    pxRect(ctx, b.x + 10, b.y - 7, 14, 7, b.color);
    if (!state.isLoadShedding) {
      for (let wy = b.y + 10; wy < b.y + b.h - 48; wy += 16) {
        for (let wx = b.x + 8; wx < b.x + b.w - 12; wx += 14) {
          if ((wx * 3 + wy + bIdx) % 4 !== 0) {
            pxRect(ctx, wx, wy, 6, 8, theme.windowFrame);
            pxRect(ctx, wx + 1, wy + 1, 4, 6, theme.windowGlow);
          }
        }
      }
    } else {
      // During Load-Shedding, show a few faint, flickering candle-lit apartment windows in the distance
      for (let wy = b.y + 14; wy < b.y + b.h - 52; wy += 32) {
        for (let wx = b.x + 12; wx < b.x + b.w - 14; wx += 24) {
          if ((wx + wy + bIdx) % 3 === 0) {
            const flicker =
              Math.sin(state.time * 7 + wx + wy) > 0 ? '#f59e0b' : '#b45309';
            pxRect(ctx, wx, wy, 5, 7, '#451a03');
            pxRect(ctx, wx + 1, wy + 2, 3, 4, flicker);
          }
        }
      }
    }
  });

  pxRect(
    ctx,
    200,
    142,
    56,
    38,
    theme.hasBrightColors ? '#11332d' : '#0c1f1c'
  );
  pxRect(
    ctx,
    192,
    152,
    72,
    28,
    theme.hasBrightColors ? '#0d2924' : '#091917'
  );
  pxRect(ctx, 28, 224, width - 56, 6, '#1e293b');

  // Winter Drifting Mist & Light Steam Bands across the Street Backdrop
  if (theme.hasLightSteam) {
    for (let m = 0; m < 5; m++) {
      const mx = Math.round(
        32 + ((m * 74 + state.time * (10 + m * 2)) % (width - 120))
      );
      const my = 198 + (m % 3) * 18;
      const mw = 44 + (m % 2) * 18;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.08)';
      ctx.fillRect(mx, my, mw, 4);
      ctx.fillRect(mx + 8, my - 2, mw - 16, 2);
    }
  }

  if (!state.isLoadShedding) {
    pxRect(ctx, 134, 178, 3, 46, '#334155');
    pxRect(ctx, 131, 176, 9, 4, '#fbbf24');
    ctx.fillStyle = theme.hasBrightColors
      ? 'rgba(253, 224, 71, 0.12)'
      : 'rgba(251, 191, 36, 0.08)';
    ctx.fillRect(116, 180, 38, 44);

    pxRect(ctx, 310, 178, 3, 46, '#334155');
    pxRect(ctx, 307, 176, 9, 4, '#fbbf24');
    ctx.fillStyle = theme.hasBrightColors
      ? 'rgba(253, 224, 71, 0.12)'
      : 'rgba(251, 191, 36, 0.08)';
    ctx.fillRect(292, 180, 38, 44);
  } else {
    // Unlit streetlamp silhouettes + drifting golden fireflies (জোনাকি পোকা) in the night street
    pxRect(ctx, 134, 178, 3, 46, '#1e293b');
    pxRect(ctx, 131, 176, 9, 4, '#334155');
    pxRect(ctx, 310, 178, 3, 46, '#1e293b');
    pxRect(ctx, 307, 176, 9, 4, '#334155');

    for (let f = 0; f < 9; f++) {
      const fx = Math.round(
        55 + ((f * 43 + Math.sin(state.time * 1.4 + f * 1.7) * 18) % 340)
      );
      const fy = Math.round(
        135 + Math.cos(state.time * 1.9 + f * 2.3) * 28 + (f % 3) * 16
      );
      const glowAlpha =
        0.35 + 0.55 * Math.max(0, Math.sin(state.time * 4.5 + f * 1.9));
      ctx.fillStyle = `rgba(250, 204, 21, ${glowAlpha * 0.35})`;
      ctx.fillRect(fx - 2, fy - 2, 6, 6);
      ctx.fillStyle = `rgba(254, 240, 138, ${glowAlpha})`;
      ctx.fillRect(fx, fy, 2, 2);
    }
  }

  // Hanging Fairy String Lights
  pxRect(ctx, 28, 58, width - 56, 2, '#1e293b');
  const bulbLit = !state.isLoadShedding || state.hasIpsLight;
  for (let lx = 52; lx < width - 52; lx += 34) {
    const sag = Math.round(
      Math.sin(((lx - 52) / (width - 104)) * Math.PI) * 6
    );
    pxRect(ctx, lx, 58 + sag, 3, 4, '#090d16');
    if (bulbLit) {
      const idx = Math.floor(lx / 34);
      const fairyColor =
        theme.hasBrightColors && idx % 3 === 0
          ? '#fb7185'
          : idx % 2 === 0
            ? theme.fairyBulbEven
            : theme.fairyBulbOdd;
      pxRect(ctx, lx - 1, 61 + sag, 5, 5, fairyColor);
    } else {
      pxRect(ctx, lx - 1, 61 + sag, 5, 5, '#1e293b');
    }
  }

  // Summer Festive Marigold & Mango-Leaf Garland (গাঁদা ফুলের মালা) under the Tin Roof Beam
  if (theme.hasBrightColors) {
    for (let gx = 34; gx < width - 40; gx += 22) {
      pxRect(ctx, gx, 49, 4, 4, '#15803d'); // mango leaf
      pxRect(ctx, gx + 6, 50, 5, 5, '#f97316'); // orange marigold
      pxRect(ctx, gx + 7, 51, 3, 3, '#fde047'); // bright marigold center
      pxRect(ctx, gx + 14, 50, 4, 4, '#fbbf24');
    }
  }

  // Bamboo / Wooden Side Pillars
  pxRect(ctx, 10, 42, 18, 260, '#090d16');
  pxRect(
    ctx,
    12,
    42,
    14,
    260,
    theme.hasBrightColors ? '#784421' : '#5c3419'
  );
  pxRect(
    ctx,
    15,
    42,
    4,
    260,
    theme.hasBrightColors ? '#9a5b2c' : '#7c4722'
  );

  pxRect(ctx, width - 28, 42, 18, 260, '#090d16');
  pxRect(
    ctx,
    width - 26,
    42,
    14,
    260,
    theme.hasBrightColors ? '#784421' : '#5c3419'
  );
  pxRect(
    ctx,
    width - 23,
    42,
    4,
    260,
    theme.hasBrightColors ? '#9a5b2c' : '#7c4722'
  );

  // If IPS Emergency LED Upgrade is owned and active during Load-Shedding, draw the rechargeable IPS LED tube on the right pillar
  if (state.isLoadShedding && state.hasIpsLight) {
    const ipsX = width - 32;
    const ipsY = 92;
    pxRect(ctx, ipsX - 2, ipsY - 2, 12, 54, '#090d16');
    pxRect(ctx, ipsX, ipsY, 8, 50, '#0284c7');
    pxRect(ctx, ipsX + 1, ipsY + 4, 6, 42, '#e0f2fe');
    pxRect(ctx, ipsX + 2, ipsY + 6, 4, 38, '#ffffff');
    pxRect(ctx, ipsX + 2, ipsY + 1, 2, 2, '#4ade80'); // green power indicator LED
  }

  // 3. Corrugated Tin Roof Canopy (ঢেউ টিন)
  pxRect(ctx, 2, 12, width - 4, 34, '#090d16');
  pxRect(ctx, 4, 14, width - 8, 30, theme.roofMain);
  for (let tx = 8; tx < width - 12; tx += 18) {
    pxRect(ctx, tx, 14, 9, 30, theme.roofRib);
    pxRect(ctx, tx + 2, 14, 3, 30, theme.roofHighlight);
    if (tx % 36 === 8) {
      pxRect(ctx, tx + 1, 26, 7, 14, '#7c2d12');
    }
  }
  for (let tx = 6; tx < width - 10; tx += 18) {
    pxRect(ctx, tx, 44, 12, 5, '#090d16');
    pxRect(ctx, tx + 2, 43, 8, 4, theme.roofRib);
  }

  // 4. Center Hanging Warm Yellow Tungsten Bulb
  const bulbX = Math.round(width / 2);
  const bulbY = 66;
  pxRect(ctx, bulbX - 1, 46, 3, 14, '#090d16');
  pxRect(ctx, bulbX - 5, 58, 11, 5, '#b45309');

  if (bulbLit) {
    const pulse = Math.sin(state.time * 4) * 3;
    ctx.fillStyle = state.isLoadShedding
      ? 'rgba(56, 189, 248, 0.08)'
      : theme.hasBrightColors
        ? 'rgba(253, 224, 71, 0.12)'
        : 'rgba(251, 191, 36, 0.08)';
    ctx.fillRect(bulbX - 135, bulbY - 14, 270, 190 + pulse);
    ctx.fillStyle = state.isLoadShedding
      ? 'rgba(56, 189, 248, 0.14)'
      : theme.hasBrightColors
        ? 'rgba(253, 224, 71, 0.18)'
        : 'rgba(251, 191, 36, 0.14)';
    ctx.fillRect(bulbX - 72, bulbY - 8, 144, 115 + pulse);

    pxRect(ctx, bulbX - 7, bulbY - 1, 15, 15, '#090d16');
    pxRect(
      ctx,
      bulbX - 6,
      bulbY,
      13,
      13,
      state.isLoadShedding ? '#38bdf8' : '#f59e0b'
    );
    pxRect(
      ctx,
      bulbX - 4,
      bulbY + 2,
      9,
      9,
      state.isLoadShedding ? '#e0f2fe' : '#fef08a'
    );
    pxRect(ctx, bulbX - 2, bulbY + 4, 5, 5, '#ffffff');
  } else {
    // Unlit glass bulb filament visible in the dark
    pxRect(ctx, bulbX - 7, bulbY - 1, 15, 15, '#090d16');
    pxRect(ctx, bulbX - 6, bulbY, 13, 13, '#1e293b');
    pxRect(ctx, bulbX - 4, bulbY + 2, 9, 9, '#334155');
    pxRect(ctx, bulbX - 1, bulbY + 3, 3, 5, '#64748b');
  }

  // 5. Hanging Ripe Bananas (Shobri Kola Bunch)
  const kolaX = 34;
  const kolaY = 48;
  pxRect(ctx, kolaX + 12, 46, 3, 10, '#78350f');
  pxRect(ctx, kolaX + 9, kolaY + 6, 9, 38, '#090d16');
  pxRect(ctx, kolaX + 10, kolaY + 6, 7, 36, '#3f6212');
  for (let row = 0; row < 3; row++) {
    const ry = kolaY + 10 + row * 11;
    pxRect(ctx, kolaX - 1, ry - 1, 13, 7, '#090d16');
    pxRect(ctx, kolaX, ry, 11, 5, '#eab308');
    pxRect(ctx, kolaX + 1, ry + 1, 9, 3, '#fde047');
    pxRect(ctx, kolaX + 15, ry - 1, 13, 7, '#090d16');
    pxRect(ctx, kolaX + 16, ry, 11, 5, '#ca8a04');
    pxRect(ctx, kolaX + 17, ry + 1, 9, 3, '#facc15');
  }

  // Cozy Glowing Stall Signboard on Top Right (updates headline for Summer Iced Cha vs Winter Hot Taza Cha)
  const signX = width - 108;
  const signY = 52;
  pxRect(ctx, signX - 2, signY - 2, 78, 30, '#090d16');
  pxRect(
    ctx,
    signX,
    signY,
    74,
    26,
    state.isLoadShedding && !state.hasIpsLight
      ? '#450a0a'
      : theme.hasIcedDrinks
        ? '#0369a1'
        : '#991b1b'
  );
  pxRect(
    ctx,
    signX + 2,
    signY + 2,
    70,
    22,
    state.isLoadShedding && !state.hasIpsLight
      ? '#7f1d1d'
      : theme.hasIcedDrinks
        ? '#0284c7'
        : '#dc2626'
  );
  pxRect(ctx, signX + 4, signY + 4, 2, 2, '#fde047');
  pxRect(ctx, signX + 68, signY + 4, 2, 2, '#fde047');
  ctx.fillStyle =
    state.isLoadShedding && !state.hasIpsLight ? '#fde68a' : '#fef08a';
  ctx.font = 'bold 9px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    theme.hasIcedDrinks ? 'ICED CHA' : 'TAZA CHA',
    signX + 37,
    signY + 13
  );
  ctx.fillStyle =
    state.isLoadShedding && !state.hasIpsLight ? '#cbd5e1' : '#ffffff';
  ctx.font = 'bold 8px "Silkscreen", monospace';
  ctx.fillText('৳10 - ৳30', signX + 37, signY + 22);

  // 6. Three Customer Character Sprites (drawn before Load-Shedding lighting so they receive warm lantern shading)
  const slotCenters = [98, 225, 336];
  slotCenters.forEach((cx, idx) => {
    const customer = state.customers[idx];
    if (!customer) {
      pxRect(ctx, cx - 18, 276, 36, 7, '#090d16');
      pxRect(ctx, cx - 17, 277, 34, 5, '#334155');
      pxRect(ctx, cx - 12, 283, 4, 9, '#0f172a');
      pxRect(ctx, cx + 8, 283, 4, 9, '#0f172a');
      return;
    }

    const canServeNow = evaluateServeAttempt(state.tray, customer).success;

    if (state.selectedSlotHover === idx) {
      pxRect(ctx, cx - 46, 130, 92, 160, 'rgba(251, 191, 36, 0.12)');
    }

    drawCustomerSprite(ctx, customer, cx, 220, state.time, canServeNow, theme);
  });

  // 7. Foreground Wooden Stall Counter & Rickshaw-Art Apron
  pxRect(ctx, 6, counterY - 2, width - 12, 18, '#090d16');
  pxRect(ctx, 8, counterY, width - 16, 14, theme.counterTop);
  pxRect(ctx, 8, counterY, width - 16, 4, theme.counterLip);

  pxRect(
    ctx,
    12,
    counterY + 14,
    width - 24,
    height - (counterY + 14),
    '#3b1502'
  );
  pxRect(
    ctx,
    16,
    counterY + 18,
    width - 32,
    height - (counterY + 22),
    theme.hasBrightColors ? '#692a0b' : '#542108'
  );

  for (let mx = 22; mx < width - 28; mx += 24) {
    pxRect(ctx, mx - 1, counterY + 21, 12, 8, '#090d16');
    pxRect(ctx, mx, counterY + 22, 10, 6, theme.apronTileA);
    pxRect(ctx, mx + 11, counterY + 21, 12, 8, '#090d16');
    pxRect(ctx, mx + 12, counterY + 22, 10, 6, theme.apronTileB);
    pxRect(ctx, mx + 3, counterY + 24, 4, 2, '#fef08a');
  }

  // 8. Props on the Counter Ledge (positioned strictly in gaps so they never overlap customers)
  const jar1X = 16;
  const jar1Y = counterY - 38;
  pxRect(ctx, jar1X + 2, jar1Y - 5, 18, 6, '#090d16');
  pxRect(ctx, jar1X + 3, jar1Y - 4, 16, 5, '#dc2626');
  pxRect(ctx, jar1X, jar1Y, 22, 38, '#090d16');
  pxRect(ctx, jar1X + 1, jar1Y + 1, 20, 36, 'rgba(226, 232, 240, 0.36)');
  pxRect(ctx, jar1X + 3, jar1Y + 3, 16, 32, 'rgba(15, 23, 42, 0.48)');
  for (let by = jar1Y + 11; by < jar1Y + 31; by += 6) {
    pxRect(ctx, jar1X + 4, by, 14, 4, '#f59e0b');
    pxRect(ctx, jar1X + 5, by + 1, 12, 2, '#fde68a');
  }
  pxRect(ctx, jar1X + 3, jar1Y + 4, 2, 27, 'rgba(255, 255, 255, 0.5)');

  const jar2X = 41;
  const jar2Y = counterY - 30;
  pxRect(ctx, jar2X - 1, jar2Y - 1, 24, 31, '#090d16');
  pxRect(ctx, jar2X, jar2Y, 22, 29, 'rgba(226, 232, 240, 0.32)');
  pxRect(ctx, jar2X + 2, jar2Y + 2, 18, 25, 'rgba(15, 23, 42, 0.5)');
  pxRect(ctx, jar2X + 3, jar2Y + 17, 7, 7, '#d97706');
  pxRect(ctx, jar2X + 11, jar2Y + 17, 7, 7, '#f59e0b');
  pxRect(ctx, jar2X + 7, jar2Y + 10, 7, 7, '#fbbf24');
  pxRect(ctx, jar2X, jar2Y, 22, 3, '#b45309');

  // Summer Chilled Ice Bucket (বরফের পাত্র) in Gap 1 when not in Load-Shedding
  if (theme.hasIcedDrinks && !state.isLoadShedding) {
    const iceX = 135;
    const iceY = counterY - 20;
    pxRect(ctx, iceX - 1, iceY - 1, 18, 21, '#090d16');
    pxRect(ctx, iceX, iceY + 3, 16, 16, '#0284c7');
    pxRect(ctx, iceX + 2, iceY + 4, 12, 13, '#38bdf8');
    // Sparkling ice cubes heaped at top of bucket
    pxRect(ctx, iceX + 1, iceY, 5, 4, '#e0f2fe');
    pxRect(ctx, iceX + 6, iceY - 1, 5, 4, '#ffffff');
    pxRect(ctx, iceX + 11, iceY, 4, 4, '#bae6fd');
  }

  // Condensed Milk Tin & Lime Tray in Gap 1 (between Customer 0 at 98 and Customer 1 at 225)
  pxRect(ctx, 155, counterY - 22, 16, 22, '#090d16');
  pxRect(ctx, 156, counterY - 21, 14, 20, '#e2e8f0');
  pxRect(ctx, 156, counterY - 15, 14, 8, '#0284c7');
  pxRect(ctx, 158, counterY - 13, 10, 4, '#fef9c3');

  pxRect(ctx, 173, counterY - 10, 18, 10, '#090d16');
  pxRect(ctx, 174, counterY - 9, 16, 8, '#78350f');
  pxRect(ctx, 176, counterY - 14, 5, 6, '#65a30d');
  pxRect(ctx, 182, counterY - 15, 5, 6, '#84cc16');

  const trayX = 194;
  const trayY = counterY - 14;
  pxRect(ctx, trayX - 1, trayY + 6, 58, 9, '#090d16');
  pxRect(ctx, trayX, trayY + 7, 56, 7, '#78350f');
  pxRect(ctx, trayX + 3, trayY + 6, 50, 3, '#fbbf24');

  if (state.tray.cupIngredients.length > 0) {
    const cx = trayX + 4;
    const cy = trayY - 12;
    const matched = resolveCupRecipe(state.tray.cupIngredients);
    if (matched) {
      drawMenuItemIcon(ctx, matched, cx, cy, state.time, theme.season);
    } else {
      pxRect(ctx, cx + 3, cy + 3, 14, 13, '#090d16');
      pxRect(
        ctx,
        cx + 4,
        cy + 4,
        12,
        11,
        theme.hasIcedDrinks ? '#e0f2fe' : '#cbd5e1'
      );
      const hasTea = state.tray.cupIngredients.includes('tea_base');
      const hasMilk = state.tray.cupIngredients.includes('milk');
      pxRect(
        ctx,
        cx + 5,
        cy + 7,
        10,
        7,
        hasMilk ? '#fde047' : hasTea ? '#9a3412' : '#475569'
      );
      if (theme.hasIcedDrinks && hasTea) {
        pxRect(ctx, cx + 6, cy + 6, 3, 3, '#ffffff');
        pxRect(ctx, cx + 10, cy + 7, 3, 3, '#bae6fd');
      } else if (theme.hasLightSteam && hasTea) {
        const wisp = Math.round(Math.sin(state.time * 6) * 1.5);
        pxRect(ctx, cx + 8 + wisp, cy, 2, 2, 'rgba(255,255,255,0.7)');
        pxRect(ctx, cx + 11 - wisp, cy - 2, 2, 2, 'rgba(224,242,254,0.5)');
      }
    }
  }

  state.tray.snacks.forEach((snackId, sIdx) => {
    drawMenuItemIcon(
      ctx,
      snackId,
      trayX + 22 + sIdx * 17,
      trayY - 12,
      state.time,
      theme.season
    );
  });

  drawBrassKettle(
    ctx,
    state.kettle1,
    368,
    counterY - 42,
    state.time,
    'KETTLE 1',
    theme
  );
  if (state.kettle2) {
    drawBrassKettle(
      ctx,
      state.kettle2,
      254,
      counterY - 42,
      state.time,
      'KETTLE 2',
      theme
    );
  }

  // 9. Monsoon Rain (Brishti)
  if (state.isRainy) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
    for (let i = 0; i < 42; i++) {
      const rx = Math.round(((i * 47 + state.time * 190) % (width - 60)) + 30);
      const ry = Math.round(((i * 73 + state.time * 360) % 220) + 56);
      ctx.fillRect(rx, ry, 2, 9);
    }
  }

  // 10. Rich Load-Shedding Scene: Hanging & Counter Hurricane Lanterns (হারিকেন), Flickering Wax Candle (মোমবাতি) & Warm Lantern Overlay
  if (state.isLoadShedding) {
    // Deep twilight blackout veil over the background & stall
    ctx.fillStyle = state.hasIpsLight
      ? 'rgba(5, 9, 20, 0.44)'
      : 'rgba(4, 7, 16, 0.58)';
    ctx.fillRect(0, 0, width, height);

    const flicker1 =
      Math.sin(state.time * 13) * 3.5 + Math.cos(state.time * 23) * 1.8;
    const flicker2 =
      Math.cos(state.time * 15) * 3.0 + Math.sin(state.time * 19) * 1.6;
    const sway = Math.round(Math.sin(state.time * 2.4) * 2);

    // A0. Hanging Brass Hurricane Lantern suspended from the roof beam in Gap 1 (x=160, y=50..72)
    const hangX = 156 + sway;
    const hangY = 52;
    pxRect(ctx, 162, 46, 2, 7, '#090d16'); // chain from beam
    pxRect(ctx, hangX + 4, hangY - 2, 8, 3, '#b45309');
    pxRect(ctx, hangX + 2, hangY + 1, 12, 3, '#d97706');
    pxRect(ctx, hangX + 1, hangY + 4, 14, 13, '#090d16');
    pxRect(ctx, hangX + 3, hangY + 4, 10, 13, 'rgba(251, 191, 36, 0.45)');
    const hangFlameH = Math.round(4 + (flicker2 > 0 ? 2 : 0));
    pxRect(ctx, hangX + 6, hangY + 15 - hangFlameH, 4, hangFlameH, '#f97316');
    pxRect(
      ctx,
      hangX + 7,
      hangY + 16 - hangFlameH,
      2,
      Math.max(2, hangFlameH - 1),
      '#fef08a'
    );
    pxRect(ctx, hangX + 2, hangY + 17, 12, 5, '#b45309');
    pxRect(ctx, hangX + 3, hangY + 18, 10, 3, '#f59e0b');

    // A1. Pixel-Art Bangladeshi Kerosene Hurricane Lantern (হারিকেন) in Gap 1 (x=130..148)
    const lanX = 130;
    const lanY = counterY - 32;
    pxRect(ctx, lanX + 6, lanY - 4, 8, 3, '#090d16');
    pxRect(ctx, lanX + 7, lanY - 3, 6, 2, '#b45309');
    pxRect(ctx, lanX + 3, lanY - 1, 14, 4, '#090d16');
    pxRect(ctx, lanX + 4, lanY, 12, 3, '#d97706');
    pxRect(ctx, lanX + 1, lanY + 3, 18, 21, '#090d16');
    pxRect(ctx, lanX + 2, lanY + 4, 2, 19, '#78350f');
    pxRect(ctx, lanX + 16, lanY + 4, 2, 19, '#78350f');
    pxRect(ctx, lanX + 4, lanY + 3, 12, 19, 'rgba(251, 191, 36, 0.42)');
    pxRect(ctx, lanX + 5, lanY + 5, 10, 15, 'rgba(254, 240, 138, 0.55)');
    const flameH = Math.round(7 + (flicker1 > 0 ? 2 : 0));
    pxRect(ctx, lanX + 7, lanY + 18 - flameH, 6, flameH, '#ea580c');
    pxRect(ctx, lanX + 8, lanY + 19 - flameH, 4, flameH - 1, '#fbbf24');
    pxRect(
      ctx,
      lanX + 9,
      lanY + 20 - flameH,
      2,
      Math.max(2, flameH - 3),
      '#ffffff'
    );
    pxRect(ctx, lanX + 2, lanY + 22, 16, 10, '#090d16');
    pxRect(ctx, lanX + 3, lanY + 23, 14, 8, '#b45309');
    pxRect(ctx, lanX + 4, lanY + 24, 12, 5, '#d97706');
    pxRect(ctx, lanX + 6, lanY + 25, 5, 2, '#fde047');

    // B. Melting Wax Candle (মোমবাতি) in Clay Saucer positioned in open counter gap (never overlapping Customer 2 or Kettle 2)
    const canX = state.kettle2 ? 68 : 276;
    const canY = counterY - 22;
    pxRect(ctx, canX - 2, canY + 17, 18, 5, '#090d16');
    pxRect(ctx, canX - 1, canY + 18, 16, 3, '#9a3412');
    pxRect(ctx, canX + 2, canY + 5, 10, 13, '#090d16');
    pxRect(ctx, canX + 3, canY + 6, 8, 12, '#fef9c3');
    pxRect(ctx, canX + 8, canY + 6, 3, 12, '#fde047');
    pxRect(ctx, canX + 3, canY + 8, 2, 5, '#ffffff');
    const cShift = Math.round(Math.sin(state.time * 14) * 1);
    pxRect(ctx, canX + 6, canY + 3, 2, 3, '#1e293b');
    pxRect(ctx, canX + 4 + cShift, canY - 5, 6, 8, '#f97316');
    pxRect(ctx, canX + 5 + cShift, canY - 4, 4, 6, '#fde047');
    pxRect(ctx, canX + 6 + cShift, canY - 2, 2, 3, '#ffffff');

    // C. Flickering Multi-Layered Radial Golden Lantern & Candle Light Overlay + Vignette
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // 0. Hanging Roof Hurricane Lantern Warm Cone Overlay
    const hangGrad = ctx.createRadialGradient(
      hangX + 8,
      hangY + 10,
      3,
      hangX + 8,
      hangY + 10,
      115 + flicker2
    );
    hangGrad.addColorStop(0, 'rgba(254, 240, 138, 0.44)');
    hangGrad.addColorStop(0.32, 'rgba(251, 191, 36, 0.22)');
    hangGrad.addColorStop(0.7, 'rgba(217, 119, 6, 0.08)');
    hangGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = hangGrad;
    ctx.fillRect(0, 35, width, 240);

    // 1. Counter Hurricane Lantern Warm Amber Glow Pool
    const lanGrad = ctx.createRadialGradient(
      lanX + 10,
      lanY + 12,
      4,
      lanX + 10,
      lanY + 12,
      155 + flicker1
    );
    lanGrad.addColorStop(0, 'rgba(254, 240, 138, 0.58)');
    lanGrad.addColorStop(0.28, 'rgba(251, 191, 36, 0.32)');
    lanGrad.addColorStop(0.65, 'rgba(217, 119, 6, 0.13)');
    lanGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = lanGrad;
    ctx.fillRect(0, 45, width, height - 45);

    // 2. Wax Candle Warm Golden Glow Pool illuminating Counter & Customers
    const canGrad = ctx.createRadialGradient(
      canX + 7,
      canY,
      3,
      canX + 7,
      canY,
      145 + flicker2
    );
    canGrad.addColorStop(0, 'rgba(254, 249, 195, 0.56)');
    canGrad.addColorStop(0.3, 'rgba(251, 191, 36, 0.28)');
    canGrad.addColorStop(0.68, 'rgba(234, 88, 12, 0.11)');
    canGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = canGrad;
    ctx.fillRect(0, 50, width, height - 50);

    // 3. Stove Burner Flame Glow under Kettle 1
    if (
      state.kettle1.status === 'brewing' ||
      state.kettle1.status === 'ready'
    ) {
      const stoveGrad = ctx.createRadialGradient(
        394,
        counterY - 6,
        3,
        394,
        counterY - 6,
        75
      );
      stoveGrad.addColorStop(0, 'rgba(251, 146, 60, 0.35)');
      stoveGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.12)');
      stoveGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = stoveGrad;
      ctx.fillRect(310, counterY - 85, 135, 110);
    }

    ctx.restore();

    // D. Warm Flickering Amber Border Vignette around the Stall Frame during Load-Shedding
    const borderAlpha = 0.22 + Math.sin(state.time * 9) * 0.05;
    ctx.strokeStyle = `rgba(245, 158, 11, ${borderAlpha.toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, width - 4, height - 4);
  }

  // 10b. Customer Order Bubbles, Single Active Bangla Bubble-Chat & Departure Reactions
  // Choose at most 1 customer slot to display a Bangla chat bubble at a time so adjacent bubbles never collide
  const activeIndices = [0, 1, 2].filter((i) => state.customers[i] !== null);
  let activeChatSlot: number | null = null;
  if (activeIndices.length > 0 && state.floatingTexts.length === 0) {
    const readySlot = activeIndices.find((i) => {
      const c = state.customers[i];
      return c !== null && evaluateServeAttempt(state.tray, c).success;
    });
    const urgentSlot = activeIndices.find((i) => {
      const c = state.customers[i];
      return c !== null && c.patience / Math.max(1, c.maxPatience) <= 0.3;
    });
    if (readySlot !== undefined) {
      activeChatSlot = readySlot;
    } else if (urgentSlot !== undefined) {
      activeChatSlot = urgentSlot;
    } else {
      const turnIdx = Math.floor(state.time / 3.6) % activeIndices.length;
      activeChatSlot = activeIndices[turnIdx];
    }
  }

  slotCenters.forEach((cx, idx) => {
    const customer = state.customers[idx];
    if (!customer) return;
    const canServeNow = evaluateServeAttempt(state.tray, customer).success;
    drawCustomerOrderBubble(
      ctx,
      customer,
      cx,
      134,
      state.time,
      canServeNow,
      theme
    );
    if (activeChatSlot === idx) {
      drawCustomerBanglaChatBubble(
        ctx,
        customer,
        cx,
        106,
        idx,
        state,
        canServeNow,
        theme
      );
    }
  });

  state.departReactions.forEach((dr) => {
    const cx = slotCenters[dr.slotIndex] || 225;
    const progress = Math.min(1, dr.age / dr.duration);
    const ry = Math.round(188 - progress * 24);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * 0.85);
    pxRect(ctx, cx - 14, ry - 14, 28, 28, '#090d16');
    pxRect(
      ctx,
      cx - 12,
      ry - 12,
      24,
      24,
      dr.type === 'happy' ? '#10b981' : '#ef4444'
    );
    pxRect(ctx, cx - 6, ry - 5, 4, 4, '#090d16');
    pxRect(ctx, cx + 2, ry - 5, 4, 4, '#090d16');
    if (dr.type === 'happy') {
      pxRect(ctx, cx - 6, ry + 3, 12, 3, '#090d16');
      pxRect(ctx, cx - 4, ry + 3, 8, 2, '#fef08a');
    } else {
      pxRect(ctx, cx - 5, ry + 4, 10, 3, '#090d16');
    }
    ctx.restore();
  });

  // 10c. Seasonal Badge on Left Tin Roof Fascia (x=10..112, y=18) + Optional Load-Shedding Banner at Center (x=127..323, y=18)
  const seasonBadgeX = 10;
  const seasonBadgeY = 18;
  const seasonBadgeW = 104;
  pxRect(ctx, seasonBadgeX - 2, seasonBadgeY - 2, seasonBadgeW + 4, 20, '#090d16');
  pxRect(
    ctx,
    seasonBadgeX - 1,
    seasonBadgeY - 1,
    seasonBadgeW + 2,
    18,
    theme.season === 'Summer' ? '#fbbf24' : '#38bdf8'
  );
  pxRect(
    ctx,
    seasonBadgeX,
    seasonBadgeY,
    seasonBadgeW,
    16,
    theme.season === 'Summer' ? '#78350f' : '#0f172a'
  );
  ctx.fillStyle = theme.season === 'Summer' ? '#fef08a' : '#bae6fd';
  ctx.font = 'bold 8px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    theme.season === 'Summer'
      ? `☀ SUMMER · D${theme.dayInCycle}/7`
      : `❄ WINTER · D${theme.dayInCycle}/7`,
    seasonBadgeX + Math.round(seasonBadgeW / 2),
    seasonBadgeY + 11
  );

  if (state.isLoadShedding) {
    const badgeW = state.hasIpsLight ? 186 : 196;
    const badgeX = Math.round(width / 2 - badgeW / 2) + 22;
    const badgeY = 18;
    pxRect(ctx, badgeX - 2, badgeY - 2, badgeW + 4, 20, '#090d16');
    pxRect(
      ctx,
      badgeX - 1,
      badgeY - 1,
      badgeW + 2,
      18,
      state.hasIpsLight ? '#38bdf8' : '#f59e0b'
    );
    pxRect(
      ctx,
      badgeX,
      badgeY,
      badgeW,
      16,
      state.hasIpsLight ? '#0c4a6e' : '#2a1205'
    );
    ctx.fillStyle = state.hasIpsLight ? '#e0f2fe' : '#fde047';
    ctx.font = 'bold 8px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      state.hasIpsLight
        ? '⚡ LOAD-SHEDDING · IPS LED ON'
        : '⚡ LOAD-SHEDDING · হারিকেনের আলো',
      badgeX + Math.round(badgeW / 2),
      badgeY + 11
    );
  }

  // 11. Celebratory Sparkle Burst Particles on Serve
  state.sparkles.forEach((sp) => {
    const alpha = Math.max(0, 1 - sp.age / sp.duration);
    ctx.save();
    ctx.globalAlpha = alpha;
    pxRect(ctx, sp.x, sp.y, sp.size, sp.size, sp.color);
    ctx.restore();
  });

  // 12. Floating "+৳20", "TIP +৳5!", and Bangla Praise ("দারুণ চা!") Pixel Feedback
  state.floatingTexts.forEach((ft) => {
    const progress = Math.min(1, ft.age / ft.duration);
    const fy = Math.round(ft.y - progress * 38);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * 0.88);
    ctx.font = 'bold 14px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090d16';
    ctx.fillText(ft.text, Math.round(ft.x) + 2, fy + 2);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), fy);

    if (ft.subText) {
      ctx.font = 'bold 9px "Silkscreen", monospace';
      ctx.fillStyle = '#090d16';
      ctx.fillText(ft.subText, Math.round(ft.x) + 1, fy + 14);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(ft.subText, Math.round(ft.x), fy + 13);
    }

    if (ft.praiseText) {
      ctx.font = 'bold 10px "Silkscreen", sans-serif';
      ctx.fillStyle = '#090d16';
      ctx.fillText(ft.praiseText, Math.round(ft.x) + 1, fy - 15);
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(ft.praiseText, Math.round(ft.x), fy - 16);
    }
    ctx.restore();
  });

  ctx.restore();
}

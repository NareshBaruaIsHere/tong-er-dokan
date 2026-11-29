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

// Helper to draw a detailed 20x20 pixel-art icon for an order item
export function drawMenuItemIcon(
  ctx: CanvasRenderingContext2D,
  itemId: MenuItemId,
  x: number,
  y: number,
  time: number = 0
) {
  const rx = Math.round(x);
  const ry = Math.round(y);

  if (
    itemId === 'lal_cha' ||
    itemId === 'dudh_cha' ||
    itemId === 'lebu_cha' ||
    itemId === 'malai_cha'
  ) {
    // Saucer base & dark pixel outline
    pxRect(ctx, rx + 2, ry + 15, 16, 3, '#090d16');
    pxRect(ctx, rx + 3, ry + 15, 14, 2, '#94a3b8');

    // Glass cup dark outline
    pxRect(ctx, rx + 3, ry + 3, 14, 13, '#090d16');
    // Glass walls
    pxRect(ctx, rx + 4, ry + 4, 12, 11, '#cbd5e1');
    pxRect(ctx, rx + 5, ry + 4, 10, 10, '#1e293b');

    let teaMain = '#c2410c'; // Lal Cha amber-crimson
    let teaShade = '#9a3412';
    let frothColor = '#fb923c';

    if (itemId === 'dudh_cha') {
      teaMain = '#eab308'; // Creamy golden milk tea
      teaShade = '#ca8a04';
      frothColor = '#fef9c3';
    } else if (itemId === 'lebu_cha') {
      teaMain = '#d97706'; // Bright citrus amber
      teaShade = '#b45309';
      frothColor = '#fde047';
    } else if (itemId === 'malai_cha') {
      teaMain = '#facc15'; // Rich malai cream tea
      teaShade = '#eab308';
      frothColor = '#ffffff';
    }

    // Tea liquid fill & right-side shading
    pxRect(ctx, rx + 5, ry + 6, 10, 8, teaMain);
    pxRect(ctx, rx + 12, ry + 6, 3, 8, teaShade);
    // Froth/rim top
    pxRect(ctx, rx + 5, ry + 5, 10, 2, frothColor);
    // Glass vertical specular highlight
    pxRect(ctx, rx + 6, ry + 6, 2, 7, 'rgba(255,255,255,0.48)');

    // Rising tiny steam wisp above hot tea
    if (time > 0) {
      const wispShift = Math.round(Math.sin(time * 6 + rx) * 1.5);
      pxRect(ctx, rx + 8 + wispShift, ry + 1, 2, 2, 'rgba(255,255,255,0.6)');
      pxRect(ctx, rx + 11 - wispShift, ry, 2, 2, 'rgba(255,255,255,0.45)');
    }

    // Specific garnish badge
    if (itemId === 'lebu_cha') {
      pxRect(ctx, rx + 13, ry + 1, 5, 5, '#15803d');
      pxRect(ctx, rx + 14, ry + 2, 3, 3, '#84cc16');
      pxRect(ctx, rx + 15, ry + 3, 1, 1, '#fef08a');
    } else if (itemId === 'dudh_cha') {
      pxRect(ctx, rx + 8, ry + 9, 4, 2, '#fffbeb');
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
 * Draws a rich, shaded pixel-art Bangladeshi customer character sprite with unique outfits:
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
  canServeNow: boolean
) {
  const patienceRatio = customer.patience / Math.max(1, customer.maxPatience);
  const isImpatient = patienceRatio <= 0.25;
  const isPartiallyServed = customer.fulfilledItems.some(Boolean);

  const bobSpeed = isImpatient ? 10 : canServeNow ? 7.5 : 3.5;
  const bobAmp = isImpatient ? 1.5 : 2;
  const bobOffset = Math.round(
    Math.sin(time * bobSpeed + customer.bobPhase) * bobAmp
  );
  const x = Math.round(centerX - 24);
  const y = Math.round(baseY + bobOffset);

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
  pxRect(ctx, x + 9, y + 1, 30, 29, '#090d16');
  pxRect(ctx, x + 4, y + 30, 40, 42, '#090d16');

  const isBlinking = Math.sin(time * 1.7 + customer.bobPhase) > 0.96;

  if (customer.archetype === 'office_commuter') {
    // Office Boro Bhai: Parted dark hair, spectacles, sky-blue collared shirt, crimson tie & leather briefcase strap/corner
    pxRect(ctx, x + 11, y + 3, 26, 8, '#0f172a');
    pxRect(ctx, x + 10, y + 7, 4, 9, '#0f172a');
    pxRect(ctx, x + 34, y + 7, 4, 9, '#0f172a');
    pxRect(ctx, x + 15, y + 4, 8, 2, '#334155');

    // Face
    pxRect(ctx, x + 12, y + 10, 24, 18, '#d29052');
    pxRect(ctx, x + 31, y + 10, 5, 18, '#b07238');
    pxRect(ctx, x + 10, y + 15, 2, 5, '#b07238');
    pxRect(ctx, x + 36, y + 15, 2, 5, '#b07238');

    // Spectacles
    pxRect(ctx, x + 13, y + 14, 9, 6, '#1e293b');
    pxRect(ctx, x + 26, y + 14, 9, 6, '#1e293b');
    pxRect(ctx, x + 22, y + 16, 4, 2, '#1e293b');
    if (!isBlinking) {
      pxRect(ctx, x + 15, y + 15, 5, 4, '#e0f2fe');
      pxRect(ctx, x + 28, y + 15, 5, 4, '#e0f2fe');
      pxRect(ctx, x + 17, y + 16, 2, 2, '#090d16');
      pxRect(ctx, x + 30, y + 16, 2, 2, '#090d16');
    } else {
      pxRect(ctx, x + 15, y + 17, 5, 2, '#94a3b8');
      pxRect(ctx, x + 28, y + 17, 5, 2, '#94a3b8');
    }

    if (isImpatient) {
      pxRect(ctx, x + 14, y + 12, 7, 2, '#090d16');
      pxRect(ctx, x + 27, y + 12, 7, 2, '#090d16');
      pxRect(ctx, x + 20, y + 24, 8, 2, '#7f1d1d');
    } else if (isPartiallyServed || canServeNow) {
      pxRect(ctx, x + 19, y + 23, 10, 3, '#7c2d12');
      pxRect(ctx, x + 21, y + 23, 6, 2, '#ffffff');
    } else {
      pxRect(ctx, x + 19, y + 22, 10, 2, '#1e293b');
      pxRect(ctx, x + 21, y + 24, 6, 1, '#7c2d12');
    }

    // Neck
    pxRect(ctx, x + 19, y + 28, 10, 4, '#a16207');
    // Sky-Blue Formal Shirt
    pxRect(ctx, x + 6, y + 32, 36, 38, '#0284c7');
    pxRect(ctx, x + 9, y + 32, 28, 38, '#38bdf8');
    // White Collar & Crimson Tie
    pxRect(ctx, x + 16, y + 32, 16, 5, '#f8fafc');
    pxRect(ctx, x + 22, y + 35, 4, 24, '#be123c');
    pxRect(ctx, x + 23, y + 35, 2, 22, '#f43f5e');
    // Leather Briefcase held on left side
    pxRect(ctx, x + 5, y + 52, 14, 16, '#451a03');
    pxRect(ctx, x + 6, y + 53, 12, 14, '#78350f');
    pxRect(ctx, x + 10, y + 50, 4, 3, '#fbbf24'); // Brass briefcase clasp
  } else if (customer.archetype === 'uni_student') {
    // Varsity Student: Fluffy wavy hair, ochre/mustard panjabi, backpack straps
    pxRect(ctx, x + 10, y + 2, 28, 10, '#18181b');
    pxRect(ctx, x + 8, y + 5, 32, 6, '#18181b');
    pxRect(ctx, x + 14, y + 3, 10, 2, '#3f3f46');

    pxRect(ctx, x + 13, y + 11, 22, 17, '#e0a36e');
    pxRect(ctx, x + 31, y + 11, 4, 17, '#c2834d');

    if (!isBlinking) {
      pxRect(ctx, x + 16, y + 16, 4, 4, '#090d16');
      pxRect(ctx, x + 28, y + 16, 4, 4, '#090d16');
      pxRect(ctx, x + 16, y + 16, 2, 2, '#ffffff');
      pxRect(ctx, x + 28, y + 16, 2, 2, '#ffffff');
    } else {
      pxRect(ctx, x + 16, y + 18, 4, 1, '#090d16');
      pxRect(ctx, x + 28, y + 18, 4, 1, '#090d16');
    }

    if (isImpatient) {
      pxRect(ctx, x + 15, y + 13, 6, 2, '#090d16');
      pxRect(ctx, x + 27, y + 13, 6, 2, '#090d16');
      pxRect(ctx, x + 20, y + 24, 8, 2, '#7f1d1d');
    } else {
      pxRect(ctx, x + 20, y + 23, 8, 2, '#7c2d12');
      if (canServeNow || isPartiallyServed) {
        pxRect(ctx, x + 21, y + 23, 6, 2, '#fef08a');
      }
    }

    pxRect(ctx, x + 19, y + 28, 10, 4, '#b47b48');
    // Backpack behind shoulders
    pxRect(ctx, x + 3, y + 28, 42, 34, '#334155');
    // Mustard/Amber Kurta
    pxRect(ctx, x + 7, y + 32, 34, 38, '#d97706');
    pxRect(ctx, x + 10, y + 32, 27, 38, '#f59e0b');
    pxRect(ctx, x + 22, y + 33, 4, 12, '#78350f');
    // Backpack Straps
    pxRect(ctx, x + 10, y + 32, 5, 36, '#1e293b');
    pxRect(ctx, x + 33, y + 32, 5, 36, '#1e293b');
  } else {
    // Rickshaw Mama: Checkered gamcha around neck & headband, weathered warm skin, emerald fatua
    pxRect(ctx, x + 12, y + 4, 24, 8, '#1c1917');
    pxRect(ctx, x + 11, y + 8, 26, 3, '#dc2626');
    pxRect(ctx, x + 15, y + 8, 4, 3, '#fef2f2');
    pxRect(ctx, x + 27, y + 8, 4, 3, '#fef2f2');

    pxRect(ctx, x + 12, y + 11, 24, 17, '#9c6230');
    pxRect(ctx, x + 31, y + 11, 5, 17, '#7c4a20');

    pxRect(ctx, x + 15, y + 14, 6, 2, '#1c1917');
    pxRect(ctx, x + 27, y + 14, 6, 2, '#1c1917');
    if (!isBlinking) {
      pxRect(ctx, x + 16, y + 16, 4, 4, '#090d16');
      pxRect(ctx, x + 28, y + 16, 4, 4, '#090d16');
      pxRect(ctx, x + 16, y + 16, 2, 2, '#ffffff');
      pxRect(ctx, x + 28, y + 16, 2, 2, '#ffffff');
    }

    pxRect(ctx, x + 13, y + 21, 22, 7, '#292524');
    pxRect(ctx, x + 19, y + 23, 10, 2, isImpatient ? '#ef4444' : '#f8fafc');

    pxRect(ctx, x + 19, y + 28, 10, 4, '#713f12');
    // Teal-Green Fatua Shirt
    pxRect(ctx, x + 6, y + 32, 36, 38, '#115e59');
    pxRect(ctx, x + 10, y + 32, 27, 38, '#0d9488');
    // Red-and-White Checkered Gamcha draped around neck & both shoulders
    pxRect(ctx, x + 14, y + 30, 20, 6, '#dc2626');
    pxRect(ctx, x + 8, y + 31, 11, 36, '#dc2626');
    pxRect(ctx, x + 29, y + 31, 9, 28, '#dc2626');
    for (let gy = 34; gy < 65; gy += 7) {
      pxRect(ctx, x + 9, gy, 9, 3, '#fef2f2');
      if (gy < 56) pxRect(ctx, x + 30, gy, 7, 3, '#fef2f2');
    }
  }

  if (isImpatient && Math.floor(time * 6) % 2 === 0) {
    pxRect(ctx, x + 38, y + 8, 4, 6, '#ef4444');
    pxRect(ctx, x + 39, y + 9, 2, 2, '#fecaca');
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
  canServeNow: boolean
) {
  const itemCount = customer.requestedItems.length;
  const bubbleW = itemCount === 1 ? 86 : 122;
  const bubbleH = 58;
  const bx = Math.round(centerX - bubbleW / 2);
  const by = Math.round(topY);

  const outerBorder = canServeNow
    ? Math.floor(time * 8) % 2 === 0
      ? '#10b981'
      : '#34d399'
    : '#090d16';
  pxRect(ctx, bx - 3, by - 3, bubbleW + 6, bubbleH + 6, '#090d16');
  pxRect(ctx, bx - 2, by - 2, bubbleW + 4, bubbleH + 4, outerBorder);

  pxRect(ctx, bx, by, bubbleW, bubbleH, canServeNow ? '#ecfdf5' : '#fffbeb');
  pxRect(
    ctx,
    bx,
    by + bubbleH - 4,
    bubbleW,
    4,
    canServeNow ? '#a7f3d0' : '#fde68a'
  );

  // Speech bubble pointer triangle
  pxRect(ctx, centerX - 6, by + bubbleH, 12, 4, '#090d16');
  pxRect(
    ctx,
    centerX - 4,
    by + bubbleH,
    8,
    4,
    canServeNow ? '#a7f3d0' : '#fde68a'
  );
  pxRect(ctx, centerX - 2, by + bubbleH + 4, 4, 3, '#090d16');

  const slotW = Math.floor(bubbleW / itemCount);
  customer.requestedItems.forEach((itemId, idx) => {
    const ix = bx + idx * slotW + Math.floor((slotW - 20) / 2);
    const iy = by + 4;
    const isDone = customer.fulfilledItems[idx];

    drawMenuItemIcon(ctx, itemId, ix, iy, time);

    if (itemCount === 2 && idx === 0) {
      pxRect(ctx, bx + slotW - 3, by + 13, 6, 2, '#94a3b8');
      pxRect(ctx, bx + slotW - 1, by + 11, 2, 6, '#94a3b8');
    }

    ctx.fillStyle = isDone ? '#15803d' : '#0f172a';
    ctx.font = 'bold 9px "Silkscreen", monospace';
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
    ctx.fillText(shortText, bx + idx * slotW + Math.floor(slotW / 2), by + 35);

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
  const barY = by + 43;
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
 * Draws the steaming brass tea kettle on the stove burner with rising steam particles
 * and an audio-visual warning pulse right before it overboils.
 */
function drawBrassKettle(
  ctx: CanvasRenderingContext2D,
  kettle: KettleState,
  x: number,
  y: number,
  time: number,
  label: string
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
    for (let p = 0; p < 4; p++) {
      const cycle = (time * 1.6 + p * 0.25) % 1;
      const sx = kx + 48 + Math.sin(time * 5 + p * 2) * 4 + cycle * 6;
      const sy = ky + 10 - cycle * 26;
      const sz = Math.round(3 + cycle * 4);
      ctx.fillStyle = isSmoke
        ? `rgba(82, 82, 91, ${(1 - cycle) * 0.85})`
        : `rgba(255, 255, 255, ${(1 - cycle) * 0.75})`;
      ctx.fillRect(Math.round(sx), Math.round(sy), sz, sz);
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

  // 1. Deep Dhaka Night Sky & Atmospheric Street Depth
  pxRect(ctx, 0, 0, width, height, '#070b14');
  pxRect(ctx, 14, 48, width - 28, 250, '#1f1209');

  pxRect(ctx, 28, 54, width - 56, 95, '#0b1324');
  pxRect(ctx, 28, 149, width - 56, 85, '#111c33');
  pxRect(ctx, 28, 234, width - 56, 60, '#17233b');

  if (!state.isRainy) {
    pxRect(ctx, 376, 68, 12, 12, '#fef08a');
    pxRect(ctx, 372, 66, 10, 10, '#0b1324');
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
    { x: 30, y: 96, w: 58, h: 145, color: '#0f172a' },
    { x: 92, y: 118, w: 52, h: 125, color: '#131d33' },
    { x: 148, y: 104, w: 62, h: 138, color: '#0f172a' },
    { x: 252, y: 112, w: 58, h: 130, color: '#131d33' },
    { x: 314, y: 92, w: 56, h: 150, color: '#0f172a' },
    { x: 374, y: 108, w: 46, h: 135, color: '#131d33' },
  ];
  skyline.forEach((b, bIdx) => {
    pxRect(ctx, b.x, b.y, b.w, b.h, b.color);
    pxRect(ctx, b.x + 10, b.y - 7, 14, 7, b.color);
    if (!state.isLoadShedding) {
      for (let wy = b.y + 10; wy < b.y + b.h - 48; wy += 16) {
        for (let wx = b.x + 8; wx < b.x + b.w - 12; wx += 14) {
          if ((wx * 3 + wy + bIdx) % 4 !== 0) {
            pxRect(ctx, wx, wy, 6, 8, '#78350f');
            pxRect(ctx, wx + 1, wy + 1, 4, 6, '#fbbf24');
          }
        }
      }
    }
  });

  pxRect(ctx, 200, 142, 56, 38, '#0c1f1c');
  pxRect(ctx, 192, 152, 72, 28, '#091917');
  pxRect(ctx, 28, 224, width - 56, 6, '#1e293b');

  if (!state.isLoadShedding) {
    pxRect(ctx, 134, 178, 3, 46, '#334155');
    pxRect(ctx, 131, 176, 9, 4, '#fbbf24');
    ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
    ctx.fillRect(116, 180, 38, 44);

    pxRect(ctx, 310, 178, 3, 46, '#334155');
    pxRect(ctx, 307, 176, 9, 4, '#fbbf24');
    ctx.fillStyle = 'rgba(251, 191, 36, 0.08)';
    ctx.fillRect(292, 180, 38, 44);
  }

  // Hanging Fairy String Lights
  pxRect(ctx, 28, 58, width - 56, 2, '#1e293b');
  const bulbLit = !state.isLoadShedding || state.hasIpsLight;
  for (let lx = 52; lx < width - 52; lx += 34) {
    const sag = Math.round(Math.sin(((lx - 52) / (width - 104)) * Math.PI) * 6);
    pxRect(ctx, lx, 58 + sag, 3, 4, '#090d16');
    if (bulbLit) {
      const fairyColor = (lx / 34) % 2 === 0 ? '#fde047' : '#2dd4bf';
      pxRect(ctx, lx - 1, 61 + sag, 5, 5, fairyColor);
    }
  }

  // Bamboo / Wooden Side Pillars
  pxRect(ctx, 10, 42, 18, 260, '#090d16');
  pxRect(ctx, 12, 42, 14, 260, '#5c3419');
  pxRect(ctx, 15, 42, 4, 260, '#7c4722');

  pxRect(ctx, width - 28, 42, 18, 260, '#090d16');
  pxRect(ctx, width - 26, 42, 14, 260, '#5c3419');
  pxRect(ctx, width - 23, 42, 4, 260, '#7c4722');

  // 3. Corrugated Tin Roof Canopy (ঢেউ টিন)
  pxRect(ctx, 2, 12, width - 4, 34, '#090d16');
  pxRect(ctx, 4, 14, width - 8, 30, '#334155');
  for (let tx = 8; tx < width - 12; tx += 18) {
    pxRect(ctx, tx, 14, 9, 30, '#475569');
    pxRect(ctx, tx + 2, 14, 3, 30, '#64748b');
    if (tx % 36 === 8) {
      pxRect(ctx, tx + 1, 26, 7, 14, '#7c2d12');
    }
  }
  for (let tx = 6; tx < width - 10; tx += 18) {
    pxRect(ctx, tx, 44, 12, 5, '#090d16');
    pxRect(ctx, tx + 2, 43, 8, 4, '#475569');
  }

  // 4. Center Hanging Warm Yellow Tungsten Bulb
  const bulbX = Math.round(width / 2);
  const bulbY = 66;
  pxRect(ctx, bulbX - 1, 46, 3, 14, '#090d16');
  pxRect(ctx, bulbX - 5, 58, 11, 5, '#b45309');

  if (bulbLit) {
    const pulse = Math.sin(state.time * 4) * 3;
    ctx.fillStyle = state.isLoadShedding
      ? 'rgba(56, 189, 248, 0.07)'
      : 'rgba(251, 191, 36, 0.08)';
    ctx.fillRect(bulbX - 135, bulbY - 14, 270, 190 + pulse);
    ctx.fillStyle = state.isLoadShedding
      ? 'rgba(56, 189, 248, 0.13)'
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
    pxRect(ctx, bulbX - 7, bulbY - 1, 15, 15, '#090d16');
    pxRect(ctx, bulbX - 6, bulbY, 13, 13, '#334155');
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

  // Cozy Glowing Stall Signboard on Top Right
  const signX = width - 108;
  const signY = 52;
  pxRect(ctx, signX - 2, signY - 2, 78, 30, '#090d16');
  pxRect(ctx, signX, signY, 74, 26, '#991b1b');
  pxRect(ctx, signX + 2, signY + 2, 70, 22, '#dc2626');
  pxRect(ctx, signX + 4, signY + 4, 2, 2, '#fde047');
  pxRect(ctx, signX + 68, signY + 4, 2, 2, '#fde047');
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 9px "Silkscreen", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('TAZA CHA', signX + 37, signY + 13);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8px "Silkscreen", monospace';
  ctx.fillText('৳10 - ৳30', signX + 37, signY + 22);

  // 6. Three Customer Stations
  const slotCenters = [104, 225, 344];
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

    drawCustomerSprite(ctx, customer, cx, 220, state.time, canServeNow);
    drawCustomerOrderBubble(ctx, customer, cx, 134, state.time, canServeNow);
  });

  // 6b. Brief Happy/Angry Departure Reaction Icons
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

  // 7. Foreground Wooden Stall Counter & Rickshaw-Art Apron
  pxRect(ctx, 6, counterY - 2, width - 12, 18, '#090d16');
  pxRect(ctx, 8, counterY, width - 16, 14, '#92400e');
  pxRect(ctx, 8, counterY, width - 16, 4, '#d97706');

  pxRect(ctx, 12, counterY + 14, width - 24, height - (counterY + 14), '#3b1502');
  pxRect(ctx, 16, counterY + 18, width - 32, height - (counterY + 22), '#542108');

  for (let mx = 22; mx < width - 28; mx += 24) {
    pxRect(ctx, mx - 1, counterY + 21, 12, 8, '#090d16');
    pxRect(ctx, mx, counterY + 22, 10, 6, '#0d9488');
    pxRect(ctx, mx + 11, counterY + 21, 12, 8, '#090d16');
    pxRect(ctx, mx + 12, counterY + 22, 10, 6, '#f59e0b');
    pxRect(ctx, mx + 3, counterY + 24, 4, 2, '#fef08a');
  }

  // 8. Props on the Counter Ledge
  const jar1X = 16;
  const jar1Y = counterY - 38;
  pxRect(ctx, jar1X + 2, jar1Y - 5, 22, 6, '#090d16');
  pxRect(ctx, jar1X + 3, jar1Y - 4, 20, 5, '#dc2626');
  pxRect(ctx, jar1X, jar1Y, 26, 38, '#090d16');
  pxRect(ctx, jar1X + 1, jar1Y + 1, 24, 36, 'rgba(226, 232, 240, 0.36)');
  pxRect(ctx, jar1X + 3, jar1Y + 3, 20, 32, 'rgba(15, 23, 42, 0.48)');
  for (let by = jar1Y + 11; by < jar1Y + 31; by += 6) {
    pxRect(ctx, jar1X + 5, by, 16, 4, '#f59e0b');
    pxRect(ctx, jar1X + 6, by + 1, 14, 2, '#fde68a');
  }
  pxRect(ctx, jar1X + 3, jar1Y + 4, 2, 27, 'rgba(255, 255, 255, 0.5)');

  const jar2X = 44;
  const jar2Y = counterY - 30;
  pxRect(ctx, jar2X - 1, jar2Y - 1, 28, 31, '#090d16');
  pxRect(ctx, jar2X, jar2Y, 26, 29, 'rgba(226, 232, 240, 0.32)');
  pxRect(ctx, jar2X + 2, jar2Y + 2, 22, 25, 'rgba(15, 23, 42, 0.5)');
  pxRect(ctx, jar2X + 4, jar2Y + 17, 8, 7, '#d97706');
  pxRect(ctx, jar2X + 13, jar2Y + 17, 8, 7, '#f59e0b');
  pxRect(ctx, jar2X + 8, jar2Y + 10, 8, 7, '#fbbf24');
  pxRect(ctx, jar2X, jar2Y, 26, 3, '#b45309');

  pxRect(ctx, 147, counterY - 22, 18, 22, '#090d16');
  pxRect(ctx, 148, counterY - 21, 16, 20, '#e2e8f0');
  pxRect(ctx, 148, counterY - 15, 16, 8, '#0284c7');
  pxRect(ctx, 151, counterY - 13, 10, 4, '#fef9c3');

  pxRect(ctx, 166, counterY - 10, 20, 10, '#090d16');
  pxRect(ctx, 167, counterY - 9, 18, 8, '#78350f');
  pxRect(ctx, 169, counterY - 14, 6, 6, '#65a30d');
  pxRect(ctx, 176, counterY - 15, 6, 6, '#84cc16');

  const trayX = 190;
  const trayY = counterY - 14;
  pxRect(ctx, trayX - 1, trayY + 6, 76, 9, '#090d16');
  pxRect(ctx, trayX, trayY + 7, 74, 7, '#78350f');
  pxRect(ctx, trayX + 3, trayY + 6, 68, 3, '#fbbf24');

  if (state.tray.cupIngredients.length > 0) {
    const cx = trayX + 6;
    const cy = trayY - 12;
    const matched = resolveCupRecipe(state.tray.cupIngredients);
    if (matched) {
      drawMenuItemIcon(ctx, matched, cx, cy, state.time);
    } else {
      pxRect(ctx, cx + 3, cy + 3, 14, 13, '#090d16');
      pxRect(ctx, cx + 4, cy + 4, 12, 11, '#cbd5e1');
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
    }
  }

  state.tray.snacks.forEach((snackId, sIdx) => {
    drawMenuItemIcon(
      ctx,
      snackId,
      trayX + 28 + sIdx * 21,
      trayY - 12,
      state.time
    );
  });

  drawBrassKettle(
    ctx,
    state.kettle1,
    382,
    counterY - 42,
    state.time,
    'KETTLE 1'
  );
  if (state.kettle2) {
    drawBrassKettle(
      ctx,
      state.kettle2,
      274,
      counterY - 42,
      state.time,
      'KETTLE 2'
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

  // 10. Load-Shedding Cozy Lantern / Emergency Candle Glow
  if (state.isLoadShedding && !state.hasIpsLight) {
    ctx.fillStyle = 'rgba(4, 7, 15, 0.58)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.fillRect(90, counterY - 120, 270, 140);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    ctx.fillRect(150, counterY - 75, 160, 90);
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

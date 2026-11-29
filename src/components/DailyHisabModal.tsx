import React, { useState } from 'react';
import {
  ACHIEVEMENTS,
  AchievementId,
  UPGRADES,
  UpgradeId,
  formatShareScoreCard,
} from '../game/rules';

interface DailyHisabModalProps {
  day: number;
  dayTakaEarned: number;
  dayTipsEarned: number;
  customersServed: number;
  missedOrders: number;
  bestStreak: number;
  highScore: number;
  isNewHighScore: boolean;
  walletTaka: number;
  unlockedUpgrades: UpgradeId[];
  unlockedAchievements: AchievementId[];
  newlyUnlockedAchievements: AchievementId[];
  onBuyUpgrade: (upgradeId: UpgradeId, cost: number) => void;
  onOpenAchievements: () => void;
  onNextDay: () => void;
}

export const DailyHisabModal: React.FC<DailyHisabModalProps> = ({
  day,
  dayTakaEarned,
  dayTipsEarned,
  customersServed,
  missedOrders,
  bestStreak,
  highScore,
  isNewHighScore,
  walletTaka,
  unlockedUpgrades,
  unlockedAchievements,
  newlyUnlockedAchievements,
  onBuyUpgrade,
  onOpenAchievements,
  onNextDay,
}) => {
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'shared'>(
    'idle'
  );

  const handleShareScore = async () => {
    const originUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://tong-er-dokan.ai.studio';

    const shareText = formatShareScoreCard({
      day,
      dayTakaEarned,
      customersServed,
      bestStreak,
      highScore,
      url: originUrl,
    });

    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `Tong-er Dokan (টং-এর দোকান) — Day ${day}`,
          text: shareText,
          url: originUrl,
        });
        setShareStatus('shared');
        setTimeout(() => setShareStatus('idle'), 2800);
        return;
      }
    } catch {
      // Fallback to clipboard if user cancels or share fails
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        setShareStatus('copied');
        setTimeout(() => setShareStatus('idle'), 2800);
      }
    } catch {
      setShareStatus('copied');
      setTimeout(() => setShareStatus('idle'), 2800);
    }
  };

  const newBadgeDefs = ACHIEVEMENTS.filter((a) =>
    newlyUnlockedAchievements.includes(a.id)
  );

  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-between p-3.5 bg-[#090d16]/95 text-amber-50 select-none overflow-y-auto"
      data-testid="daily-hisab-screen"
    >
      {/* Header Banner */}
      <div className="pixel-panel bg-[#2a170c] border-2 border-amber-500 p-2.5 text-center">
        <div className="text-[10px] text-teal-300 tracking-widest uppercase">
          SHIFT COMPLETE · দিনের হিসাব
        </div>
        <h2 className="font-pixel-title text-sm text-amber-300 mt-1">
          DAILY HISAB (DAY {day})
        </h2>
        {isNewHighScore && (
          <p className="text-[11px] text-emerald-400 font-bold mt-1">
            ★ NEW RECORD HIGH SCORE! ★
          </p>
        )}
      </div>

      {/* Summary Ledger Stats */}
      <div className="pixel-panel bg-[#131b2e] border-2 border-slate-700 p-2.5 my-1.5 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-[#1e293b] p-2 border border-slate-700">
            <div className="text-[10px] text-slate-300 uppercase">
              TAKA EARNED
            </div>
            <div
              className="font-mono-num text-xl font-bold text-amber-400 mt-0.5"
              data-testid="summary-taka-earned"
            >
              ৳{dayTakaEarned}
            </div>
            <div className="text-[10px] text-emerald-400 font-mono-num">
              +৳{dayTipsEarned} speed tips
            </div>
          </div>

          <div className="bg-[#1e293b] p-2 border border-slate-700">
            <div className="text-[10px] text-slate-300 uppercase">
              HIGH SCORE
            </div>
            <div
              className="font-mono-num text-xl font-bold text-teal-300 mt-0.5"
              data-testid="summary-high-score"
            >
              ৳{highScore}
            </div>
            <div className="text-[10px] text-amber-200/80 font-mono-num">
              Wallet: ৳{walletTaka}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <div className="bg-[#0f172a] px-2 py-1.5 border border-slate-800 flex items-center justify-between">
            <span className="text-[10px] text-slate-300">Served</span>
            <span
              className="font-mono-num font-bold text-emerald-400 text-xs"
              data-testid="summary-customers-served"
            >
              {customersServed}
            </span>
          </div>

          <div className="bg-[#0f172a] px-2 py-1.5 border border-slate-800 flex items-center justify-between">
            <span className="text-[10px] text-slate-300">Streak</span>
            <span
              className="font-mono-num font-bold text-amber-300 text-xs"
              data-testid="summary-best-streak"
            >
              {bestStreak}x
            </span>
          </div>

          <div className="bg-[#0f172a] px-2 py-1.5 border border-slate-800 flex items-center justify-between">
            <span className="text-[10px] text-slate-300">Missed</span>
            <span
              className="font-mono-num font-bold text-rose-400 text-xs"
              data-testid="summary-missed-orders"
            >
              {missedOrders}
            </span>
          </div>
        </div>

        {/* Share Score & Badges Row */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            data-testid="share-score-btn"
            onClick={() => handleShareScore()}
            className="pixel-btn min-h-[40px] bg-teal-600 hover:bg-teal-500 border border-teal-200 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>
              {shareStatus === 'copied'
                ? 'COPIED TO CLIPBOARD!'
                : shareStatus === 'shared'
                  ? 'SHARED!'
                  : 'SHARE SCORE'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAchievements()}
            className="pixel-btn min-h-[40px] bg-[#2a170c] hover:bg-[#3b2010] border border-amber-400 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>
              BADGES ({unlockedAchievements.length}/{ACHIEVEMENTS.length})
            </span>
          </button>
        </div>
      </div>

      {/* Compact Golden Badge Banner for Newly Unlocked Achievements Earned This Shift */}
      {newBadgeDefs.length > 0 && (
        <div
          className="pixel-panel bg-[#2e1c05] border-2 border-amber-400 px-2.5 py-2 mb-1.5 flex items-center justify-between gap-2"
          data-testid="new-achievements-banner"
        >
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-bold text-amber-300 uppercase tracking-wider">
              ★ NEW BADGE UNLOCKED THIS SHIFT!
            </div>
            <div className="text-xs font-bold text-amber-100 truncate mt-0.5">
              {newBadgeDefs
                .map((b) => `${b.title} (${b.bengaliTitle})`)
                .join(' · ')}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenAchievements()}
            className="pixel-btn shrink-0 px-2 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-bold border border-amber-100 cursor-pointer"
          >
            VIEW ★
          </button>
        </div>
      )}

      {/* Stall Upgrade Shop (Between-Day Progression) */}
      <div className="pixel-panel bg-[#131b2e] border-2 border-teal-600/70 p-2.5 mb-1.5 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-700 pb-1.5 mb-2">
          <span className="text-xs font-bold text-teal-300 uppercase">
            DOKAN UPGRADES · দোকান আপগ্রেড
          </span>
          <span className="text-xs font-mono-num font-bold text-amber-300">
            ৳{walletTaka}
          </span>
        </div>

        <div className="space-y-1.5 overflow-y-auto pr-0.5">
          {UPGRADES.map((upg) => {
            const owned = unlockedUpgrades.includes(upg.id);
            const canAfford = walletTaka >= upg.cost && !owned;
            return (
              <div
                key={upg.id}
                className="flex items-center justify-between gap-2 bg-[#1e293b] p-2 border border-slate-700"
              >
                <div className="flex-1">
                  <div className="text-xs font-bold text-amber-200 leading-snug">
                    {upg.name}{' '}
                    <span className="text-[10px] text-teal-300 font-normal">
                      ({upg.bengaliTag})
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300 leading-tight mt-0.5">
                    {upg.description}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={owned || !canAfford}
                  onClick={() => {
                    if (canAfford) onBuyUpgrade(upg.id, upg.cost);
                  }}
                  className={`pixel-btn shrink-0 min-h-[40px] px-3 text-xs font-mono-num font-bold border ${
                    owned
                      ? 'bg-emerald-900/60 border-emerald-600 text-emerald-300 cursor-default'
                      : canAfford
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-200 cursor-pointer'
                        : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {owned ? 'OWNED' : `৳${upg.cost}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Next Day CTA Button */}
      <div className="space-y-1.5">
        <button
          type="button"
          data-start="true"
          onClick={() => onNextDay()}
          className="pixel-btn w-full min-h-[50px] bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-slate-950 font-pixel-title text-xs border-2 border-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>NEXT DAY (DAY {day + 1}) →</span>
        </button>

        <div className="flex items-center justify-center">
          <a
            href="https://github.com/NareshBaruaIsHere"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] text-amber-200/80 hover:text-amber-200 flex items-center justify-center gap-1.5 transition-colors"
          >
            <span className="text-amber-400">★</span>
            <span>Follow:</span>
            <span className="text-teal-300 underline font-mono-num">
              github.com/NareshBaruaIsHere
            </span>
          </a>
        </div>
      </div>
    </div>
  );
};

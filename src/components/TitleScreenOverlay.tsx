import React from 'react';
import { PixelItemIcon } from './PixelIcons';
import { ACHIEVEMENTS, AchievementId } from '../game/rules';

interface TitleScreenOverlayProps {
  highScore: number;
  currentDay: number;
  bestDay: number;
  walletTaka: number;
  unlockedAchievements: AchievementId[];
  onOpenAchievements: () => void;
  onStartGame: () => void;
}

export const TitleScreenOverlay: React.FC<TitleScreenOverlayProps> = ({
  highScore,
  currentDay,
  bestDay,
  walletTaka,
  unlockedAchievements,
  onOpenAchievements,
  onStartGame,
}) => {
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-between p-4 bg-[#090d16]/88 text-amber-50 select-none"
      data-testid="title-screen"
    >
      {/* Top Wooden Signboard Emblem */}
      <div className="mt-1 pixel-panel bg-[#2a170c] border-2 border-amber-500/80 p-3 text-center relative">
        <div className="flex items-center justify-center gap-2 text-[10px] tracking-widest text-teal-300 uppercase mb-1">
          <span>ROADSIDE TEA STALL</span>
          <span aria-hidden="true">·</span>
          <span>টং-এর দোকান</span>
        </div>

        {/* Custom Inline SVG Pixel Title Lockup */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 320 44"
            className="w-full max-w-[300px] h-11 pixelated"
            role="img"
            aria-label="TONG-ER DOKAN"
          >
            <rect x="24" y="0" width="6" height="8" fill="#78350f" />
            <rect x="290" y="0" width="6" height="8" fill="#78350f" />
            <rect x="4" y="6" width="312" height="34" fill="#451a03" />
            <rect x="8" y="10" width="304" height="26" fill="#78350f" />
            <rect x="12" y="14" width="4" height="4" fill="#fbbf24" />
            <rect x="304" y="14" width="4" height="4" fill="#fbbf24" />
            <rect x="12" y="28" width="4" height="4" fill="#fbbf24" />
            <rect x="304" y="28" width="4" height="4" fill="#fbbf24" />
            <text
              x="160"
              y="29"
              textAnchor="middle"
              fill="#fde047"
              fontFamily="'Press Start 2P', monospace"
              fontSize="16"
              fontWeight="bold"
            >
              TONG-ER DOKAN
            </text>
          </svg>
        </div>

        <p className="text-xs text-amber-200/90 mt-1">
          Brew fresh cha, serve snacks &amp; enjoy the night adda!
        </p>

        {/* Saved Progress Bar: Best Day, Best Score, Total Wallet (৳), and Unlocked Badges (X/5) */}
        <div
          className="mt-2 pt-2 border-t border-amber-900/80 grid grid-cols-4 gap-1 text-[10px] text-amber-300 font-mono-num"
          data-testid="title-saved-stats"
        >
          <div className="bg-[#1b0f07] border border-amber-700/60 py-1 px-1">
            <div className="text-[9px] text-amber-200/70">BEST DAY</div>
            <div className="font-bold text-amber-300">DAY {bestDay}</div>
          </div>
          <div className="bg-[#1b0f07] border border-amber-700/60 py-1 px-1">
            <div className="text-[9px] text-amber-200/70">HIGH SCORE</div>
            <div className="font-bold text-teal-300">৳{highScore}</div>
          </div>
          <div className="bg-[#1b0f07] border border-amber-700/60 py-1 px-1">
            <div className="text-[9px] text-amber-200/70">WALLET</div>
            <div className="font-bold text-emerald-400">৳{walletTaka}</div>
          </div>
          <div className="bg-[#1b0f07] border border-amber-700/60 py-1 px-1">
            <div className="text-[9px] text-amber-200/70">BADGES</div>
            <div className="font-bold text-amber-200">
              {unlockedAchievements.length}/{ACHIEVEMENTS.length}
            </div>
          </div>
        </div>
      </div>

      {/* Center 3-Line Visual Recipe Guide */}
      <div className="my-auto pixel-panel bg-[#131b2e]/95 border-2 border-teal-500/70 p-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-1.5 mb-2 whitespace-nowrap">
          <h2 className="text-xs font-bold tracking-wider text-teal-300 uppercase">
            RECIPE GUIDE · রেসিপি
          </h2>
          <span className="text-[10px] text-amber-300 font-mono-num">
            TAP CUSTOMER TO SERVE
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          {/* Line 1: Lal Cha */}
          <div className="flex items-center justify-between gap-2 bg-[#1e293b] px-2.5 py-1.5 border border-slate-700">
            <div className="flex items-center gap-1.5 shrink-0">
              <PixelItemIcon itemId="lal_cha" size={16} />
              <span className="font-bold text-amber-300 text-[11px] whitespace-nowrap">
                Lal Cha
              </span>
            </div>
            <span className="text-[10px] text-slate-200 text-right whitespace-nowrap ml-auto">
              Tea + Sugar
            </span>
            <span className="font-mono-num font-bold text-emerald-400 text-right w-8 shrink-0">
              ৳10
            </span>
          </div>

          {/* Line 2: Dudh Cha */}
          <div className="flex items-center justify-between gap-2 bg-[#1e293b] px-2.5 py-1.5 border border-slate-700">
            <div className="flex items-center gap-1.5 shrink-0">
              <PixelItemIcon itemId="dudh_cha" size={16} />
              <span className="font-bold text-amber-200 text-[11px] whitespace-nowrap">
                Dudh Cha
              </span>
            </div>
            <span className="text-[10px] text-slate-200 text-right whitespace-nowrap ml-auto">
              Tea + Milk + Sugar
            </span>
            <span className="font-mono-num font-bold text-emerald-400 text-right w-8 shrink-0">
              ৳15
            </span>
          </div>

          {/* Line 3: Lebu Cha */}
          <div className="flex items-center justify-between gap-2 bg-[#1e293b] px-2.5 py-1.5 border border-slate-700">
            <div className="flex items-center gap-1.5 shrink-0">
              <PixelItemIcon itemId="lebu_cha" size={16} />
              <span className="font-bold text-lime-300 text-[11px] whitespace-nowrap">
                Lebu Cha
              </span>
            </div>
            <span className="text-[10px] text-slate-200 text-right whitespace-nowrap ml-auto">
              Tea + Lemon + Sugar
            </span>
            <span className="font-mono-num font-bold text-emerald-400 text-right w-8 shrink-0">
              ৳15
            </span>
          </div>

          {/* Bonus Line: Direct Tap Snacks */}
          <div className="flex items-center justify-between gap-1.5 bg-[#0f172a] px-2.5 py-1.5 border border-slate-800 text-[10px] text-amber-200/90 whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <PixelItemIcon itemId="biscuit" size={14} />
              <span>Biscuit ৳10</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <PixelItemIcon itemId="shingara" size={14} />
              <span>Shingara ৳15</span>
            </div>
            <span className="text-teal-300 font-bold">Direct Tap</span>
          </div>
        </div>
      </div>

      {/* Bottom Primary Start CTA + Badges Button + Flat Control Hint */}
      <div className="space-y-2">
        <div className="grid grid-cols-12 gap-2">
          <button
            type="button"
            data-start="true"
            onClick={() => onStartGame()}
            className="col-span-8 pixel-btn min-h-[54px] bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-pixel-title text-xs tracking-wide border-2 border-amber-200 flex items-center justify-center cursor-pointer"
          >
            <span>
              {currentDay > 1
                ? `OPEN DOKAN (DAY ${currentDay})`
                : 'OPEN DOKAN (PLAY)'}
            </span>
          </button>

          <button
            type="button"
            aria-label="View Dokan Achievements"
            onClick={() => onOpenAchievements()}
            className="col-span-4 pixel-btn min-h-[54px] bg-[#2a170c] hover:bg-[#3d2212] text-amber-200 text-xs font-bold border-2 border-amber-500/80 flex flex-col items-center justify-center cursor-pointer"
          >
            <span>BADGES</span>
            <span className="text-[10px] text-teal-300 font-mono-num">
              {unlockedAchievements.length}/{ACHIEVEMENTS.length}
            </span>
          </button>
        </div>

        <p className="text-center text-[10px] text-slate-400 tracking-tight">
          Tap Ingredients or Keys 1-6 · Tap Customer or Space Serve · Backspace Clear
        </p>

        {/* Follow on GitHub Banner */}
        <div className="pt-0.5 flex items-center justify-center">
          <a
            href="https://github.com/NareshBaruaIsHere"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="creator-credit-link"
            className="pixel-btn px-3 py-1.5 bg-[#1b1109] hover:bg-[#2a190d] border border-amber-500/70 hover:border-amber-300 text-[10px] text-amber-200 hover:text-amber-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span className="text-amber-400 font-bold">★</span>
            <span>Follow:</span>
            <span className="text-teal-300 font-mono-num font-bold underline decoration-teal-500/60">
              github.com/NareshBaruaIsHere
            </span>
          </a>
        </div>
      </div>
    </div>
  );
};

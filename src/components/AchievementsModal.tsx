import React from 'react';
import { ACHIEVEMENTS, AchievementId } from '../game/rules';

interface AchievementsModalProps {
  unlockedAchievements: AchievementId[];
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  unlockedAchievements,
  onClose,
}) => {
  return (
    <div
      className="absolute inset-0 z-30 bg-[#090d16]/94 flex flex-col justify-between p-4 text-amber-50 select-none"
      data-testid="achievements-modal"
    >
      {/* Header */}
      <div className="pixel-panel bg-[#2a170c] border-2 border-amber-500 p-3 flex items-center justify-between">
        <div>
          <div className="text-[10px] text-teal-300 tracking-widest uppercase">
            DOKAN BADGES · সম্মাননা
          </div>
          <h2 className="font-pixel-title text-xs text-amber-300 mt-1">
            ACHIEVEMENTS ({unlockedAchievements.length}/{ACHIEVEMENTS.length})
          </h2>
        </div>

        <button
          type="button"
          aria-label="Close Achievements"
          onClick={() => onClose()}
          className="pixel-btn w-8 h-8 bg-rose-900 hover:bg-rose-800 border border-rose-400 text-rose-100 text-xs font-bold flex items-center justify-center cursor-pointer"
        >
          ✕
        </button>
      </div>

      {/* Badges List */}
      <div className="my-2.5 flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
        {ACHIEVEMENTS.map((ach) => {
          const isUnlocked = unlockedAchievements.includes(ach.id);
          return (
            <div
              key={ach.id}
              className={`pixel-panel p-2.5 border-2 flex items-center gap-3 ${
                isUnlocked
                  ? 'bg-[#17233a] border-amber-400'
                  : 'bg-[#111622] border-slate-800 opacity-65'
              }`}
            >
              {/* Pixel Trophy / Medal Emblem */}
              <div
                className="w-10 h-10 shrink-0 border-2 flex items-center justify-center"
                style={{
                  borderColor: isUnlocked ? ach.badgeColor : '#334155',
                  backgroundColor: isUnlocked ? '#27170c' : '#0f172a',
                }}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 16 16"
                  className="pixelated"
                  aria-hidden="true"
                >
                  <rect
                    x="4"
                    y="2"
                    width="8"
                    height="6"
                    fill={isUnlocked ? ach.badgeColor : '#475569'}
                  />
                  <rect
                    x="2"
                    y="3"
                    width="2"
                    height="3"
                    fill={isUnlocked ? '#fde68a' : '#334155'}
                  />
                  <rect
                    x="12"
                    y="3"
                    width="2"
                    height="3"
                    fill={isUnlocked ? '#fde68a' : '#334155'}
                  />
                  <rect
                    x="6"
                    y="8"
                    width="4"
                    height="3"
                    fill={isUnlocked ? ach.badgeColor : '#475569'}
                  />
                  <rect
                    x="4"
                    y="11"
                    width="8"
                    height="3"
                    fill={isUnlocked ? '#b45309' : '#1e293b'}
                  />
                </svg>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-amber-200">
                    {ach.title}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase ${
                      isUnlocked ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {isUnlocked ? 'UNLOCKED ★' : 'LOCKED'}
                  </span>
                </div>
                <div className="text-[10px] text-teal-300 mt-0.5">
                  {ach.bengaliTitle}
                </div>
                <div className="text-[11px] text-slate-300 leading-snug mt-0.5">
                  {ach.description}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Close Button */}
      <button
        type="button"
        onClick={() => onClose()}
        className="pixel-btn w-full min-h-[50px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel-title text-xs border-2 border-amber-200 cursor-pointer"
      >
        BACK TO DOKAN
      </button>
    </div>
  );
};

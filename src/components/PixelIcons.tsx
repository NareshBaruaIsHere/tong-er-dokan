import React from 'react';
import { MenuItemId } from '../game/rules';

export function PixelItemIcon({
  itemId,
  size = 24,
}: {
  itemId: MenuItemId;
  size?: number;
}) {
  if (itemId === 'biscuit') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className="pixelated shrink-0"
        aria-hidden="true"
      >
        <rect x="1" y="3" width="14" height="10" fill="#090d16" />
        <rect x="2" y="4" width="12" height="8" fill="#92400e" />
        <rect x="3" y="5" width="10" height="6" fill="#f59e0b" />
        <rect x="4" y="6" width="8" height="4" fill="#fde68a" />
        <rect x="5" y="7" width="2" height="2" fill="#b45309" />
        <rect x="9" y="7" width="2" height="2" fill="#b45309" />
      </svg>
    );
  }

  if (itemId === 'shingara') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className="pixelated shrink-0"
        aria-hidden="true"
      >
        <rect x="5" y="1" width="6" height="4" fill="#090d16" />
        <rect x="3" y="4" width="10" height="5" fill="#090d16" />
        <rect x="1" y="8" width="14" height="7" fill="#090d16" />
        <rect x="6" y="2" width="4" height="3" fill="#b45309" />
        <rect x="4" y="5" width="8" height="4" fill="#d97706" />
        <rect x="2" y="9" width="12" height="4" fill="#f59e0b" />
        <rect x="3" y="13" width="10" height="1" fill="#78350f" />
        <rect x="6" y="5" width="2" height="6" fill="#fde68a" />
      </svg>
    );
  }

  if (itemId === 'somucha') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        className="pixelated shrink-0"
        aria-hidden="true"
      >
        <rect x="1" y="3" width="14" height="10" fill="#090d16" />
        <rect x="2" y="4" width="12" height="8" fill="#b45309" />
        <rect x="3" y="5" width="10" height="6" fill="#fbbf24" />
        <rect x="4" y="6" width="7" height="4" fill="#fef08a" />
        <rect x="4" y="9" width="7" height="1" fill="#d97706" />
      </svg>
    );
  }

  // Tea varieties
  const teaColor =
    itemId === 'lal_cha'
      ? '#c2410c'
      : itemId === 'dudh_cha'
        ? '#eab308'
        : itemId === 'lebu_cha'
          ? '#ca8a04'
          : '#fde047';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className="pixelated shrink-0"
      aria-hidden="true"
    >
      {/* Cup Outline & Glass */}
      <rect x="2" y="2" width="12" height="13" fill="#090d16" />
      <rect x="3" y="3" width="10" height="11" fill="#cbd5e1" />
      <rect x="4" y="4" width="8" height="9" fill="#1e293b" />
      {/* Tea Liquid */}
      <rect x="4" y="6" width="8" height="7" fill={teaColor} />
      <rect
        x="4"
        y="5"
        width="8"
        height="2"
        fill={
          itemId === 'dudh_cha' || itemId === 'malai_cha' ? '#fffbeb' : '#fb923c'
        }
      />
      {/* Highlight */}
      <rect x="5" y="6" width="1" height="6" fill="#ffffff" fillOpacity="0.5" />
      {/* Lemon garnish */}
      {itemId === 'lebu_cha' && (
        <>
          <rect x="11" y="2" width="3" height="3" fill="#84cc16" />
          <rect x="12" y="3" width="1" height="1" fill="#fef08a" />
        </>
      )}
      {/* Malai foam crown */}
      {itemId === 'malai_cha' && (
        <rect x="3" y="2" width="10" height="3" fill="#fffbeb" />
      )}
    </svg>
  );
}

export function PixelKettleIcon({
  status,
  size = 28,
}: {
  status: 'idle' | 'brewing' | 'ready' | 'burned';
  size?: number;
}) {
  const bodyColor = status === 'burned' ? '#3f3f46' : '#f59e0b';
  const darkColor = status === 'burned' ? '#18181b' : '#b45309';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      className="pixelated shrink-0"
      aria-hidden="true"
    >
      {/* Handle */}
      <rect x="5" y="1" width="6" height="2" fill="#1e293b" />
      <rect x="4" y="3" width="1" height="3" fill="#475569" />
      <rect x="11" y="3" width="1" height="3" fill="#475569" />
      {/* Lid */}
      <rect x="7" y="4" width="2" height="1" fill={darkColor} />
      <rect x="5" y="5" width="6" height="1" fill="#fde68a" />
      {/* Belly */}
      <rect x="3" y="6" width="10" height="7" fill={bodyColor} />
      <rect x="4" y="7" width="4" height="4" fill="#fde68a" />
      {/* Spout */}
      <rect x="13" y="7" width="2" height="3" fill={bodyColor} />
      <rect x="14" y="5" width="2" height="3" fill="#fde68a" />
      {/* Flame */}
      {(status === 'brewing' || status === 'ready') && (
        <>
          <rect x="5" y="14" width="6" height="2" fill="#38bdf8" />
          <rect x="6" y="13" width="4" height="2" fill="#f97316" />
        </>
      )}
    </svg>
  );
}

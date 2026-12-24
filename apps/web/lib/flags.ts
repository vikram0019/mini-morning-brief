import { AlertTriangle, Info, Minus, OctagonAlert, type LucideIcon } from 'lucide-react';
import type { Flag, FlagLevel, FlagType } from '@/types/api';

interface LevelStyle {
  label: string;
  icon: LucideIcon;
  badge: string;
  accent: string;
}

/** Every level has an icon and a text label, so colour is never the only signal. */
export const LEVELS: Record<FlagLevel | 'NONE', LevelStyle> = {
  CRITICAL: { label: 'Critical', icon: OctagonAlert, badge: 'bg-red-50 text-red-800 ring-red-200', accent: 'border-l-red-600' },
  CAUTION: { label: 'Caution', icon: AlertTriangle, badge: 'bg-amber-50 text-amber-900 ring-amber-300', accent: 'border-l-amber-500' },
  INFO: { label: 'Info', icon: Info, badge: 'bg-blue-50 text-blue-800 ring-blue-200', accent: 'border-l-blue-600' },
  NONE: { label: 'No flags', icon: Minus, badge: 'bg-slate-100 text-slate-700 ring-slate-200', accent: 'border-l-slate-300' },
};

export const FLAG_NAMES: Record<FlagType, string> = {
  LARGE_MOVE: 'Large move',
  NOTABLE_MOVE: 'Notable move',
  VOLUME_SPIKE: 'Volume spike',
  NEW_20_DAY_HIGH: 'New 20-day high',
  NEW_20_DAY_LOW: 'New 20-day low',
};

export function highestLevel(flags: Flag[]): FlagLevel | 'NONE' {
  return (['CRITICAL', 'CAUTION', 'INFO'] as const).find((level) => flags.some((f) => f.level === level)) ?? 'NONE';
}

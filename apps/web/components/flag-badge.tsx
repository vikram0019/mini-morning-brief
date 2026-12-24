import { FLAG_NAMES, LEVELS } from '@/lib/flags';
import type { Flag } from '@/types/api';

export function FlagBadge({ flag }: { flag?: Flag }) {
  const level = LEVELS[flag?.level ?? 'NONE'];
  const Icon = level.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${level.badge}`}>
      <Icon className="size-3.5" aria-hidden />
      {flag ? `${level.label}: ${FLAG_NAMES[flag.type]}` : level.label}
    </span>
  );
}

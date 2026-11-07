import { Crown } from 'lucide-react';

export default function TierBadge({ tier, className = '' }) {
  return (
    <span
      className={`relative inline-flex shrink-0 items-center gap-1 overflow-hidden rounded-full border px-3 py-1 text-xs font-medium shadow-sm ${tier.badgeClass} ${className}`}
    >
      <Crown className="size-3.5" aria-hidden="true" />
      สมาชิกระดับ {tier.name}
    </span>
  );
}

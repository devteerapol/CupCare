import { BadgePercent, Coffee, GlassWater, Ticket } from 'lucide-react';

// ภาพประกอบรางวัลแบบไอคอน (ยังไม่มีรูปสินค้าจริง) — เปลี่ยนเป็น <img> ได้เมื่อมีรูปจริง
const illustrations = {
  drink: { icon: Coffee, className: 'from-amber-300 via-orange-400 to-rose-500' },
  percent: { icon: BadgePercent, className: 'from-lime-300 via-emerald-500 to-teal-600' },
  coupon: { icon: Ticket, className: 'from-sky-300 via-blue-500 to-indigo-600' },
  tumbler: { icon: GlassWater, className: 'from-cyan-300 via-teal-500 to-slate-600' },
};

export default function RewardIllustration({ type, size = 'md' }) {
  const { icon: Icon, className } = illustrations[type] ?? illustrations.percent;
  const box = size === 'sm' ? 'size-12 rounded-2xl' : 'size-20 rounded-2xl';
  const iconSize = size === 'sm' ? 'size-6' : 'size-9';
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden bg-linear-to-br text-white shadow-lg ${box} ${className}`}
      aria-hidden="true"
    >
      <span className="absolute -right-3 -top-3 size-10 rounded-full bg-white/25" />
      <Icon className={`relative drop-shadow ${iconSize}`} strokeWidth={1.9} />
    </span>
  );
}

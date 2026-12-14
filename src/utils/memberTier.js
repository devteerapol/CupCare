// ระดับสมาชิก (เงื่อนไขตัวอย่าง ปรับได้ที่นี่ที่เดียว)
// คิดจาก "คะแนนที่ได้รับทั้งหมด" ไม่ใช่คะแนนคงเหลือ เพื่อไม่ให้ระดับลดลงเมื่อผู้ใช้ใช้คะแนน
export const MEMBER_TIERS = [
  {
    id: 'bronze',
    name: 'Bronze',
    minPoints: 0,
    benefit: 'สะสมคะแนนและใช้คะแนนรับสิทธิประโยชน์ได้ทุกรายการ',
    badgeClass: 'border-[#9a5b2a]/30 bg-linear-to-r from-[#f3d3b4] via-[#fdf0e3] to-[#e7b98f] text-[#6b3d18]',
    iconClass: 'bg-linear-to-br from-[#e0a26f] to-[#8a5124] text-white',
  },
  {
    id: 'silver',
    name: 'Silver',
    minPoints: 20,
    benefit: 'สิทธิประโยชน์พิเศษสำหรับสมาชิก Silver (ตัวอย่าง)',
    badgeClass: 'border-[#5b6875]/30 bg-linear-to-r from-[#d5dbe2] via-[#f8fafc] to-[#c3ccd6] text-[#36414c]',
    iconClass: 'bg-linear-to-br from-[#c7d0d9] to-[#5f6c79] text-white',
  },
  {
    id: 'gold',
    name: 'Gold',
    minPoints: 50,
    benefit: 'สิทธิประโยชน์พิเศษสำหรับสมาชิก Gold (ตัวอย่าง)',
    badgeClass: 'border-[#a87a00]/35 bg-linear-to-r from-[#fde68a] via-[#fff8dc] to-[#f5c542] text-[#5f4400]',
    iconClass: 'bg-linear-to-br from-[#fcd34d] to-[#b07d00] text-white',
  },
];

/**
 * @param {number} earnedPoints คะแนนที่ได้รับทั้งหมด
 * @returns {{ current, next, progress: number, pointsToNext: number }}
 *   progress เป็น 0–1 ภายในช่วงของระดับปัจจุบัน (ระดับสูงสุด = 1)
 */
export function getMemberTier(earnedPoints,policy) {
  const tiers=MEMBER_TIERS.map(t=>({...t,minPoints:policy?.[t.id]??t.minPoints}));
  const index = tiers.findLastIndex((tier) => earnedPoints >= tier.minPoints);
  const current = tiers[Math.max(index, 0)];
  const next = tiers[index + 1] ?? null;
  if (!next) return { tiers, current, next: null, progress: 1, pointsToNext: 0 };
  const span = next.minPoints - current.minPoints;
  return {
    tiers, current,
    next,
    progress: Math.min(1, (earnedPoints - current.minPoints) / span),
    pointsToNext: next.minPoints - earnedPoints,
  };
}

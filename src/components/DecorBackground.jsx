import { CupSoda, Leaf, Recycle, Sparkles, Star } from 'lucide-react';

// ไอคอนตกแต่งพื้นหลัง (ตำแหน่งคงที่ ไม่เคลื่อนไหว) — สีจางมากเพื่อไม่ให้แย่งความสนใจจากเนื้อหา
const decorIcons = [
  { icon: Leaf, className: 'left-[6%] top-[14%] size-7 rotate-12 text-emerald-500/15' },
  { icon: CupSoda, className: 'right-[8%] top-[22%] size-9 -rotate-12 text-sky-500/12' },
  { icon: Sparkles, className: 'left-[14%] top-[48%] size-6 text-amber-400/20' },
  { icon: Recycle, className: 'right-[12%] top-[58%] size-8 text-emerald-600/10' },
  { icon: Star, className: 'left-[8%] top-[80%] size-6 text-amber-400/20' },
  { icon: Leaf, className: 'right-[20%] top-[88%] size-6 -rotate-45 text-sky-500/12' },
];

/**
 * พื้นหลังตกแต่ง: ก้อนสีเบลอ + ไอคอน (ไม่มีผลต่อการใช้งาน)
 * ใช้สีเขียว/ฟ้า/ส้มอ่อนผสมกัน เพื่อไม่ให้ทั้งแอปเป็นโทนเขียวอย่างเดียว
 * ทั้งหมด "นิ่ง" และอยู่ในชั้นแยก (translateZ) เพื่อให้เบราว์เซอร์วาดครั้งเดียว ไม่กระตุกตอนเลื่อนหน้า
 */
export default function DecorBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden [transform:translateZ(0)]" aria-hidden="true">
      <span className="absolute -left-24 -top-24 size-80 rounded-full bg-emerald-200/25 blur-3xl" />
      <span className="absolute -right-28 top-1/3 size-96 rounded-full bg-sky-200/25 blur-3xl" />
      <span className="absolute -bottom-32 left-1/4 size-96 rounded-full bg-amber-100/40 blur-3xl" />
      {/* ไล่ขอบบนให้เป็นสีเรียบ เท่ากับสีแถบสถานะ (theme-color) จะได้ไม่เห็นรอยต่อ */}
      <span className="absolute inset-x-0 top-0 h-32 bg-linear-to-b from-topbar via-topbar/70 to-transparent" />
      {decorIcons.map(({ icon: Icon, className }, index) => (
        <Icon key={index} className={`absolute ${className}`} />
      ))}
    </div>
  );
}

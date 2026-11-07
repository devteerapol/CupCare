import { ChevronRight, CupSoda, Gift, Sparkles, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatPoints } from '../utils/points';
import { useCountUp } from '../hooks/useCountUp';

export default function PointsCard({ points }) {
  const shown = useCountUp(points);

  return (
    <section
      aria-labelledby="points-card-title"
      className="bg-hero shine relative overflow-hidden rounded-[2rem] p-4 text-white shadow-glow-lg min-[375px]:p-5"
    >
      {/* ของตกแต่ง (นิ่ง): วงแสง + ไอคอนแก้ว + ประกายดาว — มีแค่แสงวิ่งผ่านที่เคลื่อนไหว */}
      <span className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-white/10" aria-hidden="true" />
      <span className="pointer-events-none absolute -bottom-16 right-12 size-36 rounded-full bg-lime-300/15" aria-hidden="true" />
      <CupSoda className="pointer-events-none absolute -right-2 bottom-14 size-24 rotate-12 text-white/15" aria-hidden="true" />
      <Sparkles className="pointer-events-none absolute right-6 top-6 size-5 text-yellow-200/60" aria-hidden="true" />

      <div className="relative flex items-center gap-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-yellow-200 to-amber-400 text-amber-700 shadow-lg ring-2 ring-white/60">
          <Star className="size-8 fill-amber-50" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p id="points-card-title" className="text-sm font-medium text-white/90">
            คะแนนสะสมปัจจุบัน
          </p>
          <p className="font-display leading-tight drop-shadow-[0_2px_8px_rgb(0_0_0/0.2)]">
            <span className="text-5xl font-semibold tracking-tight tabular-nums">{formatPoints(shown)}</span>
            <span className="ml-1.5 text-base font-medium text-white/90">คะแนน</span>
          </p>
        </div>
      </div>

      <div className="relative mt-5 flex flex-wrap gap-2.5">
        <Link
          to="/points"
          className="inline-flex min-h-11 flex-1 basis-32 items-center justify-center gap-1 whitespace-nowrap rounded-2xl bg-white/15 px-3 text-sm font-medium ring-1 ring-white/35 transition-colors hover:bg-white/25 active:scale-95"
        >
          ดูคะแนนสะสม
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
        <Link
          to="/rewards"
          className="inline-flex min-h-11 flex-[1.2] basis-40 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-white px-3 text-sm font-medium text-primary-dark shadow-lg transition-transform active:scale-95"
        >
          <Gift className="size-4" aria-hidden="true" />
          ใช้คะแนน
        </Link>
      </div>
    </section>
  );
}

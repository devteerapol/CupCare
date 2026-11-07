import { Link } from 'react-router-dom';
import { ChevronRight, ClipboardList, CupSoda, Gift, Info, Sparkles, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import Header from '../components/Header';
import TierCard from '../components/TierCard';
import { POINTS_PER_CUP, formatPoints } from '../utils/points';
import { useCountUp } from '../hooks/useCountUp';

export default function Points() {
  const { points, pointSummary, memberTier } = useApp();
  const shownPoints = useCountUp(points);

  // คะแนนคงเหลือแสดงตัวใหญ่ด้านบนแล้ว จึงสรุปเฉพาะคะแนนเข้า/ออก
  const summary = [
    { label: 'ได้รับทั้งหมด', value: `+${formatPoints(pointSummary.earned)}`, className: 'text-primary' },
    { label: 'ใช้ไปแล้ว', value: `−${formatPoints(pointSummary.spent)}`, className: 'text-danger' },
  ];

  return (
    <>
      <Header title="คะแนนสะสม" />

      <div className="stagger space-y-5">
        <section className="bg-hero shine relative overflow-hidden rounded-[2rem] p-6 text-center text-white shadow-glow-lg">
          <span className="pointer-events-none absolute -left-12 -top-14 size-40 rounded-full bg-white/8" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-20 -right-6 size-44 rounded-full bg-white/6" aria-hidden="true" />
          <Sparkles className="pointer-events-none absolute left-6 top-6 size-5 text-yellow-200/60" aria-hidden="true" />
          <Sparkles className="pointer-events-none absolute right-8 top-10 size-4 text-white/50" aria-hidden="true" />
          <span className="relative mx-auto grid size-20 place-items-center rounded-full bg-linear-to-br from-yellow-200 to-amber-400 text-amber-700 shadow-xl ring-4 ring-white/50">
            <Star className="size-10 fill-amber-50" aria-hidden="true" />
          </span>
          <p className="relative mt-3 text-sm font-medium text-white/90">คะแนนปัจจุบัน</p>
          <p className="relative font-display leading-tight drop-shadow-[0_2px_8px_rgb(0_0_0/0.2)]">
            <span className="text-6xl font-semibold tracking-tight tabular-nums">{formatPoints(shownPoints)}</span>
            <span className="ml-2 text-lg font-medium">คะแนน</span>
          </p>
          <Link
            to="/rewards"
            className="relative mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white px-6 font-medium text-primary-dark shadow-lg transition-transform active:scale-95 sm:w-auto"
          >
            <Gift className="size-5" aria-hidden="true" />
            ใช้คะแนนรับสิทธิประโยชน์
          </Link>
        </section>

        <TierCard tierInfo={memberTier} earnedPoints={pointSummary.earned} />

        <section aria-labelledby="summary-title">
          <h2 id="summary-title" className="sr-only">
            สรุปคะแนน
          </h2>
          <dl className="grid grid-cols-2 gap-3">
            {summary.map((item) => (
              <div key={item.label} className="glass rounded-2xl px-3 py-3.5 text-center">
                <dt className="text-xs text-muted">{item.label}</dt>
                <dd className={`mt-1 font-display text-xl font-semibold ${item.className}`}>{item.value}</dd>
              </div>
            ))}
          </dl>
          {/* ประวัติรายการอยู่ที่หน้าประวัติที่เดียว เพื่อไม่ให้ข้อมูลซ้ำสองที่ */}
          <Link
            to="/history"
            className="glass mt-3 flex min-h-14 items-center gap-3 rounded-2xl px-4 transition-colors hover:bg-white"
          >
            <ClipboardList className="size-5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
            <span className="min-w-0 flex-1 font-medium">ดูประวัติคะแนนทั้งหมด</span>
            <ChevronRight className="size-5 shrink-0 text-muted/60" aria-hidden="true" />
          </Link>
        </section>

        <section aria-labelledby="earn-title" className="glass rounded-3xl p-4">
          <h2 id="earn-title" className="font-display text-lg font-semibold">
            วิธีรับคะแนน
          </h2>
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-canvas p-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-light text-primary">
              <CupSoda className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">แลกแก้ว 1 ใบ</p>
              <p className="text-sm text-muted">เมื่อเครื่องสแกน QR และรับแก้วแล้ว</p>
            </div>
            <p className="shrink-0 text-right font-display text-2xl font-semibold text-primary">
              +{POINTS_PER_CUP}
              <span className="block text-xs text-muted">คะแนน / ใบ</span>
            </p>
          </div>
          <p className="mt-3 flex gap-2 text-xs leading-relaxed text-muted">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            เป็นเงื่อนไขตัวอย่างสำหรับต้นแบบ อาจปรับเปลี่ยนได้เมื่อเชื่อมต่อระบบจริง
          </p>
        </section>
      </div>
    </>
  );
}

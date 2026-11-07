import { Link } from 'react-router-dom';
import { ChevronRight, CupSoda, Leaf, QrCode, Recycle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import Logo from '../components/Logo';
import DemoBadge from '../components/DemoBadge';
import PointsCard from '../components/PointsCard';
import ActivityItem from '../components/ActivityItem';
import EmptyState from '../components/EmptyState';
import TierBadge from '../components/TierBadge';
import { formatPoints } from '../utils/points';

export default function Home() {
  const { user, points, memberTier, cupStats, cupHistory } = useApp();

  const recentCups = cupHistory.slice(0, 3);

  // ไม่แสดงตัวเลขคะแนนซ้ำที่นี่ (คะแนนคงเหลืออยู่ในการ์ดคะแนนแล้ว) เพื่อไม่ให้ผู้ใช้สับสน
  const stats = [
    { label: 'แก้วที่แลกแล้ว', value: formatPoints(cupStats.totalCups), unit: 'ใบ', icon: CupSoda },
    { label: 'ใช้งานแล้ว', value: formatPoints(cupStats.sessions), unit: 'ครั้ง', icon: Recycle },
  ];

  return (
    <>
      <header className="flex items-center justify-between gap-3 pb-2 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <Logo />
        <DemoBadge />
      </header>

      <section className="mb-4 mt-2">
        <p className="text-sm font-medium text-muted">สวัสดี</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-gradient font-display text-3xl font-semibold">{user.shortName}</h1>
          <Link to="/points" className="inline-flex" aria-label={`สมาชิกระดับ ${memberTier.current.name} ดูรายละเอียด`}>
            <TierBadge tier={memberTier.current} />
          </Link>
        </div>
      </section>

      <div className="stagger space-y-5">
        {/* งานหลักของผู้ใช้: แสดง QR ให้เครื่องสแกน — วางไว้บนสุดให้เห็นทันทีโดยไม่ต้องเลื่อน */}
        <Link
          to="/my-qr"
          className="glass lift group relative flex w-full items-center gap-4 overflow-hidden rounded-3xl p-4"
        >
          <span className="relative grid size-14 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-emerald-500 to-teal-700 text-white shadow-lg">
            <QrCode className="size-7" aria-hidden="true" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block font-display text-lg font-semibold leading-snug text-primary-dark">แลกแก้วที่เครื่อง</span>
            <span className="block text-xs leading-relaxed text-muted">กดเพื่อแสดง QR Code ให้เครื่องสแกนยืนยันตัวตน</span>
          </span>
          <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-primary-light text-primary transition-transform group-hover:translate-x-1">
            <ChevronRight className="size-5" aria-hidden="true" />
          </span>
        </Link>

        <PointsCard points={points} />

        <section aria-labelledby="usage-title">
          <h2 id="usage-title" className="mb-3 font-display text-lg font-semibold">
            สรุปการใช้งาน
          </h2>
          <ul className="grid grid-cols-2 gap-3">
            {stats.map(({ label, value, unit, icon: Icon }) => (
              <li key={label} className="glass flex items-center gap-3 rounded-2xl p-3.5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-light text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted">{label}</p>
                  <p className="font-display text-ink">
                    <span className="text-2xl font-semibold">{value}</span>
                    <span className="ml-1 text-xs">{unit}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="recent-title" className="glass rounded-3xl px-4 pt-4">
          <div className="flex items-center justify-between">
            <h2 id="recent-title" className="font-display text-lg font-semibold">
              การแลกแก้วล่าสุด
            </h2>
            <Link
              to="/history"
              className="-mr-2 inline-flex min-h-10 items-center gap-0.5 rounded-xl px-2 text-sm font-medium text-primary hover:bg-primary-light"
            >
              ดูประวัติทั้งหมด
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          {recentCups.length > 0 ? (
            <ul className="divide-y divide-line">
              {recentCups.map((cup) => (
                <ActivityItem key={cup.id} kind="cup" item={cup} />
              ))}
            </ul>
          ) : (
            <div className="pb-4 pt-2">
              <EmptyState icon={CupSoda} title="ยังไม่มีประวัติการแลกแก้ว" description="แลกแก้วที่เครื่อง CupCare เพื่อเริ่มสะสมคะแนน" />
            </div>
          )}
        </section>

        <p className="flex gap-2.5 px-1 text-sm leading-relaxed text-muted">
          <Leaf className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          การนำแก้วมาแลกที่เครื่องช่วยให้แก้วพลาสติกถูกรวบรวมอย่างเป็นระบบ พร้อมสำหรับการคัดแยกในขั้นตอนต่อไป
        </p>

        <p className="text-center text-xs leading-relaxed text-muted">
          ต้นแบบ (Prototype) — ข้อมูลทั้งหมดเป็นข้อมูลตัวอย่าง ยังไม่เชื่อมต่อเครื่องรับแก้วจริง
        </p>
      </div>
    </>
  );
}

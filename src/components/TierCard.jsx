import { useState } from 'react';
import { CircleCheck, ChevronRight, Crown, Info } from 'lucide-react';
import Modal from './Modal';
import { MEMBER_TIERS } from '../utils/memberTier';
import { formatPoints } from '../utils/points';

export default function TierCard({ tierInfo, earnedPoints }) {
  const [open, setOpen] = useState(false);
  const { current, next, progress, pointsToNext } = tierInfo;
  const percent = Math.round(progress * 100);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="glass lift block w-full rounded-3xl p-4 text-left"
        aria-label={`ระดับสมาชิก ${current.name} ดูรายละเอียดระดับสมาชิก`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl shadow-lg ring-2 ring-white ${current.iconClass}`}
          >
            <Crown className="size-7 drop-shadow" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">ระดับสมาชิก</p>
            <p className="font-display text-2xl font-semibold leading-tight">{current.name}</p>
          </div>
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden="true" />
        </div>

        <div
          role="progressbar"
          aria-label={next ? `ความคืบหน้าสู่ระดับ ${next.name}` : 'ระดับสูงสุดแล้ว'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-4 h-4 overflow-hidden rounded-full bg-emerald-100 p-0.5 shadow-inner"
        >
          <div
            className="progress-stripes h-full rounded-full shadow-glow transition-[width] duration-700"
            style={{ width: `${percent}%` }}
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs">
          <span className="text-muted">
            {next ? `อีก ${formatPoints(pointsToNext)} คะแนนสู่ระดับ ${next.name}` : 'คุณอยู่ในระดับสูงสุดแล้ว'}
          </span>
          <span className="font-display font-medium text-ink">
            {formatPoints(earnedPoints)}
            {next && ` / ${formatPoints(next.minPoints)}`} คะแนน
          </span>
        </div>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="ระดับสมาชิก"
        description="คิดจากคะแนนที่ได้รับทั้งหมด (เงื่อนไขตัวอย่าง)"
      >
        <ul className="space-y-2.5">
          {MEMBER_TIERS.map((tier, index) => {
            const isCurrent = tier.id === current.id;
            const nextTier = MEMBER_TIERS[index + 1];
            return (
              <li
                key={tier.id}
                className={`flex items-start gap-3 rounded-2xl border p-3 ${
                  isCurrent ? 'border-primary/40 bg-primary-light/50' : 'border-line'
                }`}
              >
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl shadow-md ${tier.iconClass}`}>
                  <Crown className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 font-medium">
                    {tier.name}
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                        <CircleCheck className="size-3.5" aria-hidden="true" />
                        ระดับปัจจุบัน
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted">
                    {nextTier
                      ? `${formatPoints(tier.minPoints)}–${formatPoints(nextTier.minPoints - 1)} คะแนน`
                      : `${formatPoints(tier.minPoints)} คะแนนขึ้นไป`}
                  </p>
                  <p className="mt-1 text-sm leading-relaxed">{tier.benefit}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 flex gap-2 text-xs leading-relaxed text-muted">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          การใช้คะแนนไม่ทำให้ระดับสมาชิกลดลง เพราะระดับคิดจากคะแนนสะสมที่เคยได้รับทั้งหมด
        </p>
      </Modal>
    </>
  );
}

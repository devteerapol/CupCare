import { CircleCheck, CloudUpload, CupSoda, Gift } from 'lucide-react';
import { machines } from '../data/mockData';
import { formatThaiDateTime } from '../utils/formatDate';
import { formatPoints } from '../utils/points';

/** รายการที่บันทึกในเครื่องแล้ว แต่ยังไม่ได้ส่งขึ้นฐานข้อมูล (ออฟไลน์) */
function PendingBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-warning-light px-1.5 py-0.5 text-xs font-medium text-warning">
      <CloudUpload className="size-3.5" aria-hidden="true" />
      รอซิงค์
    </span>
  );
}

/**
 * แสดงรายการกิจกรรม 1 แถว
 * kind = 'cup'    -> item เป็นประวัติแลกแก้ว
 * kind = 'redeem' -> item เป็นประวัติการใช้คะแนนรับสิทธิประโยชน์
 */
export default function ActivityItem({ kind, item }) {
  const isCup = kind === 'cup';
  const Icon = isCup ? CupSoda : Gift;
  const points = isCup ? item.pointsEarned : item.pointsUsed;

  return (
    <li className="flex items-center gap-3 py-3.5">
      <span
        className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br text-white shadow-md ${
          isCup ? 'from-emerald-400 to-teal-600' : 'from-amber-300 to-orange-500'
        }`}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          {isCup ? `แลกแก้วสำเร็จ ${item.quantity} ใบ` : item.rewardName}
        </p>
        <p className="mt-0.5 text-xs text-muted">{formatThaiDateTime(item.date, item.time)}</p>
        {isCup ? (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
            {item.pending ? (
              <PendingBadge />
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-success">
                <CircleCheck className="size-3.5" aria-hidden="true" />
                สำเร็จ
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span>{item.machineName ?? machines[item.machineId] ?? item.machineId}</span>
          </p>
        ) : (
          <p className="mt-1 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-danger-light px-1.5 py-0.5 text-xs font-medium text-danger">ใช้คะแนน</span>
            {item.pending && <PendingBadge />}
          </p>
        )}
      </div>
      <p
        className={`shrink-0 rounded-2xl px-2.5 py-1 text-right font-display font-semibold ${
          isCup ? 'bg-emerald-50 text-primary' : 'bg-orange-50 text-danger'
        }`}
      >
        {isCup ? '+' : '−'}
        {formatPoints(points)}
        <span className="block text-[11px] font-light text-muted">คะแนน</span>
      </p>
    </li>
  );
}

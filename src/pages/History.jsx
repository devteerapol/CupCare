import { useMemo, useState } from 'react';
import { ClipboardList, CupSoda, Gift, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import Header from '../components/Header';
import SegmentedTabs from '../components/SegmentedTabs';
import ActivityItem from '../components/ActivityItem';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';
import { formatPoints } from '../utils/points';

const PAGE_SIZE = 5;

export default function History() {
  const { cupHistory, redemptions, cupStats } = useApp();
  const [filter, setFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // รวมประวัติแลกแก้วและการใช้คะแนนเข้าด้วยกัน แล้วเรียงล่าสุดก่อน
  const activities = useMemo(() => {
    const cups = cupHistory.map((item) => ({ kind: 'cup', item }));
    const redeems = redemptions.map((item) => ({ kind: 'redeem', item }));
    const sortKey = ({ item }) => `${item.date} ${item.time} ${item.id}`;
    return [...cups, ...redeems].sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
  }, [cupHistory, redemptions]);

  const filtered = filter === 'all' ? activities : activities.filter((activity) => activity.kind === filter);
  const visible = filtered.slice(0, visibleCount);

  const changeFilter = (next) => {
    setFilter(next);
    setVisibleCount(PAGE_SIZE);
  };

  const filters = [
    { id: 'all', label: 'ทั้งหมด', count: activities.length },
    { id: 'cup', label: 'แลกแก้ว', count: cupHistory.length },
    { id: 'redeem', label: 'ใช้คะแนน', count: redemptions.length },
  ];

  return (
    <>
      <Header title="ประวัติการใช้งาน" />

      <section aria-label="สรุปการแลกแก้ว" className="grid grid-cols-2 gap-3">
        <div className="glass rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <CupSoda className="size-4 text-primary" aria-hidden="true" />
            แก้วที่แลก
          </p>
          <p className="mt-1 font-display">
            <span className="text-3xl font-semibold">{formatPoints(cupStats.totalCups)}</span>
            <span className="ml-1 text-sm">ใบ</span>
          </p>
        </div>
        <div className="glass rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Star className="size-4 text-amber-500" aria-hidden="true" />
            คะแนนที่ได้ทั้งหมด
          </p>
          <p className="mt-1 font-display">
            <span className="text-3xl font-semibold text-primary">+{formatPoints(cupStats.totalPoints)}</span>
            <span className="ml-1 text-sm">คะแนน</span>
          </p>
        </div>
      </section>

      <div className="mt-5">
        <SegmentedTabs label="ตัวกรองประวัติ" options={filters} value={filter} onChange={changeFilter} />
      </div>

      <section aria-label="รายการประวัติ" className="mt-4">
        {visible.length > 0 ? (
          <>
            <ul className="glass divide-y divide-line rounded-3xl px-4">
              {visible.map(({ kind, item }) => (
                <ActivityItem key={item.id} kind={kind} item={item} />
              ))}
            </ul>
            <p className="mt-3 text-center text-xs text-muted">
              แสดง {visible.length} จาก {filtered.length} รายการ
            </p>
            {visible.length < filtered.length && (
              <Button variant="secondary" className="mt-3 w-full" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
                ดูเพิ่มเติม
              </Button>
            )}
          </>
        ) : (
          <EmptyState
            icon={filter === 'redeem' ? Gift : ClipboardList}
            title={filter === 'redeem' ? 'ยังไม่มีประวัติการใช้คะแนน' : 'ยังไม่มีประวัติการใช้งาน'}
            description={
              filter === 'redeem'
                ? 'เมื่อใช้คะแนนรับสิทธิประโยชน์ รายการจะแสดงที่นี่'
                : 'เมื่อแลกแก้วที่เครื่อง CupCare สำเร็จ รายการจะแสดงที่นี่'
            }
          />
        )}
      </section>
    </>
  );
}

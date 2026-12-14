import { useState } from 'react';
import { Gift, Info, Sparkles, Star } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import Header from '../components/Header';
import SegmentedTabs from '../components/SegmentedTabs';
import RewardCard from '../components/RewardCard';
import ConfirmRedeemModal from '../components/ConfirmRedeemModal';
import EmptyState from '../components/EmptyState';
import Confetti from '../components/Confetti';
import { rewardCategories } from '../data/mockData';
import { formatPoints } from '../utils/points';

export default function Rewards() {
  const { rewards, points, redeemReward } = useApp();
  const toast = useToast();
  const [category, setCategory] = useState('all');
  const [selected, setSelected] = useState(null);
  // นับจำนวนครั้งที่ใช้คะแนนสำเร็จ ใช้เป็น key เพื่อเล่นพลุกระดาษใหม่ทุกครั้ง
  const [celebrations, setCelebrations] = useState(0);

  const visibleRewards = category === 'all' ? rewards : rewards.filter((reward) => reward.category === category);

  const openConfirm = (reward) => {
    if (points < reward.pointsRequired) {
      toast.error(`คะแนนของคุณไม่เพียงพอ ต้องการอีก ${formatPoints(reward.pointsRequired - points)} คะแนน`);
      return;
    }
    setSelected(reward);
  };

  const cancel = () => {
    setSelected(null);
    toast.info('ยกเลิกรายการแล้ว');
  };

  const confirm = (reward) => {
    const result = redeemReward(reward.id);
    setSelected(null);
    if(result.queued)toast.info('รอระบบยืนยันการใช้คะแนน');
    else if(result.reason==='storage')toast.error('บันทึกคิวไม่ได้ กรุณาตรวจพื้นที่เก็บข้อมูล');
    else if (result.ok) {
      setCelebrations((count) => count + 1);
      toast.success(
        `ใช้คะแนนสำเร็จ (จำลอง): ${reward.name}` + (result.queued ? ' — ออฟไลน์อยู่ จะบันทึกขึ้นระบบเมื่อกลับมาออนไลน์' : ''),
      );
    } else if (result.reason === 'insufficient') {
      toast.error(`คะแนนของคุณไม่เพียงพอ ต้องการอีก ${formatPoints(result.shortfall)} คะแนน`);
    } else {
      toast.error('ไม่พบรายการสิทธิประโยชน์นี้');
    }
  };

  return (
    <>
      <Header title="ใช้คะแนน" backTo="/points" />

      <div className="bg-hero relative flex items-center gap-3 overflow-hidden rounded-3xl p-4 text-white shadow-glow-lg">
        <Sparkles className="pointer-events-none absolute right-24 top-2 size-4 text-yellow-200/60" aria-hidden="true" />
        <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-yellow-200 to-amber-400 text-amber-700 shadow-lg">
          <Star className="size-6 fill-amber-50" aria-hidden="true" />
        </span>
        <p className="relative min-w-0 flex-1 text-sm font-medium text-white/90">คะแนนที่ใช้ได้</p>
        <p className="relative font-display" aria-live="polite">
          <span className="text-3xl font-semibold">{formatPoints(points)}</span>
          <span className="ml-1 text-sm">คะแนน</span>
        </p>
      </div>

      <div className="mt-4">
        <SegmentedTabs label="หมวดหมู่สิทธิประโยชน์" options={rewardCategories} value={category} onChange={setCategory} />
      </div>

      <section aria-label="รายการสิทธิประโยชน์" className="mt-4">
        {visibleRewards.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {visibleRewards.map((reward) => (
              <RewardCard key={reward.id} reward={reward} points={points} onRedeem={openConfirm} />
            ))}
          </ul>
        ) : (
          <EmptyState icon={Gift} title="ยังไม่มีสิทธิประโยชน์ในหมวดนี้" description="ลองเลือกหมวดหมู่อื่น" />
        )}
      </section>

      <p className="mt-5 flex gap-2 text-xs leading-relaxed text-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        การใช้คะแนนจะสมบูรณ์เมื่อระบบยืนยันแล้วเท่านั้น ยังไม่เชื่อมระบบจ่ายคูปองของร้านค้า
      </p>

      {celebrations > 0 && <Confetti key={celebrations} />}

      {selected && (
        <ConfirmRedeemModal key={selected.id} reward={selected} points={points} onConfirm={confirm} onCancel={cancel} />
      )}
    </>
  );
}

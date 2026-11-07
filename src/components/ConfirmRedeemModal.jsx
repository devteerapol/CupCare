import { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import Modal from './Modal';
import Button from './Button';
import RewardIllustration from './RewardIllustration';
import { formatPoints } from '../utils/points';

// หน่วงเวลาเล็กน้อยเพื่อจำลองการประมวลผล และแสดงสถานะกำลังดำเนินการ
const SIMULATED_DELAY = 700;

export default function ConfirmRedeemModal({ reward, points, onConfirm, onCancel }) {
  const [submitting, setSubmitting] = useState(false);
  const lockRef = useRef(false);

  if (!reward) return null;

  const remaining = points - reward.pointsRequired;
  const enough = remaining >= 0;

  const handleConfirm = () => {
    // กันการกดยืนยันซ้ำ (double tap) ระหว่างประมวลผล
    if (lockRef.current) return;
    lockRef.current = true;
    setSubmitting(true);
    setTimeout(() => onConfirm(reward), SIMULATED_DELAY);
  };

  return (
    <Modal
      open
      onClose={onCancel}
      dismissible={!submitting}
      title="ยืนยันการใช้คะแนน"
      description="ตรวจสอบรายละเอียดก่อนยืนยัน"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={submitting} className="sm:min-w-28">
            ยกเลิก
          </Button>
          <Button onClick={handleConfirm} loading={submitting} disabled={!enough} data-autofocus className="sm:min-w-36">
            {submitting ? 'กำลังดำเนินการ…' : 'ยืนยันใช้คะแนน'}
          </Button>
        </>
      }
    >
      <div className="flex items-center gap-3 rounded-2xl bg-canvas p-3">
        <RewardIllustration type={reward.illustration} size="sm" />
        <div className="min-w-0">
          <p className="font-medium leading-snug">{reward.name}</p>
          <p className="text-xs text-muted">{reward.description}</p>
        </div>
      </div>

      <dl className="mt-4 divide-y divide-line rounded-2xl border border-line text-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <dt className="text-muted">คะแนนปัจจุบัน</dt>
          <dd className="font-display font-semibold">{formatPoints(points)} คะแนน</dd>
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <dt className="text-muted">คะแนนที่จะใช้</dt>
          <dd className="font-display font-semibold text-danger">−{formatPoints(reward.pointsRequired)} คะแนน</dd>
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <dt className="font-medium">คะแนนคงเหลือหลังใช้</dt>
          <dd className={`font-display text-base font-semibold ${enough ? 'text-primary' : 'text-danger'}`}>
            {enough ? `${formatPoints(remaining)} คะแนน` : 'ไม่เพียงพอ'}
          </dd>
        </div>
      </dl>

      <p className="mt-4 flex gap-2 text-xs leading-relaxed text-muted">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        เป็นการใช้คะแนนแบบจำลองในโหมดทดลองเท่านั้น ไม่มีการออกคูปองหรือสิทธิ์ใช้งานจริง
      </p>
    </Modal>
  );
}

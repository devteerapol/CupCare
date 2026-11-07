import { CircleCheck, Lock } from 'lucide-react';
import RewardIllustration from './RewardIllustration';
import { formatPoints } from '../utils/points';

export default function RewardCard({ reward, points, onRedeem }) {
  const affordable = points >= reward.pointsRequired;
  const shortfall = reward.pointsRequired - points;

  return (
    <li className={`glass flex gap-4 rounded-3xl p-4 ${affordable ? '' : 'opacity-90'}`}>
      <RewardIllustration type={reward.illustration} />
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="font-medium leading-snug">{reward.name}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{reward.description}</p>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 pt-3">
          <div>
            <p className="text-gradient font-display text-xl font-semibold leading-none">
              {formatPoints(reward.pointsRequired)}
              <span className="ml-1 text-sm font-medium">คะแนน</span>
            </p>
            <p
              className={`mt-1.5 inline-flex items-center gap-1 text-xs font-medium ${
                affordable ? 'text-success' : 'text-warning'
              }`}
            >
              {affordable ? (
                <CircleCheck className="size-3.5" aria-hidden="true" />
              ) : (
                <Lock className="size-3.5" aria-hidden="true" />
              )}
              {affordable ? 'ใช้ได้' : 'คะแนนไม่พอ'}
            </p>
          </div>
          {/* คะแนนไม่พอ: ปิดปุ่มและบอกตรง ๆ ว่าขาดอีกเท่าไร แทนการให้กดแล้วค่อยแจ้งเตือน */}
          <button
            type="button"
            onClick={() => onRedeem(reward)}
            disabled={!affordable}
            className={`min-h-10 whitespace-nowrap rounded-xl px-4 text-sm font-medium transition-all ${
              affordable ? 'btn-gradient text-white' : 'cursor-not-allowed border border-line bg-canvas text-muted'
            }`}
            aria-label={
              affordable
                ? `ใช้ ${reward.pointsRequired} คะแนน รับ${reward.name}`
                : `${reward.name} คะแนนยังไม่พอ ขาดอีก ${shortfall} คะแนน`
            }
          >
            {affordable ? 'ใช้คะแนน' : `ขาดอีก ${formatPoints(shortfall)}`}
          </button>
        </div>
      </div>
    </li>
  );
}

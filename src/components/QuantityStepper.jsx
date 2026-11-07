import { Minus, Plus } from 'lucide-react';
import { POINTS_PER_CUP, formatPoints } from '../utils/points';

export default function QuantityStepper({ value, onChange, min = 1, max = 10, disabled = false, label }) {
  return (
    <div className="rounded-3xl bg-white/85 p-4 shadow-card ring-1 ring-emerald-100">
      <p id="cup-qty-label" className="text-center text-sm text-muted">
        {label}
      </p>
      <div className="mt-3 flex items-center justify-center gap-5" role="group" aria-labelledby="cup-qty-label">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={disabled || value <= min}
          className="grid size-12 place-items-center rounded-full border-2 border-primary/20 bg-white text-primary-dark transition-transform active:scale-90 disabled:opacity-40"
          aria-label="ลดจำนวนแก้ว"
        >
          <Minus className="size-5" aria-hidden="true" />
        </button>
        <output aria-live="polite" className="w-16 text-center font-display text-5xl font-semibold">
          <span key={value} className="text-gradient inline-block animate-pop-in">
            {value}
          </span>
          <span className="sr-only"> ใบ</span>
        </output>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={disabled || value >= max}
          className="btn-gradient grid size-12 place-items-center rounded-full text-white disabled:opacity-40"
          aria-label="เพิ่มจำนวนแก้ว"
        >
          <Plus className="size-5" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-3 text-center text-sm">
        จะได้รับ <strong className="font-display text-primary">+{formatPoints(value * POINTS_PER_CUP)} คะแนน</strong>
      </p>
    </div>
  );
}

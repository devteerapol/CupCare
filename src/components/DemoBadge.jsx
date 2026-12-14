import {DEMO} from '../lib/api';
import { FlaskConical } from 'lucide-react';

export default function DemoBadge({ className = '' }) {
  if(!DEMO)return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300/60 bg-linear-to-r from-amber-50 to-orange-100 px-2.5 py-1 text-xs font-medium text-warning shadow-sm ${className}`}
    >
      <FlaskConical className="size-3.5" aria-hidden="true" />
      โหมดทดลอง
    </span>
  );
}

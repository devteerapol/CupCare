import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border-2 border-dashed border-primary/25 bg-white/75 px-6 py-10 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-linear-to-br from-emerald-300 to-teal-600 text-white shadow-glow">
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <p className="mt-4 font-medium">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

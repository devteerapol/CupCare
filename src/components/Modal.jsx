import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Modal พื้นฐาน: แสดงเป็น Bottom Sheet บนมือถือ และกึ่งกลางจอบนจอใหญ่
 * - ปิดได้ด้วยปุ่มปิด, ปุ่ม Esc หรือแตะพื้นหลัง (เว้นแต่ dismissible = false)
 * - ดัก Focus ไว้ใน Modal และคืน Focus เมื่อปิด
 */
export default function Modal({ open, onClose, title, description, children, footer, dismissible = true }) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descId = useId();
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);

  useEffect(() => {
    onCloseRef.current = onClose;
    dismissibleRef.current = dismissible;
  });

  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const panel = panelRef.current;
    const first = panel?.querySelector('[data-autofocus]') ?? panel?.querySelector(FOCUSABLE);
    first?.focus();

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    const handleKey = (event) => {
      if (event.key === 'Escape' && dismissibleRef.current) {
        event.stopPropagation();
        onCloseRef.current();
      }
      if (event.key === 'Tab' && panel) {
        const items = [...panel.querySelectorAll(FOCUSABLE)];
        if (items.length === 0) return;
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        if (event.shiftKey && document.activeElement === firstItem) {
          event.preventDefault();
          lastItem.focus();
        } else if (!event.shiftKey && document.activeElement === lastItem) {
          event.preventDefault();
          firstItem.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div
        className="absolute inset-0 animate-fade-in bg-linear-to-b from-emerald-950/40 to-ink/60-[2px]"
        onClick={() => dismissible && onClose()}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="relative flex max-h-[88dvh] w-full max-w-md animate-sheet-in flex-col overflow-hidden rounded-t-[2rem] bg-surface shadow-float sm:rounded-[2rem]"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        <div className="flex items-start gap-3 px-5 pb-2 pt-3 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-gradient font-display text-xl font-semibold leading-snug">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-0.5 text-sm text-muted">
                {description}
              </p>
            )}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas"
              aria-label="ปิด"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="overflow-y-auto px-5 pb-2">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] pt-3 sm:flex-row sm:justify-end sm:pb-5">
            {footer}
          </div>
        )}
        {!footer && <div className="pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sm:pb-5" />}
      </div>
    </div>
  );
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_DURATION = 3200;

const variants = {
  success: {
    icon: CircleCheck,
    className: 'border-emerald-200 bg-linear-to-r from-emerald-50 to-white',
    iconClass: 'bg-linear-to-br from-emerald-400 to-teal-600 text-white',
    label: 'สำเร็จ',
  },
  error: {
    icon: CircleAlert,
    className: 'border-orange-200 bg-linear-to-r from-orange-50 to-white',
    iconClass: 'bg-linear-to-br from-orange-400 to-red-600 text-white',
    label: 'แจ้งเตือน',
  },
  info: {
    icon: Info,
    className: 'border-sky-200 bg-linear-to-r from-sky-50 to-white',
    iconClass: 'bg-linear-to-br from-sky-400 to-blue-600 text-white',
    label: 'ข้อมูล',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (message, type = 'info') => {
      counter.current += 1;
      const id = counter.current;
      // แสดงไม่เกิน 2 ข้อความพร้อมกัน เพื่อไม่ให้บังหน้าจอมือถือ
      setToasts((list) => [...list.slice(-1), { id, message, type }]);
      timers.current.set(id, setTimeout(() => dismiss(id), TOAST_DURATION));
    },
    [dismiss],
  );

  useEffect(() => {
    const activeTimers = timers.current;
    return () => activeTimers.forEach(clearTimeout);
  }, []);

  const value = useMemo(
    () => ({
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'error'),
      info: (message) => show(message, 'info'),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
      >
        {toasts.map((toast) => {
          const variant = variants[toast.type];
          const Icon = variant.icon;
          return (
            <div
              key={toast.id}
              role={toast.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto flex w-full max-w-sm animate-toast-in items-center gap-3 rounded-2xl border-2 px-3 py-2.5 shadow-float ${variant.className}`}
            >
              <span className={`grid size-9 shrink-0 animate-pop-in place-items-center rounded-xl shadow-md ${variant.iconClass}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <p className="min-w-0 flex-1 text-sm font-medium leading-relaxed text-ink">
                <span className="sr-only">{variant.label}: </span>
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="-m-1.5 grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas"
                aria-label="ปิดข้อความแจ้งเตือน"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within <ToastProvider>');
  return context;
}

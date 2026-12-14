import { CloudOff, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';

const lastSyncFormat = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/**
 * แถบสถานะการเชื่อมต่อ (ลอยเหนือเมนูด้านล่าง) — แสดงเฉพาะเมื่อมีเรื่องที่ผู้ใช้ควรรู้:
 * - ออฟไลน์: ข้อมูลใหม่เก็บไว้ในเครื่อง จะส่งขึ้นระบบอัตโนมัติเมื่อกลับมาออนไลน์
 * - มีรายการรอซิงค์ขณะออนไลน์: กำลังส่งขึ้นระบบ
 */
export default function SyncStatus() {
  const { syncStatus, sync } = useApp();
  const { connection, pendingCount, syncing, lastSyncedAt } = syncStatus;

  const offline = connection === 'offline';
  if (!offline && pendingCount === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-40 flex justify-center px-4">
      <button
        type="button"
        onClick={() => sync()}
        role="status"
        aria-live="polite"
        className={`pointer-events-auto flex max-w-sm animate-toast-in items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-card ${
          offline ? 'border-amber-300 bg-warning-light text-warning' : 'border-sky-200 bg-sky-50 text-sky-700'
        }`}
      >
        {offline ? (
          <CloudOff className="size-4 shrink-0" aria-hidden="true" />
        ) : (
          <RefreshCw className={`size-4 shrink-0 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
        )}
        <span>
          {offline ? `ออฟไลน์ · ข้อมูลเมื่อ ${lastSyncFormat.format(lastSyncedAt)}` : 'กำลังซิงค์'}
          {pendingCount > 0 ? ` · รอส่งขึ้นระบบ ${pendingCount} รายการ` : offline ? '' : ' · ข้อมูลใหม่จะเก็บไว้ในเครื่องก่อน'}
        </span>
      </button>
    </div>
  );
}

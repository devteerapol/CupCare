import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { initialRewards, initialUser } from '../data/mockData';
import { POINTS_PER_CUP, buildPointTransactions, summarizePoints } from '../utils/points';
import { getNowParts } from '../utils/formatDate';
import { getMemberTier } from '../utils/memberTier';
import { ApiError, clientId, fetchState, postReset, postSync } from '../lib/api';
import { useToast } from './ToastContext';

const AppContext = createContext(null);

// ผู้ใช้ปัจจุบัน (ยังไม่มีระบบเข้าสู่ระบบจริง จึงใช้สมาชิกตัวอย่าง)
const USER_ID = initialUser.id;

// ข้อมูลที่เก็บในเบราว์เซอร์:
// - CACHE_KEY: ข้อมูลล่าสุดจาก Server ใช้แสดงผลทันทีตอนเปิดแอป / ตอนออฟไลน์
// - QUEUE_KEY: รายการที่ยังส่งขึ้น Server ไม่สำเร็จ (Offline Queue) — ห้ามหายจนกว่า Server ยืนยัน
const CACHE_KEY = `cupcare-cache-v1:${USER_ID}`;
const QUEUE_KEY = `cupcare-queue-v1:${USER_ID}`;
const LEGACY_KEY = 'cupcare-demo-v1';
const RETRY_INTERVAL = 15000;

const emptyQueue = () => ({ cups: [], redemptions: [] });

function readJson(key) {
  try {
    return JSON.parse(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // บันทึกไม่ได้ (เช่น โหมดส่วนตัว) -> ข้อมูลยังอยู่ในหน่วยความจำจนกว่าจะปิดหน้า
  }
}

function loadSnapshot() {
  const saved = readJson(CACHE_KEY);
  if (saved?.user && Array.isArray(saved.rewards) && Array.isArray(saved.cupHistory) && Array.isArray(saved.redemptions)) {
    return { ...saved, loaded: true };
  }
  // ยังไม่เคยโหลดจาก Server -> แสดงข้อมูลผู้ใช้/รางวัลตั้งต้นไปก่อน ประวัติว่าง
  return { user: initialUser, rewards: initialRewards, cupHistory: [], redemptions: [], loaded: false };
}

function loadQueue() {
  const saved = readJson(QUEUE_KEY);
  if (saved && Array.isArray(saved.cups) && Array.isArray(saved.redemptions)) return saved;
  return emptyQueue();
}

const byNewest = (a, b) => `${b.date} ${b.time} ${b.id}`.localeCompare(`${a.date} ${a.time} ${a.id}`);

/** รวมข้อมูลจาก Server กับรายการที่ยังรอซิงค์ (pending) เพื่อแสดงผลเป็นชุดเดียว */
function mergeState(snapshot, queue) {
  const cupIds = new Set(snapshot.cupHistory.map((cup) => cup.id));
  const sessionIds = new Set(snapshot.cupHistory.map((cup) => cup.sessionId));
  const redemptionIds = new Set(snapshot.redemptions.map((r) => r.id));
  return {
    cupHistory: [
      ...queue.cups.filter((cup) => !cupIds.has(cup.id) && !sessionIds.has(cup.sessionId)).map((cup) => ({ ...cup, pending: true })),
      ...snapshot.cupHistory,
    ].sort(byNewest),
    redemptions: [
      ...queue.redemptions.filter((r) => !redemptionIds.has(r.id)).map((r) => ({ ...r, pending: true })),
      ...snapshot.redemptions,
    ].sort(byNewest),
  };
}

export function AppProvider({ children }) {
  const toast = useToast();
  const [snapshot, setSnapshot] = useState(loadSnapshot);
  const [queue, setQueueState] = useState(loadQueue);
  // online = ติดต่อ Server ได้ / offline = ติดต่อไม่ได้ (ข้อมูลใหม่เข้าคิวในเครื่อง)
  const [connection, setConnection] = useState('connecting');
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  // ref ใช้อ่านค่าล่าสุดแบบ synchronous (กันกดซ้ำ / ตรวจคะแนนก่อน React re-render)
  const snapshotRef = useRef(snapshot);
  const queueRef = useRef(queue);
  const syncStateRef = useRef({ running: false, again: false });
  // ผู้ฟังเหตุการณ์จากเครื่องรับแก้วจริง (หน้า "แลกแก้ว" สมัครฟังผ่าน onMachineEvent)
  const machineListenersRef = useRef(new Set());
  const connectionRef = useRef(connection);
  useEffect(() => {
    connectionRef.current = connection;
  }, [connection]);

  const applySnapshot = useCallback((state) => {
    const next = { ...state, loaded: true };
    snapshotRef.current = next;
    setSnapshot(next);
    writeJson(CACHE_KEY, state);
    setLastSyncedAt(Date.now());
  }, []);

  const updateQueue = useCallback((updater) => {
    const next = updater(queueRef.current);
    queueRef.current = next;
    writeJson(QUEUE_KEY, next);
    setQueueState(next);
  }, []);

  /** แจ้งผลรายการที่ Server ปฏิเสธ (เช่น ใช้คะแนนตอนออฟไลน์แต่คะแนนไม่พอ) */
  const reportRejected = useCallback(
    (results) => {
      for (const item of results.redemptions) {
        if (item.status !== 'rejected') continue;
        if (item.reason === 'insufficient') {
          toast.error(`ยกเลิกการใช้คะแนน "${item.rewardName ?? 'สิทธิประโยชน์'}" เพราะคะแนนไม่เพียงพอ`);
        } else {
          toast.error('มีรายการใช้คะแนนที่บันทึกไม่ได้ ระบบยกเลิกรายการนั้นแล้ว');
        }
      }
      if (results.cups.some((item) => item.status === 'rejected')) {
        toast.error('มีรายการแลกแก้วที่ข้อมูลไม่ถูกต้อง ระบบไม่สามารถบันทึกได้');
      }
    },
    [toast],
  );

  /**
   * ซิงค์กับ Server:
   * - มีรายการค้างในคิว -> ส่งทั้งหมดขึ้น /api/sync (Server ใช้ ON CONFLICT DO NOTHING จึงส่งซ้ำได้ปลอดภัย)
   * - ไม่มีรายการค้าง -> โหลดข้อมูลล่าสุด
   * ถ้ากำลังซิงค์อยู่แล้ว จะทำซ้ำอีกรอบหลังรอบปัจจุบันจบ (ไม่ส่งพร้อมกันหลายคำขอ)
   */
  const sync = useCallback(async () => {
    const control = syncStateRef.current;
    if (control.running) {
      control.again = true;
      return;
    }
    control.running = true;
    setSyncing(true);
    try {
      do {
        control.again = false;
        const pending = queueRef.current;
        if (pending.cups.length || pending.redemptions.length) {
          const { results, state } = await postSync({ userId: USER_ID, cups: pending.cups, redemptions: pending.redemptions });
          // ลบออกจากคิวเฉพาะรายการที่ Server ตอบกลับแล้ว (inserted / duplicate / rejected)
          const done = new Set([...results.cups, ...results.redemptions].map((item) => item.id));
          updateQueue((current) => ({
            cups: current.cups.filter((cup) => !done.has(cup.id)),
            redemptions: current.redemptions.filter((r) => !done.has(r.id)),
          }));
          applySnapshot(state);
          reportRejected(results);
        } else {
          applySnapshot(await fetchState(USER_ID));
        }
        setConnection('online');
      } while (control.again);
    } catch (err) {
      // 4xx = Server ตอบได้แต่ข้อมูลผิด / อื่น ๆ = เชื่อมต่อไม่ได้ -> เก็บคิวไว้ลองใหม่
      if (!(err instanceof ApiError && err.status >= 400 && err.status < 500)) setConnection('offline');
      console.warn('[sync] failed:', err.message);
    } finally {
      control.running = false;
      setSyncing(false);
    }
  }, [applySnapshot, updateQueue, reportRejected]);

  // ---------- Real-time + Auto-Sync ----------
  useEffect(() => {
    window.localStorage.removeItem(LEGACY_KEY);

    // เริ่มด้วย HTTP long-polling แล้วอัปเกรดเป็น WebSocket เมื่อทำได้ (ค่าเริ่มต้นของ socket.io)
    // ผ่าน proxy / Cloudflare ได้แน่นอนกว่าการบังคับ WebSocket อย่างเดียว
    const socket = io({ reconnectionDelayMax: 10000 });
    socket.on('connect', () => {
      socket.emit('subscribe', USER_ID);
      sync(); // เพิ่งต่อได้ (หรือต่อกลับมาได้) -> ส่งคิวที่ค้างทันที
    });
    // socket หลุด/ต่อไม่ได้ ไม่ได้แปลว่าออฟไลน์เสมอไป -> ให้ผลของการเรียก HTTP (sync) เป็นตัวตัดสินสถานะ
    socket.on('disconnect', () => sync());
    socket.on('data:changed', () => sync()); // อีกเครื่องบันทึกข้อมูล -> โหลดใหม่
    // เครื่องรับแก้ว (ESP32) สแกน QR / รับแก้วเสร็จ / ยกเลิก
    socket.on('machine:session', (event) => {
      machineListenersRef.current.forEach((listener) => listener(event));
    });

    const onOnline = () => sync();
    const onOffline = () => setConnection('offline');
    const onVisible = () => document.visibilityState === 'visible' && sync();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);

    // สำรอง: ลองส่งคิวซ้ำเป็นระยะ เผื่อไม่ได้รับเหตุการณ์ online
    const timer = setInterval(() => {
      const pending = queueRef.current;
      if (pending.cups.length || pending.redemptions.length || !socket.connected) sync();
    }, RETRY_INTERVAL);

    sync();

    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
      socket.disconnect();
    };
  }, [sync]);

  // ---------- ข้อมูลที่แสดงผล (Server + รายการรอซิงค์) ----------
  const merged = useMemo(() => mergeState(snapshot, queue), [snapshot, queue]);
  const pointTransactions = useMemo(
    () => buildPointTransactions(merged.cupHistory, merged.redemptions),
    [merged],
  );
  const pointSummary = useMemo(() => summarizePoints(pointTransactions), [pointTransactions]);
  const memberTier = useMemo(() => getMemberTier(pointSummary.earned), [pointSummary.earned]);
  const cupStats = useMemo(
    () => ({
      totalCups: merged.cupHistory.reduce((sum, cup) => sum + cup.quantity, 0),
      totalPoints: merged.cupHistory.reduce((sum, cup) => sum + cup.pointsEarned, 0),
      sessions: merged.cupHistory.length,
    }),
    [merged.cupHistory],
  );

  /**
   * บันทึกการแลกแก้วสำเร็จของรายการใช้งานเครื่อง 1 ครั้ง (machine session)
   * เข้าคิวในเครื่องก่อนเสมอ (ไม่หายแม้เน็ตหลุด) แล้วส่งขึ้น Server ทันทีถ้าเชื่อมต่อได้
   * sessionId ใช้กันการเพิ่มคะแนนซ้ำ ทั้งในเครื่องและที่ฐานข้อมูล (UNIQUE)
   * @returns {{ ok: true, duplicate: boolean, queued?: boolean, record }}
   */
  const recordCupReturn = useCallback(
    ({ sessionId, quantity, machineId = 'CC-M01' }) => {
      const current = mergeState(snapshotRef.current, queueRef.current);
      const existing = current.cupHistory.find((cup) => cup.sessionId === sessionId);
      if (existing) return { ok: true, duplicate: true, record: existing };

      const now = new Date();
      const { date, time } = getNowParts(now);
      const record = {
        id: clientId('CUP'),
        sessionId,
        date,
        time,
        occurredAt: now.toISOString(),
        quantity,
        machineId,
        pointsEarned: quantity * POINTS_PER_CUP,
        status: 'success',
      };
      updateQueue((q) => ({ ...q, cups: [...q.cups, record] }));
      sync();
      return { ok: true, duplicate: false, queued: connectionRef.current !== 'online', record };
    },
    [updateQueue, sync],
  );

  /**
   * ใช้คะแนนรับสิทธิประโยชน์ — ตรวจคะแนนในเครื่องก่อน แล้ว Server ตรวจซ้ำอีกครั้งตอนบันทึก
   * @returns {{ ok: true, queued: boolean, redemption } | { ok: false, reason: 'not-found' | 'insufficient', shortfall?: number }}
   */
  const redeemReward = useCallback(
    (rewardId) => {
      const snap = snapshotRef.current;
      const reward = snap.rewards.find((item) => item.id === rewardId);
      if (!reward) return { ok: false, reason: 'not-found' };

      const current = mergeState(snap, queueRef.current);
      const { balance } = summarizePoints(buildPointTransactions(current.cupHistory, current.redemptions));
      if (reward.pointsRequired > balance) {
        return { ok: false, reason: 'insufficient', shortfall: reward.pointsRequired - balance };
      }

      const now = new Date();
      const { date, time } = getNowParts(now);
      const redemption = {
        id: clientId('RDM'),
        rewardId: reward.id,
        rewardName: reward.name,
        pointsUsed: reward.pointsRequired,
        date,
        time,
        occurredAt: now.toISOString(),
      };
      updateQueue((q) => ({ ...q, redemptions: [...q.redemptions, redemption] }));
      sync();
      return { ok: true, queued: connectionRef.current !== 'online', redemption };
    },
    [updateQueue, sync],
  );

  /**
   * ออกจากโหมดทดลอง: ถ้า Server เปิดให้รีเซ็ต (ALLOW_DEMO_RESET=true) จะคืนประวัติเป็นข้อมูลตัวอย่าง
   * ถ้าไม่เปิด จะไม่ลบข้อมูลใด ๆ (ข้อมูลจริงในฐานข้อมูลปลอดภัย)
   * @returns {Promise<{ ok: boolean, reason?: 'disabled' | 'offline' }>}
   */
  const resetDemo = useCallback(async () => {
    try {
      const { state } = await postReset(USER_ID);
      updateQueue(emptyQueue);
      applySnapshot(state);
      return { ok: true };
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) return { ok: false, reason: 'disabled' };
      return { ok: false, reason: 'offline' };
    }
  }, [updateQueue, applySnapshot]);

  /** สมัครรับเหตุการณ์จากเครื่องรับแก้ว คืนฟังก์ชันยกเลิกการสมัคร */
  const onMachineEvent = useCallback((listener) => {
    const listeners = machineListenersRef.current;
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);

  const value = useMemo(
    () => ({
      user: snapshot.user,
      rewards: snapshot.rewards,
      cupHistory: merged.cupHistory,
      redemptions: merged.redemptions,
      pointTransactions,
      points: pointSummary.balance,
      pointSummary,
      memberTier,
      cupStats,
      recordCupReturn,
      redeemReward,
      resetDemo,
      sync,
      onMachineEvent,
      syncStatus: {
        connection,
        syncing,
        loaded: snapshot.loaded,
        lastSyncedAt,
        pendingCount: queue.cups.length + queue.redemptions.length,
      },
    }),
    [snapshot, merged, pointTransactions, pointSummary, memberTier, cupStats, recordCupReturn, redeemReward, resetDemo, sync, onMachineEvent, connection, syncing, lastSyncedAt, queue],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within <AppProvider>');
  return context;
}

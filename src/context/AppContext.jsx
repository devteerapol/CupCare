import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import {
  initialCupHistory,
  initialPointTransactions,
  initialRedemptions,
  initialRewards,
  initialUser,
} from '../data/mockData';
import { POINTS_PER_CUP, nextId, summarizePoints } from '../utils/points';
import { getNowParts } from '../utils/formatDate';
import { getMemberTier } from '../utils/memberTier';

const AppContext = createContext(null);

// เก็บข้อมูลที่ผู้ใช้ทำในโหมดทดลองไว้ในเบราว์เซอร์ (localStorage) เพื่อไม่ให้หายเมื่อรีเฟรชหน้า
// เก็บเฉพาะประวัติ (แลกแก้ว / ใช้คะแนน / รายการคะแนน) — ข้อมูลผู้ใช้และรางวัลอ่านจาก mockData เสมอ
// เปลี่ยนเลขเวอร์ชันเมื่อแก้โครงสร้างหรือข้อมูลตั้งต้นใน mockData เพื่อไม่ให้ข้อมูลเก่าที่เก็บไว้ค้าง
const STORAGE_KEY = 'cupcare-demo-v1';
const PERSISTED_KEYS = ['cupHistory', 'redemptions', 'pointTransactions'];

function createInitialState() {
  return {
    user: initialUser,
    rewards: initialRewards,
    cupHistory: initialCupHistory,
    redemptions: initialRedemptions,
    pointTransactions: initialPointTransactions,
  };
}

function loadState() {
  const initial = createInitialState();
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    // ใช้ข้อมูลที่เก็บไว้เฉพาะเมื่อรูปแบบถูกต้องครบทุกส่วน ไม่เช่นนั้นเริ่มจากข้อมูลตัวอย่าง
    if (saved && PERSISTED_KEYS.every((key) => Array.isArray(saved[key]))) {
      return { ...initial, ...Object.fromEntries(PERSISTED_KEYS.map((key) => [key, saved[key]])) };
    }
  } catch {
    // อ่านไม่ได้ (เช่น โหมดส่วนตัว หรือข้อมูลเสีย) -> ใช้ข้อมูลตัวอย่าง
  }
  return initial;
}

function saveState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(PERSISTED_KEYS.map((key) => [key, state[key]]))));
  } catch {
    // บันทึกไม่ได้ -> แอปยังใช้งานได้ตามปกติ เพียงแต่ข้อมูลจะหายเมื่อรีเฟรช
  }
}

function appReducer(state, action) {
  switch (action.type) {
    case 'RECORD_CUP_RETURN': {
      const { cupRecord, transaction } = action.payload;
      // ป้องกันซ้ำในระดับ reducer: รายการใช้งานเครื่องเดียวกันให้คะแนนได้ครั้งเดียว
      if (state.cupHistory.some((cup) => cup.sessionId === cupRecord.sessionId)) return state;
      return {
        ...state,
        cupHistory: [cupRecord, ...state.cupHistory],
        pointTransactions: [transaction, ...state.pointTransactions],
      };
    }
    case 'REDEEM_REWARD': {
      const { redemption, transaction } = action.payload;
      // ป้องกันซ้ำในระดับ reducer: ห้ามคะแนนติดลบไม่ว่ากรณีใด
      if (transaction.points > summarizePoints(state.pointTransactions).balance) return state;
      return {
        ...state,
        redemptions: [redemption, ...state.redemptions],
        pointTransactions: [transaction, ...state.pointTransactions],
      };
    }
    case 'RESET_DEMO':
      return createInitialState();
    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, undefined, loadState);

  // เก็บ state ล่าสุดไว้ตรวจสอบแบบ synchronous ก่อน dispatch (เช่น ตรวจคะแนนก่อนแลก)
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
    saveState(state);
  }, [state]);

  const pointSummary = useMemo(() => summarizePoints(state.pointTransactions), [state.pointTransactions]);

  const memberTier = useMemo(() => getMemberTier(pointSummary.earned), [pointSummary.earned]);

  const cupStats = useMemo(
    () => ({
      totalCups: state.cupHistory.reduce((sum, cup) => sum + cup.quantity, 0),
      totalPoints: state.cupHistory.reduce((sum, cup) => sum + cup.pointsEarned, 0),
      sessions: state.cupHistory.length,
    }),
    [state.cupHistory],
  );

  /**
   * บันทึกการแลกแก้วสำเร็จของรายการใช้งานเครื่อง 1 ครั้ง (machine session)
   * ปัจจุบันถูกเรียกจากการจำลองในหน้า QR Code — ในอนาคตจะมาจากข้อมูลที่ Mini PC ส่งผ่าน Backend
   * sessionId ใช้กันการเพิ่มคะแนนซ้ำ: รายการเดียวกันบันทึกได้เพียงครั้งเดียว
   * @returns {{ ok: true, duplicate: boolean, record }}
   */
  const recordCupReturn = useCallback(({ sessionId, quantity, machineId = 'CC-M01' }) => {
    const current = stateRef.current;
    const existing = current.cupHistory.find((cup) => cup.sessionId === sessionId);
    if (existing) return { ok: true, duplicate: true, record: existing };

    const { date, time } = getNowParts();
    const cupRecord = {
      id: nextId('CUP', current.cupHistory),
      sessionId,
      date,
      time,
      quantity,
      machineId,
      pointsEarned: quantity * POINTS_PER_CUP,
      status: 'success',
    };
    const transaction = {
      id: `TXN-${cupRecord.id}`,
      type: 'earn',
      label: `แลกแก้วสำเร็จ ${quantity} ใบ`,
      points: cupRecord.pointsEarned,
      date,
      time,
      refId: cupRecord.id,
    };
    // อัปเดต ref ทันทีเพื่อให้การเรียกต่อเนื่องได้ id ไม่ซ้ำ
    stateRef.current = appReducer(current, { type: 'RECORD_CUP_RETURN', payload: { cupRecord, transaction } });
    dispatch({ type: 'RECORD_CUP_RETURN', payload: { cupRecord, transaction } });
    return { ok: true, duplicate: false, record: cupRecord };
  }, []);

  /**
   * ใช้คะแนนรับสิทธิประโยชน์ (จำลอง) — ตรวจคะแนนจาก state ปัจจุบันก่อนหักเสมอ
   * @returns {{ ok: true, redemption } | { ok: false, reason: 'not-found' | 'insufficient', shortfall?: number }}
   */
  const redeemReward = useCallback((rewardId) => {
    const current = stateRef.current;
    const reward = current.rewards.find((item) => item.id === rewardId);
    if (!reward) return { ok: false, reason: 'not-found' };

    const { balance } = summarizePoints(current.pointTransactions);
    if (reward.pointsRequired > balance) {
      return { ok: false, reason: 'insufficient', shortfall: reward.pointsRequired - balance };
    }

    const { date, time } = getNowParts();
    const redemption = {
      id: nextId('RDM', current.redemptions),
      rewardId: reward.id,
      rewardName: reward.name,
      pointsUsed: reward.pointsRequired,
      date,
      time,
    };
    const transaction = {
      id: `TXN-${redemption.id}`,
      type: 'redeem',
      label: reward.name,
      points: reward.pointsRequired,
      date,
      time,
      refId: redemption.id,
    };
    const action = { type: 'REDEEM_REWARD', payload: { redemption, transaction } };
    stateRef.current = appReducer(current, action);
    dispatch(action);
    return { ok: true, redemption };
  }, []);

  const resetDemo = useCallback(() => {
    stateRef.current = createInitialState();
    dispatch({ type: 'RESET_DEMO' });
  }, []);

  const value = useMemo(
    () => ({
      user: state.user,
      rewards: state.rewards,
      cupHistory: state.cupHistory,
      redemptions: state.redemptions,
      pointTransactions: state.pointTransactions,
      points: pointSummary.balance,
      pointSummary,
      memberTier,
      cupStats,
      recordCupReturn,
      redeemReward,
      resetDemo,
    }),
    [state, pointSummary, memberTier, cupStats, recordCupReturn, redeemReward, resetDemo],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within <AppProvider>');
  return context;
}

// ข้อมูลจำลองทั้งหมดของแอปอยู่ที่ไฟล์นี้ไฟล์เดียว (Single source of mock data)
// คะแนนคงเหลือ "ไม่ได้" เก็บเป็นตัวเลขตายตัว แต่คำนวณจาก pointTransactions เสมอ
// ดังนั้นหากแก้ประวัติการแลกแก้วหรือการใช้คะแนนด้านล่าง คะแนนทุกหน้าจะเปลี่ยนตามโดยอัตโนมัติ

import { POINTS_PER_CUP } from '../utils/points';

export const initialUser = {
  id: 'CC-0001',
  name: 'คุณผู้ใช้ตัวอย่าง',
  shortName: 'คุณผู้ใช้',
  phone: '08X-XXX-0001',
  email: 'demo@cupcare.example',
  memberSince: '2026-10-01',
};

export const machines = {
  'CC-M01': 'เครื่องต้นแบบ 01',
  'CC-M02': 'เครื่องต้นแบบ 02',
};

// ประวัติการแลกแก้วที่ระบบจำลองว่าสำเร็จ (เรียงล่าสุดก่อน)
const cupSessions = [
  { id: 'CUP-008', date: '2026-10-20', time: '10:30', quantity: 3, machineId: 'CC-M01' },
  { id: 'CUP-007', date: '2026-10-18', time: '15:20', quantity: 4, machineId: 'CC-M01' },
  { id: 'CUP-006', date: '2026-10-16', time: '08:45', quantity: 5, machineId: 'CC-M02' },
  { id: 'CUP-005', date: '2026-10-14', time: '16:17', quantity: 4, machineId: 'CC-M01' },
  { id: 'CUP-004', date: '2026-10-12', time: '11:30', quantity: 6, machineId: 'CC-M01' },
  { id: 'CUP-003', date: '2026-10-09', time: '13:05', quantity: 3, machineId: 'CC-M02' },
  { id: 'CUP-002', date: '2026-10-06', time: '09:40', quantity: 5, machineId: 'CC-M01' },
  { id: 'CUP-001', date: '2026-10-02', time: '17:10', quantity: 5, machineId: 'CC-M01' },
];

export const initialCupHistory = cupSessions.map((session) => ({
  ...session,
  pointsEarned: session.quantity * POINTS_PER_CUP,
  status: 'success',
}));

export const rewardCategories = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'drink', label: 'เครื่องดื่ม' },
  { id: 'discount', label: 'ส่วนลด' },
  { id: 'merch', label: 'ของที่ระลึก' },
];

export const initialRewards = [
  {
    id: 'RWD-001',
    name: 'เครื่องดื่มฟรี 1 แก้ว',
    description: 'เมนูที่ร่วมรายการ ขนาดปกติ (สิทธิประโยชน์ตัวอย่าง)',
    pointsRequired: 10,
    category: 'drink',
    illustration: 'drink',
  },
  {
    id: 'RWD-002',
    name: 'ส่วนลด 10%',
    description: 'ใช้กับร้านค้าที่ร่วมรายการ (คูปองส่วนลดตัวอย่าง)',
    pointsRequired: 15,
    category: 'discount',
    illustration: 'percent',
  },
  {
    id: 'RWD-004',
    name: 'คูปองส่วนลด 50 บาท',
    description: 'เมื่อซื้อครบ 150 บาท (สิทธิประโยชน์ตัวอย่าง)',
    pointsRequired: 20,
    category: 'discount',
    illustration: 'coupon',
  },
  {
    id: 'RWD-003',
    name: 'แก้วน้ำ Limited Edition',
    description: 'แก้วน้ำใช้ซ้ำลาย CupCare (ของรางวัลตัวอย่าง)',
    pointsRequired: 30,
    category: 'merch',
    illustration: 'tumbler',
  },
];

// ประวัติการใช้คะแนนรับสิทธิประโยชน์ที่เคยทำไว้ก่อนหน้า (ข้อมูลตัวอย่าง)
export const initialRedemptions = [
  {
    id: 'RDM-001',
    rewardId: 'RWD-001',
    rewardName: 'เครื่องดื่มฟรี 1 แก้ว',
    pointsUsed: 10,
    date: '2026-10-15',
    time: '10:20',
  },
];

// สร้างรายการคะแนนเข้า/ออกจากประวัติด้านบน เพื่อให้ข้อมูลสอดคล้องกันเสมอ
export const initialPointTransactions = [
  ...initialCupHistory.map((cup) => ({
    id: `TXN-${cup.id}`,
    type: 'earn',
    label: `แลกแก้วสำเร็จ ${cup.quantity} ใบ`,
    points: cup.pointsEarned,
    date: cup.date,
    time: cup.time,
    refId: cup.id,
  })),
  ...initialRedemptions.map((redemption) => ({
    id: `TXN-${redemption.id}`,
    type: 'redeem',
    label: redemption.rewardName,
    points: redemption.pointsUsed,
    date: redemption.date,
    time: redemption.time,
    refId: redemption.id,
  })),
].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

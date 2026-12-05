// เงื่อนไขตัวอย่าง: แลกแก้วสำเร็จ 1 ใบ ได้ 1 คะแนน (ปรับได้ที่นี่ที่เดียว)
export const POINTS_PER_CUP = 1;

export function summarizePoints(transactions) {
  let earned = 0;
  let spent = 0;
  for (const txn of transactions) {
    if (txn.type === 'earn') earned += txn.points;
    else spent += txn.points;
  }
  return { earned, spent, balance: earned - spent };
}

export function formatPoints(value) {
  return value.toLocaleString('th-TH');
}

export function nextId(prefix, items) {
  const max = items.reduce((highest, item) => {
    const n = Number(item.id.split('-').pop());
    return Number.isFinite(n) && n > highest ? n : highest;
  }, 0);
  return `${prefix}-${String(max + 1).padStart(3, '0')}`;
}

/**
 * สร้างรายการคะแนนเข้า/ออกจากประวัติแลกแก้วและประวัติใช้คะแนน (เรียงล่าสุดก่อน)
 * ใช้ทั้งกับข้อมูลตัวอย่างและข้อมูลจาก Server เพื่อให้คะแนนคำนวณจากที่เดียวกันเสมอ
 */
export function buildPointTransactions(cupHistory, redemptions) {
  return [
    ...cupHistory.map((cup) => ({
      id: `TXN-${cup.id}`,
      type: 'earn',
      label: `แลกแก้วสำเร็จ ${cup.quantity} ใบ`,
      points: cup.pointsEarned,
      date: cup.date,
      time: cup.time,
      refId: cup.id,
      pending: cup.pending,
    })),
    ...redemptions.map((redemption) => ({
      id: `TXN-${redemption.id}`,
      type: 'redeem',
      label: redemption.rewardName,
      points: redemption.pointsUsed,
      date: redemption.date,
      time: redemption.time,
      refId: redemption.id,
      pending: redemption.pending,
    })),
  ].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
}

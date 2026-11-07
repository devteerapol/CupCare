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

const thaiDate = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
const thaiDateLong = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });

// แปลง "YYYY-MM-DD" เป็น Date ตามเวลาท้องถิ่น (เลี่ยงปัญหา timezone ของ new Date(string))
function parseDate(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** "2026-10-20" -> "20 ต.ค. 2569" */
export function formatThaiDate(isoDate, { long = false } = {}) {
  return (long ? thaiDateLong : thaiDate).format(parseDate(isoDate));
}

/** "2026-10-20", "10:30" -> "20 ต.ค. 2569 · 10:30 น." */
export function formatThaiDateTime(isoDate, time) {
  return `${formatThaiDate(isoDate)} · ${time} น.`;
}

export function getNowParts(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}

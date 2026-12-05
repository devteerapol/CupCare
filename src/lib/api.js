// ตัวเรียก API ของ CupCare Backend (server.js)
// ใช้ path แบบ relative เพราะหน้าเว็บและ API เสิร์ฟจากพอร์ตเดียวกัน (ตอน dev ใช้ proxy ของ Vite)
const REQUEST_TIMEOUT = 10000;

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    // ถ้าคำขอถูก redirect (เช่น Cloudflare Access หมดอายุ) ให้ถือว่าเชื่อมต่อไม่ได้ ข้อมูลยังอยู่ในคิว
    redirect: 'error',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const fetchState = (userId) => request(`/api/state?userId=${encodeURIComponent(userId)}`);

export const postSync = (payload) => request('/api/sync', { method: 'POST', body: payload });

export const postReset = (userId) => request('/api/reset', { method: 'POST', body: { userId } });

/** id ที่สร้างในเบราว์เซอร์ ใช้เป็น idempotency key (ส่งซ้ำกี่ครั้ง Server ก็บันทึกครั้งเดียว) */
export function clientId(prefix) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const random = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${random}`;
}

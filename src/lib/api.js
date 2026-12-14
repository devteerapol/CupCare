export const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const REQUEST_TIMEOUT = 10000;

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || `HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

export async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    credentials: 'include',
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

export const DEMO = import.meta.env.DEV && import.meta.env.MODE === 'demo';
export const fetchState = () => request('/api/state');

export const postSync = (payload) => request('/api/sync', { method: 'POST', body: payload });


/** id ที่สร้างในเบราว์เซอร์ ใช้เป็น idempotency key (ส่งซ้ำกี่ครั้ง Server ก็บันทึกครั้งเดียว) */
export function clientId(prefix) {
  const random = crypto.randomUUID();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${random}`;
}

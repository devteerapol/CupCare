// Cloudflare Pages Function: ส่งต่อทุกคำขอ /api/* ไปที่ cupdash (ผ่าน Cloudflare Tunnel)
// หน้าเว็บกับ API จึงอยู่โดเมนเดียวกัน — คุกกี้สมาชิกใช้ได้เลย ไม่ต้องตั้ง CORS และไม่ต้องตั้ง VITE_API_URL
//
// ตั้งค่าใน Cloudflare Pages > Settings > Variables:
//   API_ORIGIN = https://api.<โดเมนของคุณ>   (hostname ของ Tunnel ที่ชี้ไป http://<IP CT 100>:3000)
export async function onRequest({ request, env }) {
  const origin = (env.API_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!origin) {
    return Response.json({ error: 'API_ORIGIN is not set', message: 'ยังไม่ได้ตั้งค่า API_ORIGIN ใน Cloudflare Pages' }, { status: 503 });
  }

  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  headers.set('x-forwarded-host', url.host);
  headers.set('x-forwarded-proto', 'https');

  // ไม่ตามรีไดเรกต์และไม่แก้ body — SSE (/api/stream) ส่งผ่านแบบสตรีมได้ตามเดิม
  return fetch(new Request(origin + url.pathname + url.search, {
    method: request.method,
    headers,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    redirect: 'manual',
  }));
}

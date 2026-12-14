// Service Worker ของ CupCare: ทำให้ "เปิด/รีเฟรชหน้าเว็บได้แม้เน็ตหลุด"
// - หน้าเว็บ (HTML): ดึงจากเน็ตก่อน ถ้าไม่ได้ใช้ฉบับที่แคชไว้ (network-first)
// - ไฟล์ใน /assets/ (มี hash ในชื่อ) และฟอนต์: ใช้แคชก่อน (cache-first)
// - /api และ /socket.io: ไม่แคชเด็ดขาด (ข้อมูลสดเท่านั้น — ตอนออฟไลน์แอปใช้คิวใน localStorage แทน)
const CACHE = 'cupcare-shell-v2';
const SHELL = ['/', '/favicon.svg'];

// เก็บไฟล์ JS/CSS ที่หน้าแรกใช้ไว้ตั้งแต่ติดตั้ง — เปิดเว็บครั้งแรกแล้วเน็ตหลุด ก็ยังเปิดซ้ำได้
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  const html = await (await cache.match('/')).text();
  const assets = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  await cache.addAll([...new Set(assets)]);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && response.type === 'basic') cache.put(fallbackUrl ?? request, response.clone());
    return response;
  } catch (err) {
    const cached = (await cache.match(request)) ?? (fallbackUrl && (await cache.match(fallbackUrl)));
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/socket.io/')) return;
    if (request.mode === 'navigate') {
      // ทุกเส้นทางของแอป (/history, /my-qr ...) ใช้ index.html เดียวกัน
      event.respondWith(networkFirst(request, '/'));
      return;
    }
    if (url.pathname.startsWith('/assets/')) {
      event.respondWith(cacheFirst(request));
      return;
    }
    event.respondWith(networkFirst(request));
    return;
  }

  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request));
  }
});

# คู่มือ Deploy CupCare (Cloudflare Pages + cupdash บน Proxmox)

```
มือถือผู้ใช้ ──https──> Cloudflare Pages (หน้าเว็บ CupCare, dist/)
                         └─ /api/* ──> Pages Function (functions/api/[[path]].js)
                                         │ https://api.<โดเมน>
                                         ▼
                              Cloudflare Tunnel ──> cloudflared (CT 100)
                                                      │ http://localhost:3000
                                                      ▼
                                           CT 100: cupdash (systemd)  <── บอร์ด ESP32 ในวง LAN
                                           ├─ แดชบอร์ดเจ้าของ  ├─ /api   http://<IP CT 100>:3000
                                                      │ 5432
                                                      ▼
                                           CT 101: PostgreSQL (database: cupcare)
```

- หน้าเว็บกับ `/api` อยู่โดเมนเดียวกัน (Pages Function ส่งต่อให้) — คุกกี้สมาชิกใช้ได้เลย ไม่ต้องตั้ง `CORS_ORIGIN` หรือ `VITE_API_URL`
- บอร์ด ESP32 คุยกับ cupdash ตรง ๆ ในวง LAN — เน็ตบ้านหลุด เครื่องรับแก้วยังสแกนได้
- มือถือสร้าง QR เองได้แม้ไม่มีเน็ต และแสดงข้อมูลล่าสุดที่เก็บไว้

## 1. cupdash บน CT 100

ดูวิธีติดตั้งและอัปเดตใน README ของ repo cupdash — ติดตั้งเป็น systemd service ชื่อ `cupdash` (ไฟล์ตั้งค่า `/opt/cupdash/.env`)

```bash
systemctl status cupdash
journalctl -u cupdash -f
```

ตั้ง IP ของ CT 100 ให้คงที่ (DHCP reservation ในเราเตอร์ หรือ `pct set 100 --net0 ...,ip=192.168.88.x/24,gw=...`) เพราะบอร์ด ESP32 ชี้มาที่ IP นี้

## 2. Cloudflare Tunnel (ต้องมีโดเมนที่ใช้ DNS ของ Cloudflare)

1. Cloudflare Dashboard > **Zero Trust** > Networks > **Tunnels** > Create a tunnel > **Cloudflared** > ตั้งชื่อ `cupcare`
2. เลือก Debian / 64-bit แล้วคัดลอกคำสั่งติดตั้ง (มี token ของ tunnel อยู่ในคำสั่ง — อย่าแชร์)
3. เปิด Proxmox > CT 100 > **Console** แล้ววางคำสั่งนั้น
4. หน้า Public Hostname: Subdomain `api` · Domain `<โดเมนของคุณ>` · Service **HTTP** `localhost:3000`
5. ทดสอบ: เปิด `https://api.<โดเมน>/api/health` ต้องได้ `{"db":"up","ok":true}`

> แดชบอร์ดเจ้าของจะเปิดได้จากอินเทอร์เน็ตที่ `https://api.<โดเมน>/` (มีรหัสผ่าน `ADMIN_PASSWORD` กันไว้)
> ถ้าอยากให้เปิดได้เฉพาะคนที่กำหนด ใช้ Cloudflare Access ครอบเส้นทาง `/` (ยกเว้น `/api/*`)

## 3. Cloudflare Pages (หน้าเว็บ CupCare)

1. Cloudflare Dashboard > **Workers & Pages** > Create > **Pages** > Connect to Git > เลือก repo `CupCare`
2. ตั้งค่า build
   - Framework preset: **Vite** (หรือ None)
   - Build command: `npm run build`
   - Build output directory: `dist`
3. Environment variables (Production)
   - `API_ORIGIN` = `https://api.<โดเมน>`
4. Save and Deploy — Cloudflare ใช้ Node ตามไฟล์ `.node-version` และเห็นโฟลเดอร์ `functions/` เอง
5. (แนะนำ) Custom domains > ผูก `app.<โดเมน>`

ทดสอบ: เปิด `https://app.<โดเมน>/api/health` ต้องได้ `{"db":"up","ok":true}` แล้วสมัครสมาชิก > หน้าแลกแก้วต้องขึ้น QR

ทุกครั้งที่ push ขึ้น branch ที่ตั้งเป็น Production Cloudflare จะ build และ deploy ใหม่ให้เอง

## 3b. หรือใช้ Vercel แทน Cloudflare Pages

`vercel.json` ตั้งไว้แล้ว: `/api/*` ส่งต่อไปที่ `https://api.starxsystems.com` และเส้นทางอื่นของแอปได้ `index.html`
(Vercel ไม่ใช้ `functions/` กับ `_redirects` — สองอย่างนั้นสำหรับ Cloudflare)

1. Vercel > Add New > Project > Import repo `CupCare` (Framework: Vite)
2. Production Branch ต้องเป็น branch ที่มี `vercel.json` (Settings > Git)
3. ทดสอบ: `https://<โปรเจกต์>.vercel.app/api/health` ต้องได้ `{"db":"up","ok":true}`

ถ้าเปลี่ยนโดเมนของ API ให้แก้ `destination` ใน `vercel.json` แล้ว push

## 4. หลังขึ้นระบบ

- ออก key ให้เครื่องรับแก้ว (ใน CT 100): `cupdash machine-key CC-M01 "ชื่อ/ตำแหน่งเครื่อง"` แล้วใส่ค่าที่ได้ในบอร์ด ESP32
- แคบ `pg_hba.conf` ใน CT 101 เหลือเฉพาะ IP ของ CT 100 (และ `127.0.0.1` สำหรับ Adminer)
- สำรองฐานข้อมูลเป็นประจำ: `su postgres -c "pg_dump -d cupcare" > /var/backups/cupcare/$(date +%F).sql`

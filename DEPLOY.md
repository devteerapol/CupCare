# คู่มือ Deploy CupCare บน Proxmox (LXC 100 + PostgreSQL LXC 102 + Cloudflare Tunnel)

```
มือถือผู้ใช้ ──https──> Cloudflare ──Tunnel──> cloudflared (เครื่องแม่ pve)
                                                   │ http://<IP LXC 100>:3000
                                                   ▼
                                      LXC 100: node server.js (pm2)
                                      ├─ หน้าเว็บ (dist/)  ├─ /api  └─ /socket.io
                                                   │ 5432
                                                   ▼
                                      LXC 102: PostgreSQL (database: cupcare)
```

## 0. เตรียม PostgreSQL (LXC 102) — ทำครั้งเดียว

แนะนำให้สร้าง user แยกสำหรับแอป แทนการใช้ `postgres` (ถ้าโค้ดรั่ว ความเสียหายจำกัดแค่ DB นี้)

```bash
# ใน LXC 102
su - postgres -c psql
```

```sql
CREATE USER cupcare WITH PASSWORD 'ตั้งรหัสผ่านยาว ๆ';
ALTER DATABASE cupcare OWNER TO cupcare;
\c cupcare
GRANT ALL ON SCHEMA public TO cupcare;
\q
```

แนะนำให้แคบ `pg_hba.conf` จาก `0.0.0.0/0` เหลือเฉพาะ IP ของ LXC 100 (และใช้ `scram-sha-256`):

```
host  cupcare  cupcare  <IP LXC 100>/32  scram-sha-256
host  all      postgres 127.0.0.1/32     scram-sha-256   # สำหรับ Adminer ในเครื่องเดียวกัน
```

```bash
systemctl reload postgresql
```

> ตารางทั้งหมด (`users`, `rewards`, `cup_returns`, `redemptions`) และข้อมูลตั้งต้น **server.js สร้างให้อัตโนมัติ** ตอนเริ่มทำงานครั้งแรก ไม่ต้องรัน SQL เอง

## 1. ติดตั้ง Node.js 22 + git + pm2 (LXC 100)

```bash
# ใน LXC 100 (Debian) — รันด้วย root
apt update && apt install -y curl git ca-certificates
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
node -v        # ต้องได้ v22.x ขึ้นไป (Vite 8 ต้องใช้ 22+)
npm install -g pm2
```

ทดสอบว่า LXC 100 ต่อ PostgreSQL ได้:

```bash
apt install -y postgresql-client
psql -h <IP LXC 102> -U cupcare -d cupcare -c 'select now();'
```

## 2. ดึงโค้ดจาก GitHub และ build

```bash
mkdir -p /opt && cd /opt
git clone https://github.com/devteerapol/CupCare.git cupcare
cd /opt/cupcare
cp .env.example .env
nano .env      # แก้ PGHOST / PGUSER / PGPASSWORD ให้ตรงกับข้อ 0
chmod 600 .env
npm ci         # ติดตั้งตาม package-lock.json
npm run build  # สร้างโฟลเดอร์ dist/
```

ทดลองรันก่อน 1 ครั้ง (ต้องเห็น `[db] ready` และ `CupCare running on http://0.0.0.0:3000`):

```bash
node server.js
# อีกหน้าต่าง: curl http://localhost:3000/api/health   -> {"ok":true,"db":"up",...}
# กด Ctrl+C เพื่อหยุด
```

## 3. ให้ pm2 รันตลอดเวลา + เปิดเองหลังรีบูต

```bash
cd /opt/cupcare
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup systemd      # คัดลอกคำสั่งที่มันพิมพ์ออกมาแล้วรัน (ถ้ารันเป็น root มักตั้งให้เลย)
```

คำสั่งที่ใช้บ่อย:

```bash
pm2 status
pm2 logs cupcare          # ดู log (Ctrl+C ออก)
pm2 restart cupcare
```

> ถ้า LXC 102 บูตช้ากว่า LXC 100 ไม่เป็นไร — server.js จะลองต่อฐานข้อมูลใหม่เรื่อย ๆ จนสำเร็จ
> แนะนำตั้ง Proxmox: LXC 102 → Options → Start at boot = Yes, Start/Shutdown order = 1 และ LXC 100 = 2

## 4. ชี้ `cupcare.starxsystems.com` ผ่าน Cloudflare Tunnel

หา IP ของ LXC 100 ก่อน (`ip -4 a` ใน LXC 100) — cloudflared รันบนเครื่องแม่ `pve` จึงต้องชี้ไปที่ IP นี้ (ไม่ใช่ 127.0.0.1)

**แบบ A — Tunnel จัดการผ่าน Dashboard (ติดตั้งด้วย token):**
Cloudflare Zero Trust → Networks → Tunnels → เลือก tunnel → Public Hostname → Add
- Subdomain: `cupcare` · Domain: `starxsystems.com`
- Service: `HTTP` · URL: `<IP LXC 100>:3000`

**แบบ B — Tunnel ใช้ไฟล์ `config.yml` บน pve** (`/etc/cloudflared/config.yml`): เพิ่มบรรทัดใน `ingress` *ก่อน* กฎ `http_status:404` สุดท้าย

```yaml
ingress:
  - hostname: pve1.starxsystems.com
    service: https://127.0.0.1:8006
    originRequest:
      noTLSVerify: true
  - hostname: cupcare.starxsystems.com
    service: http://<IP LXC 100>:3000
  - service: http_status:404
```

```bash
cloudflared tunnel route dns <ชื่อ tunnel> cupcare.starxsystems.com
systemctl restart cloudflared
```

WebSocket (socket.io) ผ่าน Cloudflare Tunnel ได้เลยโดยไม่ต้องตั้งค่าเพิ่ม

**Cloudflare Access:** ถ้าตั้ง Access (Google Login) ครอบ `cupcare.starxsystems.com` ด้วย ทุกคนที่ใช้แอปต้อง login Google ก่อน
ถ้าต้องการให้ผู้ใช้ทั่วไปเข้าได้ ให้ **ไม่** ใส่ Access กับ subdomain นี้ (ปล่อย Access ไว้เฉพาะ `pve1` และ `db`)
กรณี Access หมดอายุระหว่างใช้งาน แอปจะมองว่า "ออฟไลน์" และเก็บข้อมูลไว้ในคิวจนกว่าจะ login ใหม่ — ข้อมูลไม่หาย

## 5. อัปเดตเวอร์ชันใหม่

```bash
cd /opt/cupcare
git pull
npm ci
npm run build
pm2 restart cupcare
```

## เครื่องรับแก้ว (ESP32)

หลังอัปเดตและ restart แล้ว ให้ออกรหัสประจำเครื่องบน LXC 100:

```bash
cd /opt/cupcare
node scripts/machine-key.js CC-M01 "เครื่องหน้าโรงอาหาร"
```

ESP32 ส่งตรงเข้า `http://<IP LXC 100>:3000` ในวง LAN (ไม่ผ่าน Cloudflare) รายละเอียดอยู่ใน [esp32/README.md](esp32/README.md)

## การทำงานตอนเน็ตหลุด (Offline Queue & Auto-Sync)

1. เปิดหน้าเว็บไว้ (หรือเคยเปิดมาแล้วครั้งหนึ่ง — Service Worker แคชหน้าเว็บไว้ให้รีเฟรชได้แม้ออฟไลน์)
2. เน็ตหลุด → แถบ **"ออฟไลน์ · รอส่งขึ้นระบบ N รายการ"** แสดงเหนือเมนูล่าง การสแกน/แลกแก้ว/ใช้คะแนน ยังทำได้ และเก็บไว้ใน `localStorage` (คีย์ `cupcare-queue-v1:<Member ID>`) พร้อมเวลาที่เกิดขึ้นจริง
3. เน็ตกลับมา (socket.io ต่อได้ / เหตุการณ์ `online` / ลองซ้ำทุก 15 วินาที) → ส่งทั้งคิวขึ้น `POST /api/sync`
4. Server บันทึกด้วย `ON CONFLICT DO NOTHING` (id และ `session_id` ห้ามซ้ำ) ส่งซ้ำกี่รอบก็บันทึกครั้งเดียว → ลบออกจากคิว → ยิง `data:changed` ให้ทุกเครื่องโหลดข้อมูลใหม่
5. การใช้คะแนนที่ทำตอนออฟไลน์ Server จะตรวจคะแนนคงเหลืออีกครั้ง ถ้าไม่พอจะยกเลิกและแจ้งผู้ใช้

## ตัวแปรใน `.env`

| ตัวแปร | ค่าเริ่มต้น | ความหมาย |
| --- | --- | --- |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | พอร์ตที่เปิดให้ cloudflared เข้ามา |
| `PGHOST` `PGPORT` `PGDATABASE` `PGUSER` `PGPASSWORD` | – | การเชื่อมต่อ PostgreSQL (หรือใช้ `DATABASE_URL`) |
| `APP_TZ` | `Asia/Bangkok` | เขตเวลาที่แสดงในประวัติ |
| `ALLOW_DEMO_RESET` | `false` | `true` = ปุ่ม "ออกจากโหมดทดลอง" ลบประวัติแล้วคืนข้อมูลตัวอย่าง (เปิดเฉพาะตอนสาธิต) |
| `CORS_ORIGIN` | อนุญาตทุก origin | จำกัด origin ได้ เช่น `https://cupcare.starxsystems.com` |

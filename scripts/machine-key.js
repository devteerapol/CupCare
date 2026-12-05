// ออกรหัสประจำเครื่องรับแก้ว (ESP32) ใหม่ — รหัสเดิมของเครื่องนั้นจะใช้ไม่ได้ทันที
//
//   node scripts/machine-key.js <machineId> ["ชื่อเครื่อง"]
//   node scripts/machine-key.js CC-M01 "เครื่องหน้าโรงอาหาร"
//   node scripts/machine-key.js --list               ดูรายชื่อเครื่อง
//   node scripts/machine-key.js --disable CC-M02     ปิดเครื่อง (เช่น เครื่องหาย)
//
// ฐานข้อมูลเก็บเฉพาะ SHA-256 ของรหัส — รหัสจริงแสดงครั้งเดียวตอนนี้ ให้นำไปใส่ในโค้ด ESP32
import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';

try {
  process.loadEnvFile();
} catch {
  // ไม่มี .env -> ใช้ environment variables ของระบบ
}

const ID_RE = /^[A-Za-z0-9_-]{3,32}$/;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || undefined, max: 1 });
const [arg1, arg2] = process.argv.slice(2);

async function main() {
  // ตาราง machines ถูกสร้างโดย server.js — ต้องเปิดเซิร์ฟเวอร์เวอร์ชันใหม่อย่างน้อย 1 ครั้งก่อน
  const { rows: exists } = await pool.query("SELECT to_regclass('public.machines') IS NOT NULL AS ok");
  if (!exists[0].ok) throw new Error('ยังไม่มีตาราง machines — รัน server.js (เวอร์ชันใหม่) ให้สร้างตารางก่อน');

  if (arg1 === '--list') {
    const { rows } = await pool.query(
      `SELECT id, name, active, key_hash IS NOT NULL AS has_key,
              to_char(last_seen_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI:SS') AS last_seen
         FROM machines ORDER BY id`,
    );
    console.table(rows);
    return;
  }

  if (arg1 === '--disable') {
    const { rowCount } = await pool.query('UPDATE machines SET active = false WHERE id = $1', [arg2]);
    console.log(rowCount ? `ปิดเครื่อง ${arg2} แล้ว` : `ไม่พบเครื่อง ${arg2}`);
    return;
  }

  if (!arg1 || !ID_RE.test(arg1)) {
    console.log('วิธีใช้: node scripts/machine-key.js <machineId> ["ชื่อเครื่อง"]   (เช่น CC-M01)');
    process.exitCode = 1;
    return;
  }

  const key = randomBytes(24).toString('base64url'); // 32 ตัวอักษร
  const hash = createHash('sha256').update(key).digest('hex');
  const { rows } = await pool.query(
    `INSERT INTO machines (id, name, key_hash, active) VALUES ($1, $2, $3, true)
     ON CONFLICT (id) DO UPDATE SET key_hash = EXCLUDED.key_hash, active = true,
       name = CASE WHEN $4 THEN EXCLUDED.name ELSE machines.name END
     RETURNING id, name`,
    [arg1, arg2 || arg1, hash, Boolean(arg2)],
  );

  console.log('');
  console.log(`เครื่อง:       ${rows[0].id} (${rows[0].name})`);
  console.log(`MACHINE_ID  = "${rows[0].id}"`);
  console.log(`MACHINE_KEY = "${key}"`);
  console.log('');
  console.log('คัดลอกค่าด้านบนไปใส่ใน esp32/cupcare_machine/config.h — รหัสนี้จะไม่แสดงอีก');
}

main()
  .catch((err) => {
    console.error('ผิดพลาด:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

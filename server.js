// CupCare Backend: Express 5 + PostgreSQL + Socket.IO (ES Module)
// - เสิร์ฟหน้าเว็บที่ build แล้ว (dist/) และ API ในพอร์ตเดียว
// - สร้างตารางและข้อมูลตั้งต้นให้อัตโนมัติเมื่อเริ่มทำงาน
// - รับข้อมูลจากคิวในเบราว์เซอร์ (/api/sync) แบบไม่บันทึกซ้ำ (ON CONFLICT DO NOTHING)
// - ยิง socket.io แจ้งทุกเครื่องให้โหลดข้อมูลใหม่ทันทีเมื่อมีข้อมูลเปลี่ยน
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import pg from 'pg';
import { Server } from 'socket.io';
import { POINTS_PER_CUP } from './src/utils/points.js';
import { initialCupHistory, initialRedemptions, initialRewards, initialUser } from './src/data/mockData.js';

// โหลดค่าจากไฟล์ .env (ถ้ามี) — ใช้ความสามารถในตัวของ Node.js 22 ไม่ต้องลง dotenv
try {
  process.loadEnvFile();
} catch {
  // ไม่มีไฟล์ .env -> ใช้ environment variables ของระบบ
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const APP_TZ = process.env.APP_TZ || 'Asia/Bangkok';
const ALLOW_DEMO_RESET = process.env.ALLOW_DEMO_RESET === 'true';
const CORS_ORIGIN = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : true;
const MAX_CUPS_PER_SESSION = 50;
const MAX_ITEMS_PER_SYNC = 500;

// ---------- Database ----------
// ใช้ DATABASE_URL ถ้ามี ไม่เช่นนั้น pg อ่าน PGHOST / PGPORT / PGUSER / PGPASSWORD / PGDATABASE เอง
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || undefined,
  max: Number(process.env.PGPOOL_MAX) || 10,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
});
pool.on('error', (err) => console.error('[db] idle client error:', err.message));

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  short_name   TEXT NOT NULL,
  phone        TEXT,
  email        TEXT,
  member_since DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rewards (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  points_required INTEGER NOT NULL CHECK (points_required > 0),
  category        TEXT NOT NULL,
  illustration    TEXT NOT NULL,
  sort_order      INTEGER NOT NULL DEFAULT 0,
  active          BOOLEAN NOT NULL DEFAULT true
);

-- ประวัติแลกแก้ว: 1 แถวต่อ 1 รายการใช้งานเครื่อง (session_id ห้ามซ้ำ = กันคะแนนซ้ำ)
CREATE TABLE IF NOT EXISTS cup_returns (
  id            TEXT PRIMARY KEY,
  session_id    TEXT NOT NULL UNIQUE,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  machine_id    TEXT NOT NULL,
  quantity      INTEGER NOT NULL CHECK (quantity > 0),
  points_earned INTEGER NOT NULL CHECK (points_earned >= 0),
  status        TEXT NOT NULL DEFAULT 'success',
  occurred_at   TIMESTAMPTZ NOT NULL,
  synced_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cup_returns_user_idx ON cup_returns (user_id, occurred_at DESC);

-- ประวัติการใช้คะแนน (id สร้างจากเบราว์เซอร์ = idempotency key กันหักคะแนนซ้ำ)
CREATE TABLE IF NOT EXISTS redemptions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_id   TEXT NOT NULL,
  reward_name TEXT NOT NULL,
  points_used INTEGER NOT NULL CHECK (points_used > 0),
  occurred_at TIMESTAMPTZ NOT NULL,
  synced_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS redemptions_user_idx ON redemptions (user_id, occurred_at DESC);
`;

/** "2026-10-20" + "10:30" (เวลาไทย) -> timestamp สำหรับข้อมูลตั้งต้น */
const seedTimestamp = (date, time) => `${date} ${time}:00+07`;

async function seedHistory(client, userId) {
  for (const cup of initialCupHistory) {
    await client.query(
      `INSERT INTO cup_returns (id, session_id, user_id, machine_id, quantity, points_earned, status, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT DO NOTHING`,
      [cup.id, `SEED-${cup.id}`, userId, cup.machineId, cup.quantity, cup.pointsEarned, cup.status, seedTimestamp(cup.date, cup.time)],
    );
  }
  for (const r of initialRedemptions) {
    await client.query(
      `INSERT INTO redemptions (id, user_id, reward_id, reward_name, points_used, occurred_at)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
      [r.id, userId, r.rewardId, r.rewardName, r.pointsUsed, seedTimestamp(r.date, r.time)],
    );
  }
}

async function initDatabase() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // กันกรณีรันหลาย process พร้อมกัน (เช่น pm2 cluster) สร้างตารางชนกัน
    await client.query('SELECT pg_advisory_xact_lock(424242)');
    await client.query(SCHEMA_SQL);

    // ข้อมูลตั้งต้นใส่เฉพาะครั้งแรก (ตารางว่าง) — ครั้งต่อไปไม่แตะข้อมูลจริง
    const { rowCount: hasUsers } = await client.query('SELECT 1 FROM users LIMIT 1');
    if (!hasUsers) {
      const u = initialUser;
      await client.query(
        `INSERT INTO users (id, name, short_name, phone, email, member_since) VALUES ($1, $2, $3, $4, $5, $6)`,
        [u.id, u.name, u.shortName, u.phone, u.email, u.memberSince],
      );
      await seedHistory(client, u.id);
      console.log('[db] seeded demo user', u.id);
    }
    const { rowCount: hasRewards } = await client.query('SELECT 1 FROM rewards LIMIT 1');
    if (!hasRewards) {
      for (const [i, r] of initialRewards.entries()) {
        await client.query(
          `INSERT INTO rewards (id, name, description, points_required, category, illustration, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING`,
          [r.id, r.name, r.description, r.pointsRequired, r.category, r.illustration, i],
        );
      }
      console.log('[db] seeded rewards');
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

// ---------- Queries ----------
async function getUserState(userId, db = pool) {
  const { rows: users } = await db.query(
    `SELECT id, name, short_name AS "shortName", phone, email, to_char(member_since, 'YYYY-MM-DD') AS "memberSince"
       FROM users WHERE id = $1`,
    [userId],
  );
  if (!users.length) return null;

  const [rewards, cups, redemptions] = await Promise.all([
    db.query(
      `SELECT id, name, description, points_required AS "pointsRequired", category, illustration
         FROM rewards WHERE active ORDER BY sort_order, id`,
    ),
    db.query(
      `SELECT id, session_id AS "sessionId", machine_id AS "machineId", quantity, points_earned AS "pointsEarned", status,
              to_char(occurred_at AT TIME ZONE $2, 'YYYY-MM-DD') AS date,
              to_char(occurred_at AT TIME ZONE $2, 'HH24:MI') AS time
         FROM cup_returns WHERE user_id = $1 ORDER BY occurred_at DESC, id DESC`,
      [userId, APP_TZ],
    ),
    db.query(
      `SELECT id, reward_id AS "rewardId", reward_name AS "rewardName", points_used AS "pointsUsed",
              to_char(occurred_at AT TIME ZONE $2, 'YYYY-MM-DD') AS date,
              to_char(occurred_at AT TIME ZONE $2, 'HH24:MI') AS time
         FROM redemptions WHERE user_id = $1 ORDER BY occurred_at DESC, id DESC`,
      [userId, APP_TZ],
    ),
  ]);

  return { user: users[0], rewards: rewards.rows, cupHistory: cups.rows, redemptions: redemptions.rows };
}

// ---------- Validation ----------
const ID_RE = /^[A-Za-z0-9_-]{3,64}$/;

/** เวลาที่เกิดเหตุการณ์จริงในเครื่อง (สำคัญกรณีออฟไลน์) — ถ้าผิดรูปแบบหรือเป็นอนาคตเกินไป ใช้เวลาปัจจุบัน */
function parseOccurredAt(value) {
  const t = Date.parse(value);
  if (!Number.isFinite(t) || t > Date.now() + 5 * 60 * 1000) return new Date();
  return new Date(t);
}

// ---------- Sync (หัวใจของ Offline Queue) ----------
/**
 * รับรายการที่ค้างจากเบราว์เซอร์ แล้วบันทึกลงฐานข้อมูลในทรานแซกชันเดียว
 * - แลกแก้ว: ON CONFLICT DO NOTHING ด้วย id / session_id -> ส่งซ้ำกี่ครั้งก็บันทึกครั้งเดียว
 * - ใช้คะแนน: ล็อกแถวผู้ใช้ ตรวจคะแนนคงเหลือที่ Server ก่อนหักเสมอ
 * ผลลัพธ์ของแต่ละรายการ: inserted | duplicate | rejected
 */
async function syncUserItems(userId, cups, redemptions) {
  const results = { cups: [], redemptions: [] };
  let changed = false;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rowCount: userExists } = await client.query('SELECT 1 FROM users WHERE id = $1 FOR UPDATE', [userId]);
    if (!userExists) {
      await client.query('ROLLBACK');
      return null;
    }

    // บันทึกการแลกแก้วก่อน เพื่อให้คะแนนที่ได้ตอนออฟไลน์นับรวมก่อนตรวจการใช้คะแนน
    for (const cup of cups) {
      const quantity = Number(cup?.quantity);
      if (!ID_RE.test(cup?.id ?? '') || !ID_RE.test(cup?.sessionId ?? '') || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CUPS_PER_SESSION) {
        results.cups.push({ id: cup?.id, status: 'rejected', reason: 'invalid' });
        continue;
      }
      const machineId = typeof cup.machineId === 'string' && cup.machineId.length <= 32 ? cup.machineId : 'UNKNOWN';
      const { rowCount } = await client.query(
        `INSERT INTO cup_returns (id, session_id, user_id, machine_id, quantity, points_earned, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING`,
        [cup.id, cup.sessionId, userId, machineId, quantity, quantity * POINTS_PER_CUP, parseOccurredAt(cup.occurredAt)],
      );
      results.cups.push({ id: cup.id, status: rowCount ? 'inserted' : 'duplicate' });
      if (rowCount) changed = true;
    }

    if (redemptions.length) {
      const { rows: rewardRows } = await client.query('SELECT id, name, points_required FROM rewards WHERE active');
      const rewardMap = new Map(rewardRows.map((r) => [r.id, r]));
      const balanceRes = await client.query(
        `SELECT COALESCE((SELECT SUM(points_earned) FROM cup_returns WHERE user_id = $1), 0)
              - COALESCE((SELECT SUM(points_used)   FROM redemptions WHERE user_id = $1), 0) AS balance`,
        [userId],
      );
      let balance = Number(balanceRes.rows[0].balance);

      const ordered = [...redemptions].sort((a, b) => String(a?.occurredAt).localeCompare(String(b?.occurredAt)));
      for (const item of ordered) {
        if (!ID_RE.test(item?.id ?? '')) {
          results.redemptions.push({ id: item?.id, status: 'rejected', reason: 'invalid' });
          continue;
        }
        const { rowCount: exists } = await client.query('SELECT 1 FROM redemptions WHERE id = $1', [item.id]);
        if (exists) {
          results.redemptions.push({ id: item.id, status: 'duplicate' });
          continue;
        }
        const reward = rewardMap.get(item.rewardId);
        if (!reward) {
          results.redemptions.push({ id: item.id, status: 'rejected', reason: 'not-found' });
          continue;
        }
        if (reward.points_required > balance) {
          results.redemptions.push({ id: item.id, status: 'rejected', reason: 'insufficient', rewardName: reward.name });
          continue;
        }
        const { rowCount } = await client.query(
          `INSERT INTO redemptions (id, user_id, reward_id, reward_name, points_used, occurred_at)
           VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
          [item.id, userId, reward.id, reward.name, reward.points_required, parseOccurredAt(item.occurredAt)],
        );
        if (rowCount) {
          balance -= reward.points_required;
          changed = true;
        }
        results.redemptions.push({ id: item.id, status: rowCount ? 'inserted' : 'duplicate' });
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return { results, changed };
}

// ---------- HTTP ----------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true); // อยู่หลัง Cloudflare Tunnel
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '1mb' }));

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: CORS_ORIGIN } });

io.on('connection', (socket) => {
  // แต่ละเครื่องเข้าห้องของผู้ใช้ตัวเอง เพื่อรับแจ้งเตือนเฉพาะข้อมูลของตน
  socket.on('subscribe', (userId) => {
    if (typeof userId === 'string' && ID_RE.test(userId)) socket.join(`user:${userId}`);
  });
});

const notifyChanged = (userId) => io.to(`user:${userId}`).emit('data:changed', { userId, at: Date.now() });

const api = express.Router();

api.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'up', time: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ ok: false, db: 'down', error: err.message });
  }
});

api.get('/state', async (req, res) => {
  const userId = String(req.query.userId ?? '');
  if (!ID_RE.test(userId)) return res.status(400).json({ error: 'invalid userId' });
  const state = await getUserState(userId);
  if (!state) return res.status(404).json({ error: 'user not found' });
  res.set('Cache-Control', 'no-store').json(state);
});

api.post('/sync', async (req, res) => {
  const { userId, cups = [], redemptions = [] } = req.body ?? {};
  if (typeof userId !== 'string' || !ID_RE.test(userId)) return res.status(400).json({ error: 'invalid userId' });
  if (!Array.isArray(cups) || !Array.isArray(redemptions) || cups.length + redemptions.length > MAX_ITEMS_PER_SYNC) {
    return res.status(400).json({ error: 'invalid payload' });
  }
  const outcome = await syncUserItems(userId, cups, redemptions);
  if (!outcome) return res.status(404).json({ error: 'user not found' });
  if (outcome.changed) notifyChanged(userId);
  const state = await getUserState(userId);
  res.set('Cache-Control', 'no-store').json({ results: outcome.results, state });
});

// รีเซ็ตประวัติกลับเป็นข้อมูลตัวอย่าง — ปิดไว้เป็นค่าเริ่มต้น (ALLOW_DEMO_RESET=true เพื่อเปิด)
api.post('/reset', async (req, res) => {
  if (!ALLOW_DEMO_RESET) return res.status(403).json({ error: 'reset disabled' });
  const userId = String(req.body?.userId ?? '');
  if (!ID_RE.test(userId)) return res.status(400).json({ error: 'invalid userId' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM cup_returns WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM redemptions WHERE user_id = $1', [userId]);
    await seedHistory(client, userId);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  notifyChanged(userId);
  res.json({ ok: true, state: await getUserState(userId) });
});

api.use((_req, res) => res.status(404).json({ error: 'not found' }));
app.use('/api', api);

// ---------- หน้าเว็บ (Vite build) ----------
if (existsSync(DIST_DIR)) {
  // ไฟล์ใน assets/ มี hash ในชื่อ -> แคชได้นาน ส่วน index.html / sw.js ต้องโหลดใหม่ทุกครั้ง
  app.use(
    express.static(DIST_DIR, {
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        else res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );
  // SPA fallback: เส้นทางของ React Router (/history, /my-qr ...) ส่ง index.html
  app.use((req, res, next) => {
    if (req.method !== 'GET' || !req.accepts('html')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
} else {
  console.warn('[web] ไม่พบโฟลเดอร์ dist/ — รัน "npm run build" ก่อน (ตอนนี้ให้บริการเฉพาะ API)');
}

// Express 5 ส่ง error จาก async handler มาที่นี่ให้อัตโนมัติ
app.use((err, _req, res, _next) => {
  console.error('[http] error:', err);
  if (res.headersSent) return;
  const dbDown = ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', '57P01'].includes(err.code) || /timeout/i.test(err.message);
  res.status(dbDown ? 503 : 500).json({ error: dbDown ? 'database unavailable' : 'internal error' });
});

// ---------- Start ----------
async function start() {
  // ฐานข้อมูลอาจยังไม่พร้อมตอนเปิดเครื่อง (LXC 102 บูตช้ากว่า) -> ลองใหม่เรื่อย ๆ
  for (let attempt = 1; ; attempt += 1) {
    try {
      await initDatabase();
      console.log('[db] ready');
      break;
    } catch (err) {
      const wait = Math.min(30, attempt * 2);
      console.error(`[db] init failed (attempt ${attempt}): ${err.message} -> retry in ${wait}s`);
      await new Promise((r) => setTimeout(r, wait * 1000));
    }
  }
  httpServer.listen(PORT, HOST, () => console.log(`[web] CupCare running on http://${HOST}:${PORT}`));
}

function shutdown(signal) {
  console.log(`[app] ${signal} received, shutting down`);
  io.close();
  httpServer.close(() => pool.end().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 8000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();

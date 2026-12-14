import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { hexToBytes, hmacSha256, qrStep, qrTokenAt, sha256 } from '../src/utils/qrToken.js';

const hex = (bytes) => Buffer.from(bytes).toString('hex');

test('sha256 ตรงกับ node:crypto ทุกความยาวรอบขอบ block', () => {
  for (const length of [0, 1, 55, 56, 63, 64, 65, 119, 120, 1000]) {
    const data = randomBytes(length);
    assert.equal(hex(sha256(data)), createHash('sha256').update(data).digest('hex'), `length ${length}`);
  }
});

test('hmacSha256 ตรงกับ RFC 4231 และ node:crypto', () => {
  const mac = hmacSha256(new TextEncoder().encode('Jefe'), new TextEncoder().encode('what do ya want for nothing?'));
  assert.equal(hex(mac), '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  const longKey = randomBytes(131);
  const message = randomBytes(77);
  assert.equal(hex(hmacSha256(longKey, message)), createHmac('sha256', longKey).update(message).digest('hex'));
});

// ค่าเดียวกับ cupdash/src/member.rs (qr_token_matches_app) — มือถือกับเซิร์ฟเวอร์ต้องได้ token เดียวกัน
test('qrTokenAt ตรงกับเซิร์ฟเวอร์', () => {
  const secret = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
  assert.equal(qrTokenAt(secret, 59_999_999), 'ATRKG2YA');
  assert.match(qrTokenAt(secret, qrStep()), /^[A-HJ-NP-Z2-9]{8}$/);
});

test('qrStep เปลี่ยนทุก 30 วินาที', () => {
  assert.equal(qrStep(0), 0);
  assert.equal(qrStep(29_999), 0);
  assert.equal(qrStep(30_000), 1);
});

test('hexToBytes ปฏิเสธค่าที่ไม่ใช่ hex', () => {
  assert.deepEqual([...hexToBytes('00ff')], [0, 255]);
  assert.throws(() => hexToBytes('xyz'));
  assert.throws(() => hexToBytes('abc'));
});

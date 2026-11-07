import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';

// สถานะของรายการใช้งานเครื่อง 1 ครั้ง
// waiting -> (verifying) -> verified -> (receiving) -> received
export const SESSION_STATUS = {
  WAITING: 'waiting', // ยังไม่ได้ยืนยันตัวตน
  VERIFYING: 'verifying', // เครื่องกำลังตรวจสอบ QR Code
  VERIFIED: 'verified', // ยืนยันตัวตนสำเร็จ
  RECEIVING: 'receiving', // เครื่องกำลังรับแก้ว
  RECEIVED: 'received', // แลกแก้วสำเร็จ
};

// หน่วงเวลาเพื่อจำลองการประมวลผลของเครื่อง (ไม่ได้ติดต่อเครื่องจริง)
const SIMULATED_DELAY = 900;
const SIMULATED_MACHINE_ID = 'CC-M01';

function randomCode(length) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('');
}

function createSession() {
  return { id: `MS-${randomCode(10)}`, token: randomCode(8) };
}

/**
 * จำลองฝั่งเครื่องรับแก้วสำหรับ Prototype:
 * เครื่องสแกน QR Code บนโทรศัพท์ -> ยืนยันตัวตน -> รับแก้ว -> บันทึกคะแนน
 * คะแนนถูกบันทึกเฉพาะตอนเปลี่ยนเป็น "แลกแก้วสำเร็จ" และบันทึกได้ครั้งเดียวต่อ session
 */
export function useMachineSession() {
  const { user, recordCupReturn } = useApp();
  const [session, setSession] = useState(createSession);
  const [status, setStatus] = useState(SESSION_STATUS.WAITING);
  const [result, setResult] = useState(null);

  // statusRef ใช้ตรวจสถานะแบบ synchronous เพื่อกันการกดปุ่มซ้ำก่อน React re-render
  const statusRef = useRef(status);
  const pendingReceiveRef = useRef(null);

  const changeStatus = (next) => {
    statusRef.current = next;
    setStatus(next);
  };

  // ขั้นตอนที่ "กำลังดำเนินการ" ขับเคลื่อนด้วย effect ตามสถานะ
  // (ถ้า effect ถูก cleanup เช่น StrictMode หรือออกจากหน้า timer จะถูกสร้างใหม่/ยกเลิกอย่างถูกต้อง)
  useEffect(() => {
    if (status === SESSION_STATUS.VERIFYING) {
      const timer = setTimeout(() => changeStatus(SESSION_STATUS.VERIFIED), SIMULATED_DELAY);
      return () => clearTimeout(timer);
    }
    if (status === SESSION_STATUS.RECEIVING) {
      const timer = setTimeout(() => {
        const { quantity, onRecorded } = pendingReceiveRef.current;
        // recordCupReturn ป้องกันซ้ำด้วย sessionId อีกชั้นหนึ่ง
        const outcome = recordCupReturn({ sessionId: session.id, quantity, machineId: SIMULATED_MACHINE_ID });
        pendingReceiveRef.current = null;
        setResult(outcome.record);
        changeStatus(SESSION_STATUS.RECEIVED);
        onRecorded?.(outcome);
      }, SIMULATED_DELAY);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [status, recordCupReturn, session.id]);

  // ข้อมูลใน QR: อ้างอิงสมาชิก + token ของรายการนี้ (ไม่มีข้อมูลส่วนบุคคลอื่น)
  const qrValue = `CUPCARE:v1:${user.id}:${session.token}`;

  /** จำลอง: เครื่องสแกน QR Code บนโทรศัพท์และยืนยันตัวตนสำเร็จ */
  const simulateScan = useCallback(() => {
    if (statusRef.current !== SESSION_STATUS.WAITING) return;
    changeStatus(SESSION_STATUS.VERIFYING);
  }, []);

  /** จำลอง: แลกแก้วสำเร็จ -> บันทึกคะแนนและประวัติ (ครั้งเดียวต่อ session) */
  const simulateReceive = useCallback((quantity, onRecorded) => {
    if (statusRef.current !== SESSION_STATUS.VERIFIED) return;
    pendingReceiveRef.current = { quantity, onRecorded };
    changeStatus(SESSION_STATUS.RECEIVING);
  }, []);

  /** เริ่มรายการใหม่ / ยกเลิกรายการที่ยังไม่รับแก้ว — ออก QR token ใหม่ทุกครั้ง */
  const reset = useCallback(() => {
    const current = statusRef.current;
    if (current === SESSION_STATUS.VERIFYING || current === SESSION_STATUS.RECEIVING) return;
    setSession(createSession());
    setResult(null);
    changeStatus(SESSION_STATUS.WAITING);
  }, []);

  return {
    status,
    session,
    qrValue,
    refCode: `${session.token.slice(0, 4)}-${session.token.slice(4)}`,
    machineId: SIMULATED_MACHINE_ID,
    result,
    simulateScan,
    simulateReceive,
    reset,
  };
}

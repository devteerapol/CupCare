import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { POINTS_PER_CUP } from '../utils/points';

// สถานะของรายการใช้งานเครื่อง 1 ครั้ง
// waiting -> (verifying) -> verified -> (receiving) -> received
export const SESSION_STATUS = {
  WAITING: 'waiting', // ยังไม่ได้ยืนยันตัวตน
  VERIFYING: 'verifying', // เครื่องกำลังตรวจสอบ QR Code
  VERIFIED: 'verified', // ยืนยันตัวตนสำเร็จ
  RECEIVING: 'receiving', // เครื่องกำลังรับแก้ว
  RECEIVED: 'received', // แลกแก้วสำเร็จ
};

// หน่วงเวลาเพื่อจำลองการประมวลผลของเครื่อง (เฉพาะแผงทดสอบ)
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
 * รายการใช้งานเครื่องรับแก้ว 1 ครั้ง: เครื่องสแกน QR Code บนโทรศัพท์ -> ยืนยันตัวตน -> รับแก้ว -> บันทึกคะแนน
 *
 * มี 2 ทางที่สถานะจะเปลี่ยน:
 * 1. เครื่องจริง (ESP32): Server แจ้งผ่าน socket.io (machine:session) — Server บันทึกคะแนนเอง แอปแค่แสดงผล
 * 2. แผงทดสอบ (simulateScan / simulateReceive): จำลองในเบราว์เซอร์และบันทึกผ่านคิว (recordCupReturn)
 *
 * @param {{ onReceived?: (outcome: { duplicate: boolean, queued?: boolean, record, remote: boolean }) => void }} options
 */
export function useMachineSession({ onReceived } = {}) {
  const { user, recordCupReturn, onMachineEvent } = useApp();
  const [session, setSession] = useState(createSession);
  const [status, setStatus] = useState(SESSION_STATUS.WAITING);
  const [result, setResult] = useState(null);
  // เครื่องที่สแกน QR ของรายการนี้ (simulated = มาจากแผงทดสอบ)
  const [machine, setMachine] = useState({ id: SIMULATED_MACHINE_ID, name: null, simulated: true });

  // ref ใช้ตรวจสถานะแบบ synchronous เพื่อกันการกดปุ่มซ้ำก่อน React re-render
  const statusRef = useRef(status);
  const sessionRef = useRef(session);
  const pendingReceiveRef = useRef(null);
  const onReceivedRef = useRef(onReceived);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(() => {
    onReceivedRef.current = onReceived;
  }, [onReceived]);

  const changeStatus = (next) => {
    statusRef.current = next;
    setStatus(next);
  };

  const startNewSession = useCallback(() => {
    const next = createSession();
    sessionRef.current = next;
    setSession(next);
    setResult(null);
    setMachine({ id: SIMULATED_MACHINE_ID, name: null, simulated: true });
    changeStatus(SESSION_STATUS.WAITING);
  }, []);

  // ---------- เครื่องจริง (ESP32 ผ่าน Server) ----------
  useEffect(
    () =>
      onMachineEvent((event) => {
        // สนใจเฉพาะเหตุการณ์ของ QR ที่แสดงอยู่ตอนนี้
        if (event.token !== sessionRef.current.token) return;
        const current = statusRef.current;

        if (event.status === 'verified' && (current === SESSION_STATUS.WAITING || current === SESSION_STATUS.VERIFYING)) {
          setMachine({ id: event.machineId, name: event.machineName, simulated: false });
          changeStatus(SESSION_STATUS.VERIFIED);
        } else if (event.status === 'completed' && current !== SESSION_STATUS.RECEIVED) {
          // Server บันทึกคะแนนแล้ว (ข้อมูลประวัติจะตามมาทาง data:changed) — ที่นี่แค่แสดงผล
          const record = {
            sessionId: event.sessionId,
            quantity: event.quantity,
            pointsEarned: event.pointsEarned ?? event.quantity * POINTS_PER_CUP,
            machineId: event.machineId,
          };
          setMachine({ id: event.machineId, name: event.machineName, simulated: false });
          setResult(record);
          changeStatus(SESSION_STATUS.RECEIVED);
          onReceivedRef.current?.({ duplicate: false, record, remote: true });
        } else if (event.status === 'cancelled' && current !== SESSION_STATUS.RECEIVED) {
          // เครื่องยกเลิก (หมดเวลาไม่มีแก้ว) -> ออก QR ใหม่ให้พร้อมใช้ต่อ
          startNewSession();
        }
      }),
    [onMachineEvent, startNewSession],
  );

  // ---------- แผงทดสอบ (จำลองในเบราว์เซอร์) ----------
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
        onReceivedRef.current?.({ ...outcome, remote: false });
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

  /** จำลอง: แลกแก้วสำเร็จ -> บันทึกคะแนนและประวัติ (ครั้งเดียวต่อ session) — ใช้ได้เฉพาะรายการที่จำลองการสแกน */
  const simulateReceive = useCallback(
    (quantity, onRecorded) => {
      if (statusRef.current !== SESSION_STATUS.VERIFIED || !machine.simulated) return;
      pendingReceiveRef.current = { quantity, onRecorded };
      changeStatus(SESSION_STATUS.RECEIVING);
    },
    [machine.simulated],
  );

  /** เริ่มรายการใหม่ / ยกเลิกรายการที่ยังไม่รับแก้ว — ออก QR token ใหม่ทุกครั้ง */
  const reset = useCallback(() => {
    const current = statusRef.current;
    if (current === SESSION_STATUS.VERIFYING || current === SESSION_STATUS.RECEIVING) return;
    startNewSession();
  }, [startNewSession]);

  return {
    status,
    session,
    qrValue,
    refCode: `${session.token.slice(0, 4)}-${session.token.slice(4)}`,
    machineId: machine.id,
    machineName: machine.name,
    simulated: machine.simulated,
    result,
    simulateScan,
    simulateReceive,
    reset,
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { DEMO, request, clientId } from '../lib/api';
import { qrStep, qrTokenAt } from '../utils/qrToken';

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
// เซิร์ฟเวอร์รับ QR ย้อนหลังได้ 6 ช่วง (3 นาที) -> เปลี่ยน QR ใหม่เองเมื่อใช้ไป 5 ช่วง (2.5 นาที) ก่อนหมดอายุ
const QR_ROTATE_STEPS = 5;

// QR สร้างในมือถือจากรหัสลับ QR (ไม่ต้องใช้เน็ต) — ใช้เวลาของเซิร์ฟเวอร์ (clockOffset) กันนาฬิกามือถือคลาด
function createSession(qrKey, clockOffset) {
  if (DEMO) return { id: clientId('MS'), token: clientId('D').slice(-8) };
  if (!qrKey) return { token: '' };
  const step = qrStep(Date.now() + clockOffset);
  try {
    return { token: qrTokenAt(qrKey, step), step };
  } catch {
    return { token: '' };
  }
}

// รีเฟรชหน้าแล้วยังแสดง QR เดิม (ถ้ายังไม่ใกล้หมดอายุ) — ไม่ทิ้งรายการที่เครื่องกำลังสแกนอยู่
function restoreSession(storageKey, qrKey, clockOffset) {
  if (!DEMO) {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey));
      const age = qrStep(Date.now() + clockOffset) - saved?.step;
      if (saved?.token && age >= 0 && age < QR_ROTATE_STEPS) return { token: saved.token, step: saved.step };
    } catch { /* ใช้ QR ใหม่ */ }
  }
  return createSession(qrKey, clockOffset);
}

export function useMachineSession({ onReceived } = {}) {
  const { user, policy, qrKey, clockOffset, recordCupReturn, onMachineEvent } = useApp();
  const storageKey='cupcare-qr:'+user.id;
  const [session, setSession]=useState(()=>restoreSession(storageKey,qrKey,clockOffset));
  const [status, setStatus] = useState(SESSION_STATUS.WAITING);
  const [result, setResult] = useState(null);
  // เครื่องที่สแกน QR ของรายการนี้ (simulated = มาจากแผงทดสอบ)
  const [machine, setMachine] = useState({ id: SIMULATED_MACHINE_ID, name: null, simulated: DEMO });

  // ref ใช้ตรวจสถานะแบบ synchronous เพื่อกันการกดปุ่มซ้ำก่อน React re-render
  const statusRef = useRef(status);
  const sessionRef = useRef(session);
  // token ทั้งหมดของรายการนี้ (รวม QR ก่อนเปลี่ยนอัตโนมัติ) — เครื่องอาจสแกน QR เดิมพอดีตอนที่เปลี่ยน
  const tokensRef = useRef(null);
  if (tokensRef.current === null) tokensRef.current = new Set(session.token ? [session.token] : []);
  const pendingReceiveRef = useRef(null);
  const onReceivedRef = useRef(onReceived);

  useEffect(() => {
    sessionRef.current = session;
    if (!DEMO && session.token) {
      try { sessionStorage.setItem(storageKey, JSON.stringify(session)) } catch { /* ignore */ }
    }
  }, [session, storageKey]);
  useEffect(() => {
    onReceivedRef.current = onReceived;
  }, [onReceived]);

  const changeStatus = (next) => {
    statusRef.current = next;
    setStatus(next);
  };

  // keepRecent: เปลี่ยน QR ของรายการเดิม (ยังรับผลของ QR ก่อนหน้า 1 ตัว) / false: เริ่มรายการใหม่
  const issue = useCallback((keepRecent) => {
    const next = createSession(qrKey, clockOffset);
    const previous = sessionRef.current.token;
    tokensRef.current = new Set([keepRecent && previous, next.token].filter(Boolean));
    sessionRef.current = next;
    setSession(next);
  }, [qrKey, clockOffset]);

  const startNewSession = useCallback(() => {
    try{sessionStorage.removeItem(storageKey)}catch{}
    issue(false);
    setResult(null);
    setMachine({ id: SIMULATED_MACHINE_ID, name: null, simulated: DEMO });
    changeStatus(SESSION_STATUS.WAITING);
  }, [storageKey, issue]);

  // เปลี่ยน QR ก่อนหมดอายุระหว่างรอสแกน / สร้าง QR เมื่อเพิ่งได้รหัสลับจากเซิร์ฟเวอร์
  useEffect(() => {
    if (DEMO) return undefined;
    const tick = () => {
      if (statusRef.current !== SESSION_STATUS.WAITING) return;
      const current = sessionRef.current;
      if (!current.token) {
        if (qrKey) issue(false);
      } else if (qrStep(Date.now() + clockOffset) - current.step >= QR_ROTATE_STEPS) {
        issue(true);
      }
    };
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, [qrKey, clockOffset, issue]);

  // ---------- เครื่องจริง (ESP32 ผ่าน Server) ----------
  useEffect(()=>{
    if(DEMO)return;
    let active=true;
    let inflight=false;
    function receive(event){
        // สนใจเฉพาะเหตุการณ์ของ QR ในรายการนี้
        if (!active || !tokensRef.current.has(event.token)) return;
        const current = statusRef.current;

        if (event.status === 'verified' && (current === SESSION_STATUS.WAITING || current === SESSION_STATUS.VERIFYING)) {
          setMachine({ id: event.machineId, name: event.machineName, simulated: false });
          changeStatus(SESSION_STATUS.VERIFIED);
        } else if (event.status === 'completed' && current !== SESSION_STATUS.RECEIVED) {
          // Server บันทึกคะแนนแล้ว (ข้อมูลประวัติจะตามมาทาง data:changed) — ที่นี่แค่แสดงผล
          const record = {
            sessionId: event.sessionId,
            quantity: event.quantity,
            pointsEarned: event.pointsEarned ?? event.quantity * policy.pointsPerCup,
            machineId: event.machineId,
          };
          setMachine({ id: event.machineId, name: event.machineName, simulated: false });
          setResult(record);
          changeStatus(SESSION_STATUS.RECEIVED);
          onReceivedRef.current?.({ duplicate: false, record, remote: true });
        } else if (event.status === 'cancelled' && current !== SESSION_STATUS.RECEIVED) {
          // เครื่องยกเลิก (หมดเวลาไม่มีแก้ว) -> ออก QR ใหม่ให้พร้อมใช้ต่อ
          startNewSession();
        } else if (event.status === 'expired' && current === SESSION_STATUS.WAITING && event.token === sessionRef.current.token) {
          issue(true);
        }
    }
    // ตรวจสถานะกับเซิร์ฟเวอร์เป็นระยะ เผื่อพลาดเหตุการณ์ real-time (เน็ตหลุดระหว่างเครื่องสแกน) — ออฟไลน์ก็ข้ามไป QR ยังใช้ได้
    // ตรวจทั้ง QR ปัจจุบันและ QR ก่อนเปลี่ยน — เครื่องอาจสแกน QR ก่อนหน้าไว้ตอนมือถือออฟไลน์
    async function reconcile(){
      const tokens=[...tokensRef.current];
      if(inflight||!tokens.length||statusRef.current===SESSION_STATUS.RECEIVED)return;
      inflight=true;
      try{
        for(const token of tokens){
          receive(await request('/api/member/qr?token='+encodeURIComponent(token)));
          if(!active||statusRef.current!==SESSION_STATUS.WAITING)break;
        }
      }
      catch{/* Retry on reconnect and while this page is visible. */}
      finally{inflight=false}
    }
    const off=onMachineEvent(e=>e.status==='refresh'?reconcile():receive(e));
    reconcile();
    const timer=setInterval(()=>{if(!document.hidden)reconcile()},15000);
    return ()=>{active=false;off();clearInterval(timer)};
  },[onMachineEvent,session.token,startNewSession,issue,policy.pointsPerCup]);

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
  const qrValue = session.token ? (DEMO?'DEMO':'CUPCARE')+`:v1:${user.id}:${session.token}` : '';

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
    refCode: !session.token ? "—" : `${session.token.slice(0, 4)}-${session.token.slice(4)}`,
    machineId: machine.id,
    machineName: machine.name,
    simulated: machine.simulated,
    result,
    simulateScan,
    simulateReceive,
    reset,
  };
}

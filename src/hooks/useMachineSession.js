import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { DEMO, request, clientId } from '../lib/api';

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

function createSession() {
  return DEMO ? {id:clientId('MS'),token:clientId('D').slice(-8)} : {token:''};
}

export function useMachineSession({ onReceived } = {}) {
  const { user, policy, recordCupReturn, onMachineEvent } = useApp();
  const storageKey='cupcare-qr:'+user.id;
  const [session, setSession]=useState(()=>{
    try{return !DEMO && sessionStorage.getItem(storageKey)?{token:sessionStorage.getItem(storageKey)}:createSession()}
    catch{return createSession()}
  });
  const [status, setStatus] = useState(SESSION_STATUS.WAITING);
  const [result, setResult] = useState(null);
  // เครื่องที่สแกน QR ของรายการนี้ (simulated = มาจากแผงทดสอบ)
  const [machine, setMachine] = useState({ id: SIMULATED_MACHINE_ID, name: null, simulated: DEMO });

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
    try{sessionStorage.removeItem(storageKey)}catch{}
    const next = createSession();
    sessionRef.current = next;
    setSession(next);
    setResult(null);
    setMachine({ id: SIMULATED_MACHINE_ID, name: null, simulated: DEMO });
    changeStatus(SESSION_STATUS.WAITING);
  }, [storageKey]);

  // ---------- เครื่องจริง (ESP32 ผ่าน Server) ----------
  useEffect(()=>{
    if(DEMO)return;
    let active=true;
    let inflight=false;
    function receive(event){
        // สนใจเฉพาะเหตุการณ์ของ QR ที่แสดงอยู่ตอนนี้
        if (!active || event.token !== sessionRef.current.token) return;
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
        } else if ((event.status === 'cancelled'||event.status==='expired') && current !== SESSION_STATUS.RECEIVED) {
          // เครื่องยกเลิก (หมดเวลาไม่มีแก้ว) -> ออก QR ใหม่ให้พร้อมใช้ต่อ
          startNewSession();
        }
    }
    async function reconcile(){
      if(inflight||statusRef.current===SESSION_STATUS.RECEIVED)return;
      inflight=true;
      try{
        if(!session.token){
          const next=await request('/api/member/qr',{method:'POST',body:{}});
          if(!active || next.userId!==user.id)return;
          try{sessionStorage.setItem(storageKey,next.token)}catch{}
          sessionRef.current=next;
          setSession(next);
        }else receive(await request('/api/member/qr?token='+encodeURIComponent(session.token)));
      }catch{/* Retry on reconnect and while this page is visible. */}
      finally{inflight=false}
    }
    const off=onMachineEvent(e=>e.status==='refresh'?reconcile():receive(e));
    reconcile();
    const timer=setInterval(()=>{if(!document.hidden)reconcile()},15000);
    return ()=>{active=false;off();clearInterval(timer)};
  },[onMachineEvent,session,startNewSession,storageKey,user.id,policy.pointsPerCup]);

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

import {DEMO} from '../lib/api';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  CircleCheck,
  ClipboardList,
  CupSoda,
  FlaskConical,
  LoaderCircle,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { SESSION_STATUS, useMachineSession } from '../hooks/useMachineSession';
import Header from '../components/Header';
import Button from '../components/Button';
import QuantityStepper from '../components/QuantityStepper';
import Confetti from '../components/Confetti';
import { machines } from '../data/mockData';
import { formatPoints } from '../utils/points';
import { getMemberTier } from '../utils/memberTier';

const { WAITING, VERIFYING, VERIFIED, RECEIVING, RECEIVED } = SESSION_STATUS;

const statusInfo = {
  [WAITING]: {
    icon: Smartphone,
    label: 'ยังไม่ได้ยืนยันตัวตน',
    detail: 'แสดง QR Code นี้ให้เครื่องรับแก้วสแกนเพื่อยืนยันตัวตน',
    className: 'border-white bg-white/80',
    iconClass: 'from-slate-300 to-slate-500',
  },
  [VERIFYING]: {
    icon: LoaderCircle,
    label: 'เครื่องกำลังตรวจสอบ QR Code…',
    detail: 'ถือโทรศัพท์ไว้ที่ช่องสแกนของเครื่องจนกว่าจะยืนยันเสร็จ',
    className: 'border-sky-200 bg-linear-to-r from-sky-50 to-cyan-50',
    iconClass: 'from-sky-400 to-blue-600',
    spin: true,
  },
  [VERIFIED]: {
    icon: ShieldCheck,
    label: 'ยืนยันตัวตนสำเร็จ',
    detail: 'ใส่แก้วพลาสติกที่เครื่องได้เลย คะแนนจะเพิ่มเมื่อแลกแก้วสำเร็จ',
    className: 'border-emerald-200 bg-linear-to-r from-emerald-50 to-lime-50',
    iconClass: 'from-emerald-400 to-teal-600',
  },
  [RECEIVING]: {
    icon: LoaderCircle,
    label: 'เครื่องกำลังรับแก้ว…',
    detail: 'รอสักครู่ ระบบกำลังตรวจรับแก้ว',
    className: 'border-emerald-200 bg-linear-to-r from-emerald-50 to-lime-50',
    iconClass: 'from-emerald-400 to-teal-600',
    spin: true,
  },
  [RECEIVED]: {
    icon: CircleCheck,
    label: 'แลกแก้วสำเร็จ',
    detail: 'บันทึกคะแนนและประวัติการแลกแก้วเรียบร้อยแล้ว',
    className: 'border-emerald-300 bg-linear-to-r from-emerald-100 via-lime-100 to-teal-100',
    iconClass: 'from-emerald-500 to-teal-700',
  },
};

const steps = [
  { label: 'ยืนยันตัวตน', doneFrom: [VERIFIED, RECEIVING, RECEIVED], activeOn: [WAITING, VERIFYING] },
  { label: 'ใส่แก้ว', doneFrom: [RECEIVED], activeOn: [VERIFIED, RECEIVING] },
  { label: 'แลกแก้วสำเร็จ', doneFrom: [RECEIVED], activeOn: [] },
];

function StepIndicator({ status }) {
  return (
    <ol className="flex items-start gap-2" aria-label="ขั้นตอนการแลกแก้ว">
      {steps.map((step, index) => {
        const done = step.doneFrom.includes(status);
        const active = step.activeOn.includes(status);
        return (
          <li key={step.label} className="flex flex-1 flex-col items-center gap-1.5 text-center">
            <span
              className={`grid size-10 place-items-center rounded-full font-display text-sm font-semibold transition-all duration-300 ${
                done
                  ? 'btn-gradient text-white'
                  : active
                    ? ' bg-white text-primary ring-2 ring-primary'
                    : 'bg-white/70 text-muted ring-1 ring-line'
              }`}
              aria-hidden="true"
            >
              {done ? <CircleCheck className="size-5 animate-pop-in" /> : index + 1}
            </span>
            <span className={`text-xs ${done || active ? 'font-medium text-ink' : 'text-muted'}`}>
              {step.label}
              <span className="sr-only">{done ? ' (เสร็จแล้ว)' : active ? ' (ขั้นตอนปัจจุบัน)' : ''}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function MyQr() {
  const { user, policy, pointSummary } = useApp();
  const toast = useToast();
  // คะแนนที่ได้รับทั้งหมดล่าสุด ใช้คำนวณว่าเลื่อนระดับสมาชิกหรือไม่ตอนแลกแก้วสำเร็จ
  const earnedRef = useRef(pointSummary.earned);
  useEffect(() => {
    earnedRef.current = pointSummary.earned;
  }, [pointSummary.earned]);

  // แจ้งผลเมื่อแลกแก้วสำเร็จ — ทั้งจากเครื่องจริง (ESP32) และจากแผงทดสอบ
  const handleReceived = (outcome) => {
    if (outcome.duplicate) return;
    const { pointsEarned, quantity } = outcome.record;
    // ค่า ref ยังเป็นคะแนนก่อนรายการนี้ (React ยังไม่ render ข้อมูลใหม่)
    const earnedBefore = earnedRef.current;
    const before = getMemberTier(earnedBefore,policy).current;
    const after = getMemberTier(earnedBefore + pointsEarned,policy).current;
    toast.success(
      `แลกแก้วสำเร็จ ${quantity} ใบ ได้รับ +${formatPoints(pointsEarned)} คะแนน` +
        (after.id !== before.id ? ` และเลื่อนเป็นสมาชิกระดับ ${after.name}` : '') +
        (outcome.queued ? ' (ออฟไลน์อยู่ เก็บไว้ในเครื่องแล้ว จะซิงค์อัตโนมัติ)' : ''),
    );
  };

  const { status, qrValue, refCode, machineId, machineName, simulated, result, simulateScan, simulateReceive, reset } =
    useMachineSession({ onReceived: handleReceived });
  const [quantity, setQuantity] = useState(1);
  const resultRef = useRef(null);

  // แลกแก้วสำเร็จแล้ว เลื่อนให้เห็นผลลัพธ์ (คะแนนที่ได้) โดยผู้ใช้ไม่ต้องเลื่อนหาเอง
  useEffect(() => {
    if (status !== RECEIVED) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    resultRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  }, [status]);

  const info = statusInfo[status];
  const StatusIcon = info.icon;
  const qrHidden = status === VERIFIED || status === RECEIVING || status === RECEIVED;

  const handleReceive = () => simulateReceive(quantity);

  const startNew = () => {
    reset();
    setQuantity(1);
  };

  const cancelSession = () => {
    startNew();
    toast.info('ยกเลิกรายการแล้ว ไม่มีการเพิ่มคะแนน');
  };

  return (
    <>
      <Header title="แลกแก้ว" />
      {status === RECEIVED && <Confetti key={refCode} />}

      <div className="space-y-4">
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start gap-3 rounded-3xl border-2 p-4 shadow-card transition-colors duration-500 ${info.className}`}
        >
          <span
            key={status}
            className={`grid size-12 shrink-0 animate-pop-in place-items-center rounded-2xl bg-linear-to-br text-white shadow-md ${info.iconClass}`}
          >
            <StatusIcon className={`size-6 ${info.spin ? 'animate-spin' : ''}`} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold">{info.label}</p>
            <p className="mt-0.5 text-sm leading-relaxed text-muted">{info.detail}</p>
          </div>
        </div>

        {/* คำแนะนำ "แสดง QR Code นี้ให้เครื่องรับแก้วสแกน…" อยู่ในกล่องสถานะด้านบนแล้ว จึงไม่ซ้ำที่นี่ */}
        <section aria-label="QR Code สำหรับให้เครื่องรับแก้วสแกน" className="glass relative overflow-hidden rounded-[2rem] p-5">
          <span className="pointer-events-none absolute -left-10 -top-10 size-32 rounded-full bg-sky-100/60 blur-xl" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-12 -right-10 size-36 rounded-full bg-amber-100/60 blur-xl" aria-hidden="true" />

          {!qrValue ? <p className="relative text-center text-sm text-muted">ยังสร้าง QR Code ไม่ได้ กรุณาเชื่อมต่ออินเทอร์เน็ตสักครั้งเพื่อโหลดข้อมูลบัญชี หลังจากนั้นสร้าง QR ได้แม้ไม่มีเน็ต</p> : qrHidden ? (
            // หลังยืนยันตัวตนแล้ว ซ่อน QR ของรายการนี้ (กันสแกนซ้ำ) และหดการ์ดลง ให้ขั้นตอนถัดไปอยู่ในจอโดยไม่ต้องเลื่อน
            <div className="relative flex animate-fade-in items-center gap-4">
              <span className="grid size-14 shrink-0 animate-pop-in place-items-center rounded-full bg-linear-to-br from-emerald-400 to-teal-600 text-white shadow-glow">
                <CircleCheck className="size-8" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-display text-lg font-semibold text-primary-dark">ยืนยันตัวตนแล้ว</p>
                <p className="text-xs text-muted">
                  {machineName ?? machines[machineId] ?? machineId}
                  {simulated ? ' (จำลอง)' : ''} · ซ่อน QR Code ของรายการนี้แล้ว
                </p>
              </div>
            </div>
          ) : (
            // กรอบไล่สีหมุนรอบ QR (ตกแต่ง)
            <div className="relative mx-auto w-full max-w-[17.75rem] overflow-hidden rounded-[1.6rem] p-1.5 shadow-glow-lg">
              <span
                className="absolute -inset-1/2 animate-spin-slow bg-[conic-gradient(from_0deg,#10b981,#84cc16,#facc15,#06b6d4,#0d9488,#10b981)]"
                aria-hidden="true"
              />
              <div className="relative overflow-hidden rounded-2xl bg-white p-3">
                <QRCodeSVG
                  value={qrValue}
                  size={256}
                  level="M"
                  marginSize={1}
                  fgColor="#10241f"
                  bgColor="#ffffff"
                  title={`QR Code สมาชิก ${user.id}`}
                  style={{ width: '100%', height: 'auto', display: 'block' }}
                />
                {status === VERIFYING && (
                  <span
                    className="absolute inset-x-3 h-0.5 animate-scan rounded-full bg-primary shadow-[0_0_12px_2px] shadow-primary/70"
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
          )}

          <dl className="relative mt-5 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-2xl bg-canvas px-3 py-2.5">
              <dt className="text-xs text-muted">Member ID</dt>
              <dd className="font-display text-lg font-semibold">{user.id}</dd>
            </div>
            <div className="rounded-2xl bg-canvas px-3 py-2.5">
              <dt className="text-xs text-muted">รหัสอ้างอิงรายการ</dt>
              <dd className="font-display text-lg font-semibold tracking-wide">{refCode}</dd>
            </div>
          </dl>

          {status === WAITING && (
            <Button variant="ghost" size="sm" icon={RotateCcw} className="relative mx-auto mt-3 flex" onClick={startNew}>
              สร้าง QR Code ใหม่
            </Button>
          )}

          {!qrHidden && (
            <p className="relative mt-3 text-center text-xs leading-relaxed text-muted">
              เพิ่มความสว่างหน้าจอเพื่อให้เครื่องสแกนได้ง่ายขึ้น · QR เปลี่ยนใหม่เองทุก 2 นาทีครึ่ง ใช้ได้แม้ไม่มีเน็ต
            </p>
          )}
        </section>

        <StepIndicator status={status} />

        {status === RECEIVED && result && (
          <>
            <div
              ref={resultRef}
              className="bg-hero shine relative scroll-mb-28 overflow-hidden rounded-3xl p-5 text-center text-white shadow-glow-lg"
            >
              <Sparkles className="pointer-events-none absolute left-5 top-4 size-5 text-yellow-200" aria-hidden="true" />
              <Sparkles
                className="pointer-events-none absolute right-6 top-8 size-4 text-white"
                style={{ animationDelay: '-1s' }}
                aria-hidden="true"
              />
              <p className="relative text-sm font-medium text-white/90">แลกแก้วสำเร็จ {result.quantity} ใบ</p>
              <p className="relative animate-pop-in font-display text-5xl font-semibold drop-shadow-[0_2px_8px_rgb(0_0_0/0.25)]">
                +{formatPoints(result.pointsEarned)}
                <span className="ml-1.5 text-xl font-medium">คะแนน</span>
              </p>
              <p className="relative mt-1 text-xs text-white/90">รายการนี้บันทึกแล้ว ไม่สามารถรับคะแนนซ้ำได้</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/history"
                className="inline-flex min-h-12 flex-1 basis-32 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border-2 border-primary/15 bg-white/80 px-3 text-[15px] font-medium transition-all hover:border-primary/40 hover:bg-primary-light/60 active:scale-[0.97]"
              >
                <ClipboardList className="size-5" aria-hidden="true" />
                ดูประวัติ
              </Link>
              <Button icon={RotateCcw} onClick={startNew} className="flex-[1.4] basis-40 whitespace-nowrap px-3">
                เริ่มรายการใหม่
              </Button>
            </div>
          </>
        )}

        {DEMO && status !== RECEIVED && (
          <section
            aria-labelledby="sim-title"
            className="relative overflow-hidden rounded-3xl border-2 border-dashed border-amber-400/70 bg-white/80 p-4 pt-6 shadow-card"
          >
            <div
              className="absolute inset-x-0 top-0 h-2 bg-[repeating-linear-gradient(-45deg,#f59e0b_0_10px,#334155_10px_20px)]"
              aria-hidden="true"
            />
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-amber-300 to-orange-500 text-white shadow-md">
                <FlaskConical className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 id="sim-title" className="font-display font-semibold text-warning">
                  แผงทดสอบ: จำลองฝั่งเครื่องรับแก้ว
                </h2>
                <p className="text-xs leading-relaxed text-muted">
                  ใช้ทดสอบโดยไม่ต้องมีเครื่องจริง — ถ้าสแกนด้วยเครื่องจริง (ESP32) สถานะด้านบนจะเปลี่ยนเองอัตโนมัติ
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {(status === WAITING || status === VERIFYING) && (
                <Button icon={ScanLine} className="w-full" loading={status === VERIFYING} onClick={simulateScan}>
                  {status === VERIFYING ? 'กำลังตรวจสอบ…' : 'จำลอง: เครื่องสแกน QR Code สำเร็จ'}
                </Button>
              )}

              {status === VERIFIED && !simulated && (
                <p className="rounded-2xl bg-primary-light px-3 py-2.5 text-sm text-primary-dark">
                  รายการนี้ยืนยันตัวตนโดยเครื่องจริงแล้ว ใส่แก้วที่เครื่องได้เลย ระบบจะบันทึกคะแนนให้อัตโนมัติ
                </p>
              )}

              {(status === VERIFIED || status === RECEIVING) && simulated && (
                <>
                  <QuantityStepper
                    label="จำนวนแก้วที่เครื่องรับ (จำลอง)"
                    value={quantity}
                    onChange={setQuantity}
                    disabled={status === RECEIVING}
                  />
                  <Button icon={CupSoda} className="w-full" loading={status === RECEIVING} onClick={handleReceive}>
                    {status === RECEIVING ? 'กำลังรับแก้ว…' : 'จำลอง: แลกแก้วสำเร็จ'}
                  </Button>
                  <Button variant="secondary" className="w-full" disabled={status === RECEIVING} onClick={cancelSession}>
                    ยกเลิกรายการ
                  </Button>
                </>
              )}
            </div>
          </section>
        )}
      </div>
    </>
  );
}

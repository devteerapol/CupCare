import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, CupSoda, Info, LogOut, Star, UserRound, UserRoundPen } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import DemoBadge from '../components/DemoBadge';
import TierBadge from '../components/TierBadge';
import Modal from '../components/Modal';
import Button from '../components/Button';
import { POINTS_PER_CUP, formatPoints } from '../utils/points';
import { formatThaiDate } from '../utils/formatDate';

// QR Code และประวัติการใช้คะแนน ไม่อยู่ในเมนูนี้ เพราะเข้าได้จากเมนูหลักด้านล่าง (แลกแก้ว / ประวัติ)
const menuItems = [
  { id: 'personal', label: 'ข้อมูลส่วนตัว', icon: UserRoundPen, iconClass: 'bg-sky-50 text-sky-600' },
  { id: 'earn', label: 'วิธีการรับคะแนน', icon: CupSoda, iconClass: 'bg-emerald-50 text-emerald-600' },
  { id: 'about', label: 'เกี่ยวกับ CupCare', icon: Info, iconClass: 'bg-violet-50 text-violet-600' },
];

function InfoRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="shrink-0 text-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm font-medium">{value}</dd>
    </div>
  );
}

export default function Profile() {
  const { user, points, memberTier, resetDemo } = useApp();
  const toast = useToast();
  const navigate = useNavigate();
  const [openSheet, setOpenSheet] = useState(null);
  const [confirmExit, setConfirmExit] = useState(false);

  const closeSheet = () => setOpenSheet(null);

  const exitDemo = async () => {
    const result = await resetDemo();
    setConfirmExit(false);
    navigate('/login', { replace: true });
    if (result.ok) toast.info('ออกจากโหมดทดลองแล้ว ข้อมูลตัวอย่างถูกรีเซ็ต');
    else if (result.reason === 'disabled') toast.info('ออกจากโหมดทดลองแล้ว (ข้อมูลในระบบยังอยู่ครบ)');
    else toast.info('ออกจากโหมดทดลองแล้ว (ออฟไลน์อยู่ จึงไม่ได้รีเซ็ตข้อมูล)');
  };

  const sheets = {
    personal: {
      title: 'ข้อมูลส่วนตัว',
      description: 'ข้อมูลผู้ใช้ตัวอย่าง ไม่ใช่ข้อมูลบุคคลจริง',
      body: (
        <dl className="divide-y divide-line">
          <InfoRow label="ชื่อ" value={user.name} />
          <InfoRow label="Member ID" value={user.id} />
          <InfoRow label="ระดับสมาชิก" value={memberTier.current.name} />
          <InfoRow label="เบอร์โทรศัพท์" value={user.phone} />
          <InfoRow label="อีเมล" value={user.email} />
          <InfoRow label="เริ่มใช้งาน" value={formatThaiDate(user.memberSince, { long: true })} />
        </dl>
      ),
    },
    earn: {
      title: 'วิธีการรับคะแนน',
      description: 'เงื่อนไขตัวอย่างสำหรับต้นแบบ',
      body: (
        <ol className="space-y-3">
          {[
            'กดปุ่ม “แลกแก้ว” ตรงกลางเมนูด้านล่าง',
            'แสดง QR Code ให้เครื่องรับแก้ว CupCare สแกนเพื่อยืนยันตัวตน',
            'เมื่อยืนยันตัวตนสำเร็จ ใส่แก้วพลาสติกทีละใบตามคำแนะนำบนหน้าจอเครื่อง',
            `เมื่อแลกแก้วสำเร็จ จะได้รับ ${POINTS_PER_CUP} คะแนนต่อแก้ว 1 ใบ`,
            'นำคะแนนสะสมไปใช้รับสิทธิประโยชน์ในหน้า “ใช้คะแนน”',
          ].map((step, index) => (
            <li key={step} className="flex gap-3">
              <span className="btn-gradient grid size-8 shrink-0 place-items-center rounded-full font-display text-sm font-semibold text-white">
                {index + 1}
              </span>
              <span className="pt-0.5 text-sm leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      ),
    },
    about: {
      title: 'เกี่ยวกับ CupCare',
      description: 'เวอร์ชันต้นแบบ 0.1.0',
      body: (
        <div className="space-y-3 text-sm leading-relaxed">
          <p>
            CupCare เป็นเว็บแอปพลิเคชันสำหรับผู้ใช้เครื่องรับแก้วพลาสติกอัตโนมัติที่ใช้ปัญญาประดิษฐ์ ใช้ตรวจสอบประวัติการแลกแก้ว
            คะแนนสะสม และใช้คะแนนรับสิทธิประโยชน์ผ่านโทรศัพท์มือถือ
          </p>
          <p className="text-muted">
            โครงงาน: การพัฒนาเครื่องรับแก้วพลาสติกอัตโนมัติที่ใช้ปัญญาประดิษฐ์เพื่อให้บริการผู้ใช้ (Development of an Automatic
            Plastic Cup Receiving Machine Using Artificial Intelligence to Provide User Services)
          </p>
          <p className="rounded-2xl bg-warning-light p-3 text-warning">
            เวอร์ชันนี้เป็นต้นแบบส่วนหน้า (Frontend Prototype) ใช้ข้อมูลจำลองทั้งหมด ยังไม่เชื่อมต่อเครื่องรับแก้ว ระบบสมาชิก
            หรือร้านค้าจริง
          </p>
        </div>
      ),
    },
  };

  const activeSheet = openSheet ? sheets[openSheet] : null;

  return (
    <>
      <header className="flex items-center justify-between gap-3 pb-2 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <h1 className="text-gradient font-display text-2xl font-semibold">ข้อมูลบัญชี</h1>
        <DemoBadge />
      </header>

      <div className="stagger mt-3 space-y-4">
        <section className="glass relative flex items-center gap-4 overflow-hidden rounded-3xl p-5">
          <span className="pointer-events-none absolute -right-8 -top-10 size-32 rounded-full bg-linear-to-br from-sky-100/70 to-amber-100/70" aria-hidden="true" />
          {/* วงแหวนไล่สีหมุนรอบรูปโปรไฟล์ */}
          <span className="relative grid size-20 shrink-0 place-items-center">
            <span
              className="absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#10b981,#84cc16,#facc15,#06b6d4,#10b981)]"
              aria-hidden="true"
            />
            <span className="relative grid size-[4.25rem] place-items-center rounded-full bg-linear-to-br from-emerald-50 to-teal-100 text-primary ring-4 ring-white">
              <UserRound className="size-9" aria-hidden="true" />
            </span>
          </span>
          <div className="relative min-w-0">
            <p className="truncate font-display text-xl font-semibold">{user.name}</p>
            <p className="text-sm text-muted">
              Member ID: <span className="font-medium text-ink">{user.id}</span>
            </p>
            <TierBadge tier={memberTier.current} className="mt-1.5" />
          </div>
        </section>

        <Link
          to="/points"
          className="bg-hero lift relative flex items-center gap-3 overflow-hidden rounded-3xl p-4 text-white shadow-glow-lg"
        >
          <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-yellow-200 to-amber-400 text-amber-700 shadow-lg">
            <Star className="size-6 fill-amber-50" aria-hidden="true" />
          </span>
          <span className="relative min-w-0 flex-1">
            <span className="block text-xs text-white/90">คะแนนสะสม</span>
            <span className="font-display text-2xl font-semibold">
              {formatPoints(points)} <span className="text-sm font-medium">คะแนน</span>
            </span>
          </span>
          <ChevronRight className="relative size-6" aria-hidden="true" />
        </Link>

        <nav aria-label="เมนูบัญชี">
          <ul className="glass divide-y divide-line/70 rounded-3xl px-2 py-1">
            {menuItems.map(({ id, label, icon: Icon, iconClass }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setOpenSheet(id)}
                  className="flex min-h-16 w-full items-center gap-4 rounded-2xl px-3 text-left transition-colors hover:bg-primary-light/50"
                >
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconClass}`}>
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 text-[15px] font-normal text-ink">{label}</span>
                  <ChevronRight className="size-5 shrink-0 text-muted/60" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <Button variant="danger" icon={LogOut} className="w-full" onClick={() => setConfirmExit(true)}>
          ออกจากโหมดทดลอง
        </Button>
      </div>

      <Modal open={Boolean(activeSheet)} onClose={closeSheet} title={activeSheet?.title} description={activeSheet?.description}>
        {activeSheet?.body}
      </Modal>

      <Modal
        open={confirmExit}
        onClose={() => setConfirmExit(false)}
        title="ออกจากโหมดทดลอง?"
        description="ข้อมูลที่ทดลองทำไว้จะถูกรีเซ็ตกลับเป็นข้อมูลตัวอย่างเริ่มต้น"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmExit(false)} data-autofocus>
              อยู่ต่อ
            </Button>
            <Button variant="primary" onClick={exitDemo}>
              ออกจากโหมดทดลอง
            </Button>
          </>
        }
      />
    </>
  );
}

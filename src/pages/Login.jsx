import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, QrCode, Sparkles, UserRound } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import Logo from '../components/Logo';
import DemoBadge from '../components/DemoBadge';
import Button from '../components/Button';
import DecorBackground from '../components/DecorBackground';

export default function Login() {
  const navigate = useNavigate();
  const toast = useToast();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const enterDemo = (message = 'เข้าสู่โหมดทดลองด้วยข้อมูลตัวอย่าง') => {
    setPassword('');
    navigate('/', { replace: true });
    toast.success(message);
  };

  // ไม่มีการตรวจสอบบัญชีจริง ไม่เก็บและไม่ส่งรหัสผ่านไปที่ใด
  const handleSubmit = (event) => {
    event.preventDefault();
    if (!identifier.trim() || !password) {
      toast.error('กรุณากรอกเบอร์โทรศัพท์หรืออีเมล และรหัสผ่าน');
      return;
    }
    enterDemo('เข้าสู่โหมดทดลองแล้ว (ยังไม่มีการตรวจสอบบัญชีจริง)');
  };

  const inputClass =
    'w-full min-h-12 rounded-2xl border border-line bg-surface pl-11 pr-4 text-[16px] text-ink placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15';

  return (
    <main className="stagger mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1rem)] sm:px-6">
      <DecorBackground />
      <div className="flex justify-end">
        <DemoBadge />
      </div>

      <div className="mt-6 flex flex-col items-center text-center">
        <Logo size="lg" />
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-sm font-medium text-primary-dark shadow-sm">
          <Sparkles className="size-4 text-amber-500" aria-hidden="true" />
          ทำดีได้…แค่ใช้แก้วให้คุ้มค่า
        </p>
      </div>

      <section className="glass relative mt-8 overflow-hidden rounded-[2rem] p-5 sm:p-6">
        <h1 className="text-gradient font-display text-2xl font-semibold">เข้าสู่ระบบ</h1>
        <p className="mt-1 text-sm text-muted">หน้าตัวอย่างแนวคิดการเข้าสู่ระบบ ยังไม่มีระบบสมาชิกจริง</p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit} noValidate>
          <div>
            <label htmlFor="identifier" className="mb-1.5 block text-sm font-medium">
              เบอร์โทรศัพท์หรืออีเมล
            </label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="identifier"
                type="text"
                inputMode="email"
                autoComplete="off"
                placeholder="08X-XXX-XXXX"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">
              รหัสผ่าน
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="off"
                placeholder="รหัสผ่าน"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${inputClass} pr-12`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted hover:text-ink"
                aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <Button type="submit" className="w-full">
            เข้าสู่ระบบ
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-muted" role="separator">
          <span className="h-px flex-1 bg-line" />
          หรือ
          <span className="h-px flex-1 bg-line" />
        </div>

        <Button variant="soft" icon={Sparkles} className="w-full" onClick={() => enterDemo()}>
          ทดลองใช้งานด้วยข้อมูลตัวอย่าง
        </Button>

        <div className="mt-5 flex gap-3 rounded-2xl bg-linear-to-r from-emerald-50 to-lime-50 p-3 ring-1 ring-emerald-100">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br from-emerald-400 to-teal-600 text-white shadow-md">
            <QrCode className="size-5" aria-hidden="true" />
          </span>
          <p className="text-xs leading-relaxed text-muted">
            <span className="block font-medium text-ink">ใช้งานที่เครื่องรับแก้วด้วย QR Code ของคุณ</span>
            หลังเข้าสู่ระบบ กดปุ่ม “แลกแก้ว” ตรงกลางเมนูด้านล่าง แล้วแสดง QR Code ให้เครื่องรับแก้วสแกนเพื่อยืนยันตัวตน
          </p>
        </div>
      </section>

      <p className="mt-auto pt-6 text-center text-xs leading-relaxed text-muted">
        ต้นแบบ (Prototype) — ไม่มีการบันทึกรหัสผ่านหรือส่งข้อมูลออกจากเบราว์เซอร์
      </p>
    </main>
  );
}

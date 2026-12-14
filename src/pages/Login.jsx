import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, QrCode, Sparkles, UserRound } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import Logo from '../components/Logo';
import {request,fetchState,clientId} from '../lib/api';
import Button from '../components/Button';
import DecorBackground from '../components/DecorBackground';

export default function Login({onLogin}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [register, toggle] = useState(false);
  const [name,setName]=useState('');
  const [busy,setBusy]=useState(false);
  const handleSubmit=async event=>{
    event.preventDefault();
    if(busy)return;
    setBusy(true);
    try{
      const body={email:identifier.trim(),password,...(register?{name:name.trim()}:{})};
      await request('/api/member/login',{method:'POST',body});
      try{localStorage.setItem('cupcare-account',clientId('IN'))}catch{}
      const data=await fetchState();
      navigate('/',{replace:true});
      onLogin(data);
    }catch(err){
      toast.error(err.body?.error || 'เข้าสู่ระบบไม่ได้ กรุณาตรวจการเชื่อมต่อและคุกกี้');
    }finally{setBusy(false)}
  };

  const inputClass =
    'w-full min-h-12 rounded-2xl border border-line bg-surface pl-11 pr-4 text-[16px] text-ink placeholder:text-muted/80 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15';

  return (
    <main className="stagger mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1rem)] sm:px-6">
      <DecorBackground />
      <div className="flex justify-end">
        
      </div>

      <div className="mt-6 flex flex-col items-center text-center">
        <Logo size="lg" />
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-sm font-medium text-primary-dark shadow-sm">
          <Sparkles className="size-4 text-amber-500" aria-hidden="true" />
          ทำดีได้…แค่ใช้แก้วให้คุ้มค่า
        </p>
      </div>

      <section className="glass relative mt-8 overflow-hidden rounded-[2rem] p-5 sm:p-6">
        <h1 className="text-gradient font-display text-2xl font-semibold">{register?'สมัครสมาชิก':'เข้าสู่ระบบ'}</h1>
        <p className="mt-1 text-sm text-muted">ใช้บัญชี CupCare ของคุณเพื่อสะสมแต้มและดูประวัติ</p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit} >
          {register&&<label className="block text-sm">ชื่อที่แสดง<input className={inputClass} value={name} onChange={e=>setName(e.target.value)} required maxLength={60}/></label>}
          <div>
            <label htmlFor="identifier" className="mb-1.5 block text-sm font-medium">
              อีเมล
            </label>
            <div className="relative">
              <UserRound className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="identifier"
                type="email" required
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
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
                autoComplete={register?'new-password':'current-password'} minLength={10} required
                placeholder="รหัสผ่านอย่างน้อย 10 ตัวอักษร"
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

          <Button type="submit" className="w-full" loading={busy}>
            {register ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-muted" role="separator">
          <span className="h-px flex-1 bg-line" />
          หรือ
          <span className="h-px flex-1 bg-line" />
        </div>

        <Button variant="soft" icon={Sparkles} className="w-full" disabled={busy} onClick={()=>toggle(!register)}>
          {register?'มีบัญชีแล้ว เข้าสู่ระบบ':'สมัครสมาชิกใหม่'}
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
        หากใช้เครื่องร่วมกับผู้อื่น กรุณาออกจากระบบทุกครั้ง
      </p>
    </main>
  );
}

import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/** ส่วนหัวของหน้ารอง: ปุ่มย้อนกลับ + ชื่อหน้า + พื้นที่ด้านขวา (ไม่บังคับ) */
export default function Header({ title, backTo = '/', right }) {
  const navigate = useNavigate();

  const goBack = () => {
    // ถ้าเปิดหน้านี้โดยตรง (ไม่มีหน้าก่อนหน้าในแอป) ให้กลับไปหน้าที่กำหนด
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate(backTo);
  };

  return (
    <header className="sticky top-0 z-30 -mx-4 mb-4 flex items-center gap-3 bg-topbar/95 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] sm:-mx-6 sm:px-6">
      <button
        type="button"
        onClick={goBack}
        className="glass grid size-11 shrink-0 place-items-center rounded-2xl text-primary-dark transition-transform hover:-translate-x-0.5 active:scale-95"
        aria-label="ย้อนกลับ"
      >
        <ChevronLeft className="size-6" aria-hidden="true" />
      </button>
      <h1 className="text-gradient min-w-0 flex-1 truncate py-0.5 font-display text-2xl font-semibold">{title}</h1>
      {right}
    </header>
  );
}

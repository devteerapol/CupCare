import { ClipboardList, House, QrCode, Star, UserRound } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'หน้าแรก', icon: House, match: ['/'] },
  { to: '/history', label: 'ประวัติ', icon: ClipboardList, match: ['/history'] },
  // ปุ่มหลักตรงกลาง: เปิด QR Code ให้เครื่องสแกนได้จากทุกหน้า
  { to: '/my-qr', label: 'แลกแก้ว', icon: QrCode, match: ['/my-qr'], primary: true },
  // หน้าใช้คะแนน (Rewards) เข้าถึงผ่านหน้าคะแนน จึงให้แท็บ "คะแนน" active ด้วย
  { to: '/points', label: 'คะแนน', icon: Star, match: ['/points', '/rewards'] },
  { to: '/profile', label: 'บัญชี', icon: UserRound, match: ['/profile'] },
];

export default function BottomNavigation() {
  const { pathname } = useLocation();

  return (
    <nav aria-label="เมนูหลัก" className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom)+0.6rem)]">
      <ul className="mx-auto grid max-w-md grid-cols-5 rounded-[1.75rem] border border-white bg-white/95 px-1 shadow-float md:max-w-2xl">
        {navItems.map(({ to, label, icon: Icon, match, primary }) => {
          const active = match.includes(pathname);

          if (primary) {
            return (
              <li key={to} className="flex justify-center">
                <Link
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className="flex min-h-16 flex-col items-center justify-end gap-1 pb-2 text-xs font-medium text-primary-dark"
                >
                  {/* วงแสงกระจายเฉพาะตอนยังไม่ได้อยู่หน้า QR เพื่อชวนให้กด */}
                  <span className={`relative -mt-7 rounded-full ${active ? '' : 'ring-pulse'}`}>
                    <span className="btn-gradient relative grid size-14 place-items-center rounded-full text-white ring-4 ring-white">
                      <Icon className="size-7" aria-hidden="true" />
                    </span>
                  </span>
                  {label}
                </Link>
              </li>
            );
          }

          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`group flex min-h-16 flex-col items-center justify-center gap-1 py-2 text-xs transition-colors ${
                  active ? 'font-medium text-primary-dark' : 'text-muted hover:text-ink'
                }`}
              >
                <span
                  className={`grid h-8 w-12 place-items-center rounded-full transition-colors ${
                    active ? 'bg-primary-light text-primary' : 'group-hover:bg-primary-light/60'
                  }`}
                >
                  <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

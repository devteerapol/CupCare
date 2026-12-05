import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import BottomNavigation from './BottomNavigation';
import DecorBackground from './DecorBackground';
import SyncStatus from './SyncStatus';

export default function AppLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <DecorBackground />
      {/* เว้นพื้นที่ด้านล่างเท่าความสูง Bottom Navigation + Safe Area เพื่อไม่ให้บังเนื้อหา */}
      <main className="mx-auto w-full max-w-md px-4 pb-[calc(env(safe-area-inset-bottom)+7.5rem)] sm:px-6 md:max-w-2xl">
        {/* key ตาม pathname เพื่อเล่นแอนิเมชันเปิดหน้าใหม่ทุกครั้งที่เปลี่ยนหน้า */}
        <div key={pathname} className="stagger">
          <Outlet />
        </div>
      </main>
      <SyncStatus />
      <BottomNavigation />
    </>
  );
}

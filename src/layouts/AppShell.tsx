import { useEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { BottomNav } from '../components/BottomNav';

export function AppShell() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  // Open each new page at the top, but leave the browser's back and forward positions alone.
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, navigationType]);

  return (
    <div className="app-frame">
      <Navbar />
      <main id="main-content">
        <Outlet />
      </main>
      <BottomNav />
      <Footer />
    </div>
  );
}

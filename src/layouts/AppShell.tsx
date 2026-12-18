import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { BottomNav } from '../components/BottomNav';

export function AppShell() {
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

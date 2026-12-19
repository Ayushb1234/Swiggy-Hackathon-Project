import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BarChart3, ChevronDown, Compass, Flame, Gem, Menu, Sparkles, Utensils, X, UserRound } from 'lucide-react';
import { Brand } from './Brand';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Discover', icon: Compass, end: true },
  { to: '/trending', label: 'Trending', icon: Flame },
  { to: '/ai', label: 'AI Food Assistant', icon: Sparkles },
  { to: '/gems', label: 'Local Gems', icon: Gem },
  { to: '/insights', label: 'Campus Insights', icon: BarChart3 },
];
const campuses = ['Choose your campus', 'CampusLoop Demo University', 'C. V. Raman Global University', 'KIIT University', 'IIT Bhubaneswar'];

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [campus, setCampus] = useState(campuses[1]);
  const location = useLocation();
  const { user, logout } = useAuth();

  useEffect(() => {
    const stored = window.localStorage.getItem('campusloop_campus');
    if (stored && campuses.includes(stored)) setCampus(stored);
  }, []);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  function updateCampus(value: string) { setCampus(value); window.localStorage.setItem('campusloop_campus', value); }

  return (
    <header className="topbar">
      <div className="topbar-inner page-container">
        {/* A signed-in account already has its own campus, so the picker is only for visitors. */}
        <div className="topbar-left"><Brand />{!user && <label className="campus-picker"><span className="campus-pin" aria-hidden="true" /><span className="campus-picker-copy"><span className="campus-picker-label">Your campus</span><select aria-label="Select your campus" value={campus} onChange={(event) => updateCampus(event.target.value)}>{campuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></span><ChevronDown size={14} className="campus-chevron" /></label>}</div>
        <nav className="desktop-nav" aria-label="Main navigation">{navItems.map(({ to, label, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>{label}</NavLink>)}</nav>
        <div className="topbar-actions"><Link to="/integrations/swiggy" className="swiggy-connect"><span className="swiggy-dot" />Connect Swiggy</Link>{user ? <><Link to="/dashboard" className="login-link">Dashboard</Link>{user.role === 'admin' && <Link to="/admin/insights" className="login-link">Admin insights</Link>}{user.role === 'partner' && <Link to="/partner/insights" className="login-link">Partner insights</Link>}<Link to="/profile" className="profile-nav-link"><span className="nav-avatar">{user.fullName.slice(0, 1).toUpperCase()}</span>Account</Link><button className="nav-logout" onClick={logout}>Sign out</button></> : <><Link to="/login" className="login-link">Sign in</Link><Link to="/register" className="button button-small button-primary">Get started</Link></>}</div>
        <button className="mobile-menu-button" aria-label={mobileOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)}>{mobileOpen ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
      {mobileOpen && <div className="mobile-menu page-container">{!user && <div className="mobile-campus-row"><span className="campus-pin" /><select aria-label="Select your campus" value={campus} onChange={(e) => updateCampus(e.target.value)}>{campuses.map((item) => <option key={item} value={item}>{item}</option>)}</select></div>}<nav aria-label="Mobile navigation">{navItems.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}><Icon size={18} />{label}</NavLink>)}</nav><div className="mobile-menu-actions">{user ? <><Link to="/dashboard" className="button button-outline"><UserRound size={16} />Dashboard</Link><button className="button button-primary" onClick={logout}>Sign out</button></> : <><Link to="/integrations/swiggy" className="button button-outline"><Utensils size={16} />Connect Swiggy</Link><Link to="/register" className="button button-primary">Create your account</Link></>}</div></div>}
    </header>
  );
}

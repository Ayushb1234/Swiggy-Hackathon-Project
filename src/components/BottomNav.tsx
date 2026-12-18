import { NavLink } from 'react-router-dom';
import { BarChart3, Compass, Flame, Gem, Sparkles } from 'lucide-react';

const items = [
  { to: '/', label: 'Discover', icon: Compass, end: true },
  { to: '/trending', label: 'Trending', icon: Flame },
  { to: '/ai', label: 'AI', icon: Sparkles },
  { to: '/gems', label: 'Gems', icon: Gem },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Quick navigation">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `bottom-nav-item${isActive ? ' active' : ''}`}>
          <Icon size={19} strokeWidth={2.1} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

import { UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="CampusLoop home">
      <span className="brand-mark"><UtensilsCrossed size={19} strokeWidth={2.5} /></span>
      <span className="brand-word">campus<span>loop</span></span>
    </Link>
  );
}

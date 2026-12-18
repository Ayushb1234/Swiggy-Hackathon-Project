import { ArrowUpRight, Instagram, Linkedin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from './Brand';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-container footer-main">
        <div className="footer-brand-column">
          <Brand />
          <p>Discover what your campus loves.<br />Find your next favourite meal.</p>
          <span className="footer-demo-label">Independent campus discovery platform</span>
        </div>
        <div className="footer-link-column">
          <strong>Explore</strong>
          <Link to="/trending">Trending food</Link>
          <Link to="/gems">Local gems</Link>
          <Link to="/insights">Campus insights</Link>
        </div>
        <div className="footer-link-column">
          <strong>CampusLoop</strong>
          <Link to="/ai">Food assistant</Link>
          <Link to="/integrations/swiggy">Swiggy integration</Link>
          <Link to="/register">Join your campus</Link>
        </div>
        <div className="footer-note-column">
          <span className="footer-note-icon">✳</span>
          <strong>Built around campus cravings.</strong>
          <p>Demo food picks are illustrative. Live campus insights will appear as verified activity is collected.</p>
          <div className="footer-socials"><a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={16} /></a><a href="https://www.linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin size={16} /></a><a href="mailto:hello@campusloop.example" aria-label="Email CampusLoop"><ArrowUpRight size={16} /></a></div>
        </div>
      </div>
      <div className="page-container footer-bottom"><span>© {new Date().getFullYear()} CampusLoop. Built for campus communities.</span><span>Not affiliated with Swiggy.</span></div>
    </footer>
  );
}

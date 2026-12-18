import { ArrowLeft, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

export function ComingSoonPage({ moduleName }: { moduleName: string }) {
  return (
    <section className="coming-soon page-container">
      <span className="coming-soon-icon"><Sparkles size={23} /></span>
      <span className="eyebrow">CAMPUSLOOP BUILD ROADMAP</span>
      <h1>This part is up next.</h1>
      <p><strong>{moduleName}</strong> will be built as the next module. The navigation is already connected so the app structure can grow without reworking the foundation.</p>
      <Link to="/" className="button button-primary"><ArrowLeft size={16} /> Back to Discover</Link>
    </section>
  );
}

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, MapPin, MessageCircle, Plus, Search, Store, ThumbsUp, Utensils, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getGems, submitGem, type GemStatus, type GemSuggestion, type GemSubmission } from '../lib/gemsApi';

// The two list fields stay as raw text while typing; splitting on every keystroke would eat commas and spaces.
type GemForm = Omit<GemSubmission, 'cuisines' | 'popularDishes'> & { cuisines: string; popularDishes: string };

const emptyForm: GemForm = {
  name: '', description: '', address: '', locality: '', contactPhone: '', cuisines: '', popularDishes: '',
  priceMin: 50, priceMax: 200, mapsUrl: '', whyStudentsLove: '', imageUrl: '',
};

const statusLabels: Record<GemStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  community_verified: 'Community verified',
  contact_pending: 'Contact pending',
  partner_onboarding: 'Partner onboarding',
  listed_on_swiggy: 'Listed on Swiggy',
  not_proceeding: 'Not proceeding',
};

function splitList(value: string) {
  return value.split(',').map((item) => item.trim()).filter(Boolean);
}

export function LocalGemsPage() {
  const { user, token } = useAuth();
  const [items, setItems] = useState<GemSuggestion[]>([]);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<GemForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getGems({ q: search, college: user?.college, campusLocation: user?.campusLocation });
      setItems(result.suggestions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Local Gems.');
    } finally {
      setLoading(false);
    }
  }, [search, user?.college, user?.campusLocation]);

  useEffect(() => { void load(); }, [load]);

  function update<K extends keyof GemForm>(key: K, value: GemForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const result = await submitGem(token, { ...form, cuisines: splitList(form.cuisines), popularDishes: splitList(form.popularDishes) });
      setSuccess(result.message);
      setForm(emptyForm);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit this restaurant.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="gems-page page-container">
      <section className="gems-hero">
        <div className="gems-hero-copy">
          <span className="eyebrow"><Store size={13} /> CAMPUS-POWERED FOOD DISCOVERY</span>
          <h1>Know a hidden food gem?<br /><em>Put it on the map.</em></h1>
          <p>Your favourite local spots deserve to be discovered. Share the places students love and help your campus find its next food favourite.</p>
          <div className="gems-hero-actions">
            <button className="button button-primary" type="button" onClick={() => setShowForm((value) => !value)}>
              <Plus size={16} /> Suggest a restaurant
            </button>
            {user?.role === 'admin' && <Link className="button button-outline" to="/admin/local-gems">Open review dashboard</Link>}
          </div>
          <div className="gems-hero-note"><BadgeCheck size={14} /> Community suggestions are reviewed before being marked verified.</div>
        </div>
        <div className="gems-hero-art" aria-hidden="true">
          <div className="gems-art-main"><Store size={62} /><span>LOCAL FAVOURITE</span></div>
          <div className="gems-art-pin"><MapPin size={19} /><span>Hidden near you</span></div>
          <div className="gems-art-sticker">Good food<br />travels by word<br />of mouth.</div>
        </div>
      </section>

      {error && <div className="form-alert" role="alert">{error}</div>}
      {success && <div className="form-success" role="status">{success}</div>}

      {showForm && (
        <section className="gems-form-panel" id="suggest-restaurant">
          <div className="section-heading">
            <div><span className="eyebrow">COMMUNITY SUBMISSION</span><h2>Suggest a local favourite</h2><p>Contact details are private and visible only to authorised CampusLoop administrators.</p></div>
            <button type="button" className="button button-ghost button-small" onClick={() => setShowForm(false)}>Close</button>
          </div>
          {!user ? (
            <div className="gems-signin-callout"><p>Sign in with your student account to submit a restaurant for your campus.</p><Link className="button button-primary" to="/login">Sign in to continue</Link></div>
          ) : user.role !== 'student' ? (
            <div className="gems-signin-callout"><p>Restaurant suggestions can be submitted from student accounts.</p></div>
          ) : (
            <form className="gems-form" onSubmit={handleSubmit}>
              <label className="field-label">Restaurant / shop name<input required minLength={2} maxLength={100} value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="e.g. Sharma Ji Dosa Corner" /></label>
              <label className="field-label">Short description<input required minLength={15} maxLength={500} value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="What kind of place is it?" /></label>
              <div className="form-two-col">
                <label className="field-label">Locality<input required minLength={2} maxLength={120} value={form.locality} onChange={(e) => update('locality', e.target.value)} placeholder="e.g. Patia" /></label>
                <label className="field-label">Private contact number<input required type="tel" value={form.contactPhone} onChange={(e) => update('contactPhone', e.target.value)} placeholder="Restaurant contact number" /></label>
              </div>
              <label className="field-label">Full address<textarea required minLength={5} maxLength={250} rows={2} value={form.address} onChange={(e) => update('address', e.target.value)} placeholder="Street, landmark, locality, city" /></label>
              <div className="form-two-col">
                <label className="field-label">Cuisines (comma-separated)<input required value={form.cuisines} onChange={(e) => update('cuisines', e.target.value)} placeholder="South Indian, Chinese" /></label>
                <label className="field-label">Popular dishes (comma-separated)<input required value={form.popularDishes} onChange={(e) => update('popularDishes', e.target.value)} placeholder="Masala dosa, idli" /></label>
              </div>
              <div className="form-two-col">
                <label className="field-label">Minimum budget (₹)<input required type="number" min={0} max={50000} value={form.priceMin} onChange={(e) => update('priceMin', Number(e.target.value))} /></label>
                <label className="field-label">Maximum budget (₹)<input required type="number" min={0} max={50000} value={form.priceMax} onChange={(e) => update('priceMax', Number(e.target.value))} /></label>
              </div>
              <label className="field-label">Why do students love this place?<textarea required minLength={15} maxLength={600} rows={3} value={form.whyStudentsLove} onChange={(e) => update('whyStudentsLove', e.target.value)} placeholder="Tell the campus what makes it special..." /></label>
              <div className="form-two-col">
                <label className="field-label">Google Maps link (optional)<input type="url" value={form.mapsUrl} onChange={(e) => update('mapsUrl', e.target.value)} placeholder="https://maps.google.com/..." /></label>
                <label className="field-label">Food photo URL (optional)<input type="url" value={form.imageUrl} onChange={(e) => update('imageUrl', e.target.value)} placeholder="https://..." /></label>
              </div>
              <div className="gems-private-note"><BadgeCheck size={15} /> Your contact number is not shown publicly. It is only available to authorised reviewers for verification.</div>
              <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit restaurant for review'} <ArrowRight size={15} /></button>
            </form>
          )}
        </section>
      )}

      <section className="gems-list-section">
        <div className="section-heading">
          <div><span className="eyebrow">THE CAMPUS COMMUNITY LIST</span><h2>Local gems worth knowing</h2><p>Student-submitted discoveries. A suggestion is not an official restaurant partnership.</p></div>
          <div className="gems-search"><Search size={16} /><input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') setSearch(query.trim()); }} placeholder="Search restaurants or dishes" /><button type="button" onClick={() => setSearch(query.trim())}>Search</button></div>
        </div>
        {loading ? <div className="gems-empty-state">Loading campus suggestions…</div> : items.length ? (
          <div className="gems-grid">{items.map((item) => <GemCard key={item.id} item={item} />)}</div>
        ) : (
          <div className="gems-empty-state"><div><Store size={26} /></div><h3>{search ? `No local gems match “${search}”` : 'No local gems submitted yet'}</h3><p>{search ? 'Try another dish or restaurant name, or suggest a place yourself.' : 'Be the first student to introduce your campus to a hidden food favourite.'}</p><button className="button button-secondary" type="button" onClick={() => setShowForm(true)}>{search ? 'Suggest a restaurant' : 'Suggest the first restaurant'}</button></div>
        )}
      </section>
      <div className="gems-footnote"><Utensils size={14} /> Popularity counts represent CampusLoop community actions, not Swiggy orders or verified sales.</div>
    </div>
  );
}

function GemCard({ item }: { item: GemSuggestion }) {
  return (
    <article className="gem-card">
      <Link to={`/gems/${item.id}`} className="gem-card-image" aria-label={`View ${item.name}`}>
        {item.imageUrl ? <img src={item.imageUrl} alt={`${item.name} food`} loading="lazy" /> : <div className="gem-image-placeholder"><Store size={36} /><span>LOCAL FOOD GEM</span></div>}
        <span className={`gem-status gem-status-${item.status}`}>{statusLabels[item.status]}</span>
      </Link>
      <div className="gem-card-body">
        <div className="gem-card-title-row"><div><h3><Link to={`/gems/${item.id}`}>{item.name}</Link></h3><span><MapPin size={12} /> {item.locality}</span></div><strong className="gem-price">₹{item.priceMin}–{item.priceMax}</strong></div>
        <p>{item.description}</p>
        <div className="gem-chip-row">{item.cuisines.slice(0, 3).map((cuisine) => <span key={cuisine}>{cuisine}</span>)}</div>
        <div className="gem-card-stats"><span><ThumbsUp size={13} /> {item.supportCount} supports</span><span><Wallet size={13} /> {item.wouldOrderCount} would order</span><span><MessageCircle size={13} /> {item.commentCount}</span></div>
        <Link className="gem-card-link" to={`/gems/${item.id}`}>Explore this place <ArrowRight size={14} /></Link>
      </div>
    </article>
  );
}

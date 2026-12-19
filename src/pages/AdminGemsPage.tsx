import { useCallback, useEffect, useState } from 'react';
import { Download, Filter, MapPin, MessageSquare, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  downloadGemExport, getAdminGemComments, getAdminGems, moderateGemComment, updateGemStatus,
  type AdminGem, type AdminGemComment, type GemStatus,
} from '../lib/gemsApi';

const statuses: Array<{ value: GemStatus; label: string }> = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'community_verified', label: 'Community verified' },
  { value: 'contact_pending', label: 'Contact pending' },
  { value: 'partner_onboarding', label: 'Partner onboarding' },
  { value: 'listed_on_swiggy', label: 'Listed on Swiggy' },
  { value: 'not_proceeding', label: 'Not proceeding' },
];

export function AdminGemsPage() {
  const { token } = useAuth();
  const [items, setItems] = useState<AdminGem[]>([]);
  const [comments, setComments] = useState<AdminGemComment[]>([]);
  const [filter, setFilter] = useState('');
  const [view, setView] = useState<'leads' | 'comments'>('leads');
  const [showHidden, setShowHidden] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, { status: GemStatus; note: string }>>({});
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const result = await getAdminGems(token, filter);
      setItems(result.suggestions);
      setDrafts((current) => {
        const next = { ...current };
        for (const item of result.suggestions) next[item.id] = { status: item.status, note: item.reviewNote || '' };
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load restaurant leads.');
    } finally {
      setLoading(false);
    }
  }, [token, filter]);

  const loadComments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const result = await getAdminGemComments(token, showHidden);
      setComments(result.comments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load community comments.');
    } finally {
      setLoading(false);
    }
  }, [token, showHidden]);

  useEffect(() => { if (view === 'leads') void load(); else void loadComments(); }, [view, load, loadComments]);

  async function save(item: AdminGem) {
    if (!token) return;
    const draft = drafts[item.id];
    if (!draft) return;
    setBusyId(item.id);
    setError('');
    setSuccess('');
    try {
      await updateGemStatus(token, item.id, draft.status, draft.note);
      setSuccess(`${item.name}: review status updated.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this restaurant.');
    } finally {
      setBusyId('');
    }
  }

  async function exportCsv() {
    if (!token) return;
    setExporting(true);
    setError('');
    try { await downloadGemExport(token); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not export leads.'); }
    finally { setExporting(false); }
  }

  async function moderate(comment: AdminGemComment) {
    if (!token) return;
    setBusyId(comment.id);
    setError('');
    setSuccess('');
    try {
      await moderateGemComment(token, comment.id, !comment.isHidden);
      setSuccess(comment.isHidden ? 'Comment restored.' : 'Comment hidden from public view.');
      await loadComments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not moderate this comment.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="page-container gems-admin-page">
      <section className="gems-admin-hero"><div><span className="eyebrow"><ShieldCheck size={13} /> ADMINISTRATION</span><h1>Local Gems review desk</h1><p>Verify community-submitted restaurant leads, review private contact details and moderate comments.</p></div><button className="button button-primary" type="button" onClick={() => void exportCsv()} disabled={exporting}><Download size={16} /> {exporting ? 'Preparing export…' : 'Export restaurant leads'}</button></section>
      {error && <div className="form-alert" role="alert">{error}</div>}
      {success && <div className="form-success" role="status">{success}</div>}
      <div className="gems-admin-tabs"><button type="button" className={view === 'leads' ? 'active' : ''} onClick={() => setView('leads')}><Store size={15} /> Restaurant leads</button><button type="button" className={view === 'comments' ? 'active' : ''} onClick={() => setView('comments')}><MessageSquare size={15} /> Comment moderation</button></div>
      {view === 'leads' ? <>
        <section className="gems-admin-toolbar"><div className="gems-admin-count"><Store size={18} /><strong>{items.length}</strong><span>suggestions shown (maximum 100)</span></div><label><Filter size={14} /><select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All statuses</option>{statuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select></label><button className="button button-outline button-small" onClick={() => void load()} type="button"><RefreshCw size={13} /> Refresh</button></section>
        {loading ? <div className="gems-empty-state">Loading restaurant leads…</div> : items.length ? <div className="gems-admin-list">{items.map((item) => {
          const draft = drafts[item.id] ?? { status: item.status, note: item.reviewNote || '' };
          return <article className="gems-admin-card" key={item.id}>
            <div className="gems-admin-card-main"><div><span className={`gem-status gem-status-${item.status}`}>{statuses.find((s) => s.value === item.status)?.label ?? item.status}</span><h2>{item.name}</h2><p>{item.description}</p><div className="gem-detail-meta"><span><MapPin size={13} /> {item.address}, {item.locality}</span><span>₹{item.priceMin}–₹{item.priceMax}</span></div><div className="gem-chip-row">{item.cuisines.map((cuisine) => <span key={cuisine}>{cuisine}</span>)}</div></div><div className="gems-private-contact"><small>PRIVATE CONTACT · ADMIN ONLY</small><strong>{item.contactPhone}</strong><span>{item.submittedBy?.fullName || 'Student'} · {item.submittedBy?.email || 'Account unavailable'}</span></div></div>
            <div className="gems-admin-signals"><span>{item.supportCount} community supports</span><span>{item.wouldOrderCount} would order</span><span>{item.commentCount} comments</span><span>{item.college} · {item.campusLocation}</span></div>
            <div className="gems-admin-controls"><label className="field-label">Review status<select value={draft.status} onChange={(e) => setDrafts((current) => ({ ...current, [item.id]: { ...draft, status: e.target.value as GemStatus } }))}>{statuses.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}</select></label><label className="field-label">Internal review note (not public)<input value={draft.note} maxLength={1000} onChange={(e) => setDrafts((current) => ({ ...current, [item.id]: { ...draft, note: e.target.value } }))} placeholder="Add a verification or follow-up note" /></label><button className="button button-primary button-small" type="button" disabled={busyId === item.id} onClick={() => void save(item)}>{busyId === item.id ? 'Saving…' : 'Save review'}</button></div>
          </article>;
        })}</div> : <div className="gems-empty-state"><div><Store size={26} /></div><h3>No restaurant leads in this view</h3><p>New student submissions will appear here for review.</p></div>}
      </> : <>
        <section className="gems-admin-toolbar"><div className="gems-admin-count"><MessageSquare size={18} /><strong>{comments.length}</strong><span>comments shown (maximum 100)</span></div><label className="gems-hidden-toggle"><input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} /> Show hidden comments</label><button className="button button-outline button-small" type="button" onClick={() => void loadComments()}><RefreshCw size={13} /> Refresh</button></section>
        {loading ? <div className="gems-empty-state">Loading community comments…</div> : comments.length ? <div className="gems-admin-comments">{comments.map((comment) => <article className="gems-admin-comment" key={comment.id}><div><strong>{comment.authorName}</strong><span>{comment.restaurantName} · {comment.locality}</span><p>{comment.text}</p><time>{new Date(comment.createdAt).toLocaleString('en-IN')}</time></div><button type="button" className="button button-outline button-small" disabled={busyId === comment.id} onClick={() => void moderate(comment)}>{busyId === comment.id ? 'Saving…' : comment.isHidden ? 'Restore comment' : 'Hide comment'}</button></article>)}</div> : <div className="gems-empty-state"><div><MessageSquare size={26} /></div><h3>No comments in this view</h3><p>Community comments will appear here for moderation.</p></div>}
      </>}
      <p className="gems-admin-privacy"><ShieldCheck size={14} /> This dashboard displays private restaurant contact information. Access should be restricted to authorised reviewers and used only for restaurant verification with consent.</p>
    </div>
  );
}

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, ExternalLink, MapPin, MessageCircle, Send, ThumbsUp, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { addGemComment, getGem, getGemComments, getMyGemVotes, voteForGem, type GemComment, type GemStatus, type GemSuggestion } from '../lib/gemsApi';

const statusLabels: Record<GemStatus, string> = {
  submitted: 'Submitted', under_review: 'Under review', community_verified: 'Community verified',
  contact_pending: 'Contact pending', partner_onboarding: 'Partner onboarding', listed_on_swiggy: 'Listed on Swiggy', not_proceeding: 'Not proceeding',
};

export function GemDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const [item, setItem] = useState<GemSuggestion | null>(null);
  const [comments, setComments] = useState<GemComment[]>([]);
  const [myVotes, setMyVotes] = useState<Array<'support' | 'would_order'>>([]);
  const [commentText, setCommentText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyVote, setBusyVote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [gemResult, commentResult] = await Promise.all([getGem(id), getGemComments(id)]);
      setItem(gemResult.suggestion);
      setComments(commentResult.comments);
      if (token && user?.role === 'student') {
        const voteResult = await getMyGemVotes(token, id);
        setMyVotes(voteResult.votes);
      } else setMyVotes([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this restaurant suggestion.');
    } finally {
      setLoading(false);
    }
  }, [id, token, user?.role]);

  useEffect(() => { void load(); }, [load]);

  async function handleVote(voteType: 'support' | 'would_order') {
    if (!token) { navigate('/login', { state: { from: `/gems/${id}` } }); return; }
    setBusyVote(voteType);
    setError('');
    try {
      const result = await voteForGem(token, id, voteType);
      setMyVotes((current) => result.active ? [...new Set([...current, voteType])] : current.filter((value) => value !== voteType));
      setItem((current) => current ? { ...current, supportCount: result.supportCount, wouldOrderCount: result.wouldOrderCount } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your response.');
    } finally {
      setBusyVote('');
    }
  }

  async function handleComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) { navigate('/login', { state: { from: `/gems/${id}` } }); return; }
    setSending(true);
    setError('');
    try {
      const result = await addGemComment(token, id, commentText);
      setComments((current) => [result.comment, ...current]);
      setCommentText('');
      setItem((current) => current ? { ...current, commentCount: current.commentCount + 1 } : current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post your comment.');
    } finally {
      setSending(false);
    }
  }

  if (loading) return <div className="page-container gems-detail-loading">Loading restaurant details…</div>;
  if (error && !item) return <div className="page-container gems-detail-loading"><div className="form-alert">{error}</div><Link className="button button-outline" to="/gems">Back to Local Gems</Link></div>;
  if (!item) return null;

  return (
    <div className="page-container gem-detail-page">
      <Link to="/gems" className="gems-back-link"><ArrowLeft size={15} /> Back to Local Gems</Link>
      {error && <div className="form-alert" role="alert">{error}</div>}
      <section className="gem-detail-hero">
        <div className="gem-detail-visual">
          {item.imageUrl ? <img src={item.imageUrl} alt={`${item.name} restaurant`} /> : <div className="gem-image-placeholder gem-image-placeholder-large"><StoreIcon /></div>}
        </div>
        <div className="gem-detail-copy">
          <span className={`gem-status gem-status-${item.status}`}>{statusLabels[item.status]}</span>
          <span className="eyebrow">STUDENT-SUBMITTED LOCAL GEM</span>
          <h1>{item.name}</h1>
          <p>{item.description}</p>
          <div className="gem-detail-meta"><span><MapPin size={15} /> {item.address}</span><span><Wallet size={15} /> Approx. ₹{item.priceMin}–₹{item.priceMax}</span></div>
          <div className="gem-chip-row">{item.cuisines.map((cuisine) => <span key={cuisine}>{cuisine}</span>)}</div>
          <div className="gem-detail-actions">
            <button type="button" className={`button ${myVotes.includes('support') ? 'button-primary' : 'button-outline'}`} disabled={busyVote !== ''} onClick={() => void handleVote('support')}><ThumbsUp size={15} /> {myVotes.includes('support') ? 'Supported' : 'I support this'} · {item.supportCount}</button>
            <button type="button" className={`button ${myVotes.includes('would_order') ? 'button-primary' : 'button-outline'}`} disabled={busyVote !== ''} onClick={() => void handleVote('would_order')}>{myVotes.includes('would_order') ? 'Would order ✓' : 'I would order'} · {item.wouldOrderCount}</button>
            {item.mapsUrl && <a className="button button-secondary" href={item.mapsUrl} target="_blank" rel="noreferrer">Map <ExternalLink size={14} /></a>}
          </div>
          <p className="gem-detail-disclaimer"><BadgeCheck size={14} /> Community support is not proof of sales, business verification or a Swiggy partnership.</p>
        </div>
      </section>
      <section className="gem-detail-lower">
        <div className="gem-detail-info-card"><span className="eyebrow">THE COMMUNITY SAYS</span><h2>Why students love it</h2><p>{item.whyStudentsLove}</p><h3>Popular dishes</h3><div className="gem-dish-list">{item.popularDishes.map((dish) => <span key={dish}>{dish}</span>)}</div><div className="gem-campus-label">Suggested for {item.college} · {item.campusLocation}</div></div>
        <div className="gem-comments-card">
          <div className="section-heading"><div><span className="eyebrow">CAMPUS CONVERSATION</span><h2>Community comments</h2></div><span className="gem-comment-count"><MessageCircle size={14} /> {comments.length}</span></div>
          <form className="gem-comment-form" onSubmit={handleComment}><textarea rows={2} maxLength={500} value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder={user ? 'Share a helpful note about this place…' : 'Sign in to join the conversation'} /><button className="button button-primary button-small" type="submit" disabled={sending || commentText.trim().length < 2}>{sending ? 'Posting…' : 'Post'} <Send size={13} /></button></form>
          <div className="gem-comments-list">{comments.length ? comments.map((comment) => <article className="gem-comment" key={comment.id}><div className="gem-comment-avatar">{comment.authorName.slice(0, 1).toUpperCase()}</div><div><strong>{comment.authorName}</strong><time>{new Date(comment.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</time><p>{comment.text}</p></div></article>) : <p className="gem-no-comments">No comments yet. Start a useful conversation.</p>}</div>
        </div>
      </section>
    </div>
  );
}

function StoreIcon() {
  return <div className="gem-store-illustration"><span>LOCAL FOOD GEM</span><strong>Good food.<br />Great stories.</strong></div>;
}

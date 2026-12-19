import { type FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bot, Check, CircleAlert, Clock3, Leaf, MapPin, MessageCircle, RotateCcw, Send, Sparkles, Utensils, Wallet, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getAiStatus, sendAiMessage, type AiChatMessage, type AiChatResponse, type AiStatus } from '../lib/aiApi';

const starterPrompts = [
  { icon: Wallet, label: 'Lunch under ₹120', prompt: 'Suggest a filling lunch under ₹120.' },
  { icon: Leaf, label: 'Vegetarian picks', prompt: 'Show me vegetarian food options around my campus.' },
  { icon: Clock3, label: 'Breakfast ideas', prompt: 'What are some good South Indian breakfast options?' },
  { icon: Zap, label: 'Live Swiggy options', prompt: 'Find restaurants currently open on Swiggy near my saved address.' },
];

type DisplayMessage = AiChatMessage & { recommendations?: AiChatResponse['recommendations']; aiMode?: AiChatResponse['aiMode'] };

function rupees(value: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
}

export function AiAssistantPage() {
  const { token, user } = useAuth();
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!token) return;
    getAiStatus(token).then(setStatus).catch((err) => setError(err instanceof Error ? err.message : 'Unable to check assistant status.'));
  }, [token]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, loading]);

  async function submitMessage(event?: FormEvent, text?: string) {
    event?.preventDefault();
    const content = (text ?? draft).trim();
    if (!content || loading || !token) return;
    const nextMessages: DisplayMessage[] = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setDraft('');
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const result = await sendAiMessage(token, nextMessages.slice(-12).map(({ role, content: message }) => ({ role, content: message })));
      setMessages((current) => [...current, {
        role: 'assistant',
        content: result.reply,
        recommendations: result.recommendations,
        aiMode: result.aiMode,
      }]);
      setStatus((current) => current ? { ...current, aiMode: result.aiMode, swiggySearchAvailable: result.swiggySearchAvailable } : current);
      if (result.aiMode === 'demo') setNotice('Demo assistant mode: recommendations come from the seeded CampusLoop catalog. Add an OpenAI API key to enable model-powered conversations.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The assistant could not reply. Please try again.');
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function clearConversation() {
    setMessages([]);
    setDraft('');
    setError('');
    setNotice('Conversation cleared. Your messages were held in this page session only.');
  }

  const hasMessages = messages.length > 0;

  return (
    <section className="ai-page page-container">
      <div className="ai-page-heading">
        <div>
          <span className="eyebrow">YOUR PERSONAL FOOD COMPANION</span>
          <h1>Meet <em>CampusLoop AI.</em></h1>
          <p>Tell us your cravings, budget and food preferences. We'll help you discover your next meal.</p>
        </div>
        <div className="ai-mode-badge"><span className={status?.aiMode === 'openai' ? 'ai-live-dot' : 'ai-demo-dot'} />{status?.aiMode === 'openai' ? 'AI POWERED' : 'DEMO MODE'}</div>
      </div>

      <div className="ai-workspace">
        <aside className="ai-sidebar">
          <div className="ai-profile-card">
            <div className="ai-avatar"><Sparkles size={21} /></div>
            <div><strong>CampusLoop AI</strong><span>Food discovery assistant</span></div>
            <span className="ai-online-dot" />
          </div>
          <div className="ai-profile-context">
            <span className="ai-side-label">YOUR FOOD PROFILE</span>
            <div><MapPin size={14} /><span>{user?.campusLocation || user?.college || 'Your campus'}</span></div>
            <div><Wallet size={14} /><span>Budget: {rupees(user?.preferences?.budgetPerMeal || 150)} / meal</span></div>
            <div><Leaf size={14} /><span>{user?.preferences?.foodType === 'vegetarian' ? 'Vegetarian' : user?.preferences?.foodType === 'non-vegetarian' ? 'Non-vegetarian' : 'All food types'}</span></div>
            {user?.preferences?.cuisines?.length ? <div><Utensils size={14} /><span>{user.preferences.cuisines.slice(0, 3).join(', ')}</span></div> : null}
            <Link to="/profile" className="ai-edit-profile">Edit food preferences <ArrowRight size={13} /></Link>
          </div>
          <div className="ai-quick-prompts">
            <span className="ai-side-label">TRY ASKING</span>
            {starterPrompts.map(({ icon: Icon, label, prompt }) => <button key={label} type="button" onClick={() => void submitMessage(undefined, prompt)} disabled={loading}><Icon size={15} />{label}<ArrowRight size={13} /></button>)}
          </div>
          <div className="ai-connect-note">
            <strong><Zap size={14} /> Live food discovery</strong>
            <p>{status?.swiggySearchAvailable ? 'Swiggy is connected with a saved address. Ask for live restaurant availability.' : 'Connect Swiggy and select a saved address to search live delivery options.'}</p>
            <Link to="/integrations/swiggy">Swiggy settings <ArrowRight size={12} /></Link>
          </div>
        </aside>

        <div className="ai-chat-panel">
          <div className="ai-chat-topbar">
            <div><span className="ai-chat-top-icon"><Bot size={17} /></span><div><strong>Your food chat</strong><small>{hasMessages ? `${messages.filter((item) => item.role === 'user').length} messages` : 'Start with a craving or a question'}</small></div></div>
            <button type="button" onClick={clearConversation} disabled={!hasMessages && !notice} aria-label="Clear conversation"><RotateCcw size={15} /> Clear</button>
          </div>

          <div className={`ai-chat-scroll${hasMessages ? ' has-messages' : ''}`}>
            {!hasMessages ? (
              <div className="ai-welcome-state">
                <div className="ai-welcome-orbit"><div><Sparkles size={28} /></div><i /><b /></div>
                <span className="eyebrow">HEY {user?.fullName?.split(' ')[0]?.toUpperCase() || 'THERE'} 👋</span>
                <h2>What are you <em>craving today?</em></h2>
                <p>Give me a budget, a cuisine or just describe what you're in the mood for.</p>
                <div className="ai-prompt-grid">{starterPrompts.slice(0, 3).map(({ icon: Icon, label, prompt }) => <button type="button" key={label} onClick={() => void submitMessage(undefined, prompt)} disabled={loading}><Icon size={16} /><span>{label}</span><ArrowRight size={14} /></button>)}</div>
              </div>
            ) : (
              <div className="ai-message-list">
                {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`ai-message-row ${message.role}`}>
                  {message.role === 'assistant' && <span className="ai-message-avatar"><Sparkles size={14} /></span>}
                  <div className="ai-message-content">
                    <div className={`ai-message-bubble ${message.role}`}>{message.content}</div>
                    {message.role === 'assistant' && message.recommendations && <div className="ai-recommendations">
                      {message.recommendations.swiggyRestaurants?.length > 0 && <div className="ai-recommendation-group"><div className="ai-result-heading"><strong>Live Swiggy restaurants</strong><span className="ai-source-live">LIVE</span></div><div className="ai-live-result-list">{message.recommendations.swiggyRestaurants.map((restaurant, i) => <div className="ai-live-result" key={`${restaurant.id || restaurant.name}-${i}`}>
                        {restaurant.imageUrl ? <img src={restaurant.imageUrl} alt="" /> : <span className="ai-live-result-placeholder"><Utensils size={18} /></span>}
                        <div><strong>{restaurant.name}</strong><small>{[restaurant.areaName, restaurant.cuisines?.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</small><small>{restaurant.distanceKm != null ? `${restaurant.distanceKm.toFixed(1)} km` : ''}{restaurant.deliveryTimeMinutes ? ` · ${restaurant.deliveryTimeMinutes} min` : ''}{restaurant.avgRating ? ` · ★ ${restaurant.avgRating}` : ''}</small></div>
                        <span className="ai-open-label"><Check size={11} /> OPEN</span>
                      </div>)}</div></div>}
                      {message.recommendations.swiggyDishes?.length > 0 && <div className="ai-recommendation-group"><div className="ai-result-heading"><strong>Live menu matches</strong><span className="ai-source-live">LIVE</span></div><div className="ai-live-dish-results">{message.recommendations.swiggyDishes.map((dish, i) => <div className="ai-live-dish-result" key={`${dish.id || dish.name}-${i}`}>
                        {dish.imageUrl ? <img src={dish.imageUrl} alt="" /> : <span className="ai-live-result-placeholder"><Utensils size={17} /></span>}
                        <div><strong>{dish.name}</strong><small>{dish.restaurantName || dish.restaurantAreaName || 'Open Swiggy restaurant'}</small></div>
                        {typeof dish.price === 'number' && <b>{rupees(dish.price)}</b>}
                      </div>)}</div></div>}
                      {message.recommendations.dishes?.length > 0 && <div className="ai-recommendation-group"><div className="ai-result-heading"><strong>Dish ideas from CampusLoop</strong><span className="ai-source-demo">DEMO CATALOG</span></div><div className="ai-dish-results">{message.recommendations.dishes.slice(0, 4).map((dish) => <div key={dish._id} className="ai-dish-result"><img src={dish.image} alt={dish.name} loading="lazy" /><div><strong>{dish.name}</strong><small>{dish.restaurant?.name || 'CampusLoop restaurant'}</small></div><span>{rupees(dish.price)}</span></div>)}</div></div>}
                      {message.recommendations.restaurants?.length > 0 && <div className="ai-recommendation-group"><div className="ai-result-heading"><strong>Places to explore</strong><span className="ai-source-demo">DEMO CATALOG</span></div><div className="ai-place-results">{message.recommendations.restaurants.slice(0, 3).map((restaurant) => <Link to={`/restaurants/${restaurant.slug}`} key={restaurant._id}><span><strong>{restaurant.name}</strong><small>{restaurant.locality} · {restaurant.cuisines.slice(0, 2).join(', ')}</small></span><ArrowRight size={14} /></Link>)}</div></div>}
                    </div>}
                  </div>
                </div>)}
                {loading && <div className="ai-message-row assistant"><span className="ai-message-avatar"><Sparkles size={14} /></span><div className="ai-typing"><i /><i /><i /><span>Finding your food match...</span></div></div>}
                <div ref={endRef} />
              </div>
            )}
          </div>

          {notice && <div className="ai-inline-notice"><CircleAlert size={14} />{notice}</div>}
          {error && <div className="ai-inline-error"><CircleAlert size={14} />{error}</div>}
          <form className="ai-compose" onSubmit={(event) => void submitMessage(event)}>
            <textarea ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void submitMessage(); } }} placeholder="Ask about food, budget, cuisines or live Swiggy options..." rows={1} maxLength={1200} aria-label="Message CampusLoop AI" disabled={loading} />
            <div className="ai-compose-bottom"><span>AI can make mistakes. Verify live prices and availability before ordering.</span><button type="submit" disabled={!draft.trim() || loading}><Send size={16} /> Send</button></div>
          </form>
        </div>
      </div>
      <div className="ai-page-footnote"><MessageCircle size={14} /> Your chat is session-only. CampusLoop does not save AI conversations in the database.</div>
    </section>
  );
}

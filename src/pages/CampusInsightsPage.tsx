import { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowRight, BarChart3, CalendarDays, CheckCircle2, Clock3, LockKeyhole, RefreshCw, TrendingDown, TrendingUp, Utensils, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { fetchInsightConsent, fetchInsightOverview, updateInsightConsent, type InsightOverview } from '../lib/insightsApi';

const ORANGE = '#FF5200';
const PALETTE = ['#FF5200', '#F59E0B', '#16A36A', '#64748B'];
const mealLabels: Record<string, string> = { breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Evening snacks', dinner: 'Dinner' };
const budgetLabels: Record<string, string> = { under_100: 'Under ₹100', '100_150': '₹100–150', '150_200': '₹150–200', over_200: 'Over ₹200' };

function MetricCard({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: LucideIcon }) {
  return <article className="insight-metric-card"><span className="insight-metric-icon"><Icon size={18} /></span><span className="insight-metric-label">{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}


export function CampusInsightsPage() {
  const { user, token } = useAuth();
  const [days, setDays] = useState<7 | 30>(30);
  const [overview, setOverview] = useState<InsightOverview | null>(null);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingConsent, setSavingConsent] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true); setError('');
    try {
      const [consentResult, data] = await Promise.all([fetchInsightConsent(token), fetchInsightOverview(token, days)]);
      setConsent(consentResult.enabled);
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campus insights.');
    } finally { setLoading(false); }
  }, [token, days]);

  useEffect(() => { void load(); }, [load]);

  async function changeConsent(enabled: boolean) {
    if (!token) return;
    setSavingConsent(true); setNotice(''); setError('');
    try {
      const result = await updateInsightConsent(token, enabled);
      setConsent(result.enabled);
      setNotice(result.message);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update your analytics preference.');
    } finally { setSavingConsent(false); }
  }

  const roleHeading = user?.role === 'admin' ? 'Campus administrator insights' : user?.role === 'partner' ? 'Restaurant partner insights' : 'Your campus food pulse';
  const forecast = overview?.directionalForecast;
  const title = roleHeading;

  return (
    <section className="insights-page page-container">
      <header className="insights-hero">
        <div><span className="eyebrow">CAMPUSLOOP INTELLIGENCE</span><h1>{title}</h1><p>Privacy-preserving food signals for {user?.college} · {user?.campusLocation}.</p><div className="insights-source-pill"><span /> CONSENTED CAMPUS SIGNALS · INDIA TIME</div></div>
        <div className="insights-hero-icon"><BarChart3 size={48} /><span>Food pulse</span></div>
      </header>

      <div className="insights-toolbar">
        <div className="insights-range-switch"><button type="button" className={days === 7 ? 'active' : ''} onClick={() => setDays(7)}>Last 7 days</button><button type="button" className={days === 30 ? 'active' : ''} onClick={() => setDays(30)}>Last 30 days</button></div>
        <button className="button button-outline insights-refresh" type="button" onClick={() => void load()} disabled={loading}><RefreshCw size={14} /> Refresh</button>
      </div>

      {error && <div className="insights-alert insights-alert-error">{error}</div>}
      {notice && <div className="insights-alert insights-alert-success"><CheckCircle2 size={16} />{notice}</div>}

      <section className="insights-consent-card">
        <div className="insights-consent-icon"><LockKeyhole size={20} /></div>
        <div className="insights-consent-copy"><strong>Contribute CampusLoop discovery activity</strong><p>Optional. When enabled, CampusLoop records selected cuisine, meal-period and budget filters using pseudonymous identifiers. Raw search text and personal profile details are not collected for this dashboard. You can switch it off and delete your contributed discovery events at any time.</p></div>
        <button type="button" className={`insights-consent-toggle${consent ? ' enabled' : ''}`} onClick={() => void changeConsent(!consent)} disabled={savingConsent}>{savingConsent ? 'Saving…' : consent ? 'Enabled · Turn off' : 'Off · Opt in'}</button>
      </section>

      {loading ? <div className="insights-loading"><span /><span /><span /><span /></div> : overview ? <>
        <div className="insights-metric-grid">
          <MetricCard label="Registered students" value={overview.metrics.registeredStudents === null ? '—' : overview.metrics.registeredStudents.toLocaleString('en-IN')} detail={overview.metrics.registeredStudentsSuppressed ? 'Suppressed for privacy' : 'Accounts in this campus'} icon={Users} />
          <MetricCard label="Discovery contributors" value={overview.metrics.discoveryContributors === null ? '—' : overview.metrics.discoveryContributors.toLocaleString('en-IN')} detail={overview.metrics.discoveryContributorsSuppressed ? 'Need 5+ contributors' : 'Opted-in discovery users'} icon={Activity} />
          <MetricCard label="Swiggy contributors" value={overview.metrics.swiggyContributors === null ? '—' : overview.metrics.swiggyContributors.toLocaleString('en-IN')} detail={overview.metrics.swiggyContributorsSuppressed ? 'Need 5+ contributors' : 'Opted-in order-signal users'} icon={Utensils} />
          <MetricCard label="Dish-line signals" value={overview.metrics.contributedDishLines === null ? '—' : overview.metrics.contributedDishLines.toLocaleString('en-IN')} detail="Not an order or sales count" icon={CalendarDays} />
        </div>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">REAL CONSENTED ORDER SIGNALS</span><h2>What students have ordered</h2><p>Aggregated dish-line signals from students who opted into Swiggy contribution.</p></div><span className="insight-source-tag">Swiggy contribution</span></div>
          {overview.topDishes.length ? <div className="insights-two-column">
            <article className="insight-panel"><h3>Top dishes</h3><div className="insight-ranking-list">{overview.topDishes.map((item, index) => <div className="insight-ranking-row" key={`${item.dishName}-${item.restaurantName}`}><span className="insight-rank">{index + 1}</span><span className="insight-rank-copy"><strong>{item.dishName}</strong><small>{item.restaurantName}</small></span><span className="insight-rank-value">{item.units} units</span></div>)}</div></article>
            <article className="insight-panel"><h3>Meal-period activity</h3><div className="insight-chart-wrap"><ResponsiveContainer width="100%" height={260}><BarChart data={overview.mealPeriods.map((item) => ({ ...item, label: mealLabels[item.mealPeriod] || item.mealPeriod }))} margin={{ top: 10, right: 8, left: -18, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee8e3"/><XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false}/><YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="units" name="Contributed item units" fill={ORANGE} radius={[7, 7, 0, 0]}/></BarChart></ResponsiveContainer></div></article>
          </div> : <div className="insight-empty"><Utensils size={24}/><strong>Not enough campus activity yet</strong><p>Dish and meal-period rankings appear after at least five distinct students contribute Swiggy food signals for a group. Students can opt in from Integrations → Swiggy.</p><Link to="/integrations/swiggy" className="button button-outline">Open Swiggy integration <ArrowRight size={14}/></Link></div>}
          {overview.topRestaurants.length > 0 && <article className="insight-panel insight-restaurant-panel"><h3>Restaurants represented in contributed food signals</h3><div className="insight-ranking-list">{overview.topRestaurants.map((item, index) => <div className="insight-ranking-row" key={item.restaurantName}><span className="insight-rank">{index + 1}</span><span className="insight-rank-copy"><strong>{item.restaurantName}</strong><small>{item.contributorCount} distinct contributors</small></span><span className="insight-rank-value">{item.units} units</span></div>)}</div></article>}
          {overview.dailyTrend.length > 0 && <article className="insight-panel insight-daily-panel"><h3>Daily contributed item units · last 14 days</h3><div className="insight-chart-wrap"><ResponsiveContainer width="100%" height={230}><LineChart data={overview.dailyTrend} margin={{ top: 8, right: 10, left: -18, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee8e3"/><XAxis dataKey="date" tick={{ fontSize: 9 }} axisLine={false} tickLine={false}/><YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false}/><Tooltip/><Line type="monotone" dataKey="units" name="Contributed item units" stroke={ORANGE} strokeWidth={2.5} dot={{ r: 3, fill: ORANGE }}/></LineChart></ResponsiveContainer></div></article>}
        </section>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">DISCOVERY INTEREST</span><h2>What students explore</h2><p>Filter selections, not purchases. Available only from students who opted into CampusLoop activity sharing.</p></div><span className="insight-source-tag">CampusLoop activity</span></div>
          <div className="insights-two-column">
            <article className="insight-panel"><h3>Cuisine interest</h3>{overview.cuisineInterest.length ? <div className="insight-ranking-list">{overview.cuisineInterest.map((item) => <div className="insight-ranking-row" key={item.cuisine}><span className="insight-rank-dot"/><span className="insight-rank-copy"><strong>{item.cuisine.replaceAll('-', ' ')}</strong><small>{item.contributorCount} distinct contributors</small></span><span className="insight-rank-value">{item.events} selections</span></div>)}</div> : <p className="insight-chart-empty">Not enough contributors for a cuisine group yet.</p>}</article>
            <article className="insight-panel"><h3>Budget selections</h3>{overview.budgetDistribution.length ? <div className="insight-chart-wrap"><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={overview.budgetDistribution.map((item) => ({ name: budgetLabels[item.budgetBucket] || item.budgetBucket, value: item.events }))} dataKey="value" nameKey="name" outerRadius={88} innerRadius={48} paddingAngle={3}>{overview.budgetDistribution.map((item, index) => <Cell key={item.budgetBucket} fill={PALETTE[index % PALETTE.length]}/>)}</Pie><Tooltip/><Legend verticalAlign="bottom" height={36}/></PieChart></ResponsiveContainer></div> : <p className="insight-chart-empty">Budget distribution appears after enough students opt in and select budget filters.</p>}</article>
          </div>
        </section>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">COMMUNITY DEMAND</span><h2>Local Gems worth reviewing</h2><p>Community votes are interest signals, not confirmed purchases or partnerships.</p></div><Link to="/gems" className="text-link">Explore Local Gems <ArrowRight size={14}/></Link></div>
          {overview.localGemDemand.length ? <div className="insight-gem-grid">{overview.localGemDemand.map((gem) => <article className="insight-gem-card" key={gem.id}><div><strong>{gem.name}</strong><small>{gem.locality} · ₹{gem.priceMin}–₹{gem.priceMax}</small></div><div className="insight-gem-votes"><span>{gem.supportCount} supports</span><span>{gem.wouldOrderCount} would order</span></div><small>{gem.contributorCount} distinct contributors · {gem.status.replaceAll('_', ' ')}</small></article>)}</div> : <div className="insight-chart-empty">Local Gem demand groups appear here once at least five distinct students have voted for a suggestion.</div>}
        </section>

        <section className="insights-section-block">
          <div className="insights-section-heading"><div><span className="eyebrow">DIRECTIONAL SIGNAL, NOT A PROMISE</span><h2>Demand outlook</h2><p>Simple comparison of recent and previous contributed item units. This is not a trained forecasting model.</p></div><span className="insight-source-tag">Heuristic</span></div>
          <article className="insight-forecast-card">{forecast ? <><span className={`insight-forecast-icon ${forecast.direction}`}>{forecast.direction === 'increasing' ? <TrendingUp size={22}/> : forecast.direction === 'decreasing' ? <TrendingDown size={22}/> : <Activity size={22}/>}</span><div><span className="insight-forecast-label">Directional demand signal</span><strong>{forecast.direction.charAt(0).toUpperCase() + forecast.direction.slice(1)} · {forecast.changePct > 0 ? '+' : ''}{forecast.changePct}%</strong><p>{forecast.disclaimer}</p><small>Confidence: {forecast.confidence} · {forecast.contributorCount} distinct contributors</small></div></> : <><span className="insight-forecast-icon"><Clock3 size={22}/></span><div><span className="insight-forecast-label">Not enough data for a directional estimate</span><strong>Waiting for 5+ contributors</strong><p>CampusLoop will show a directional signal after enough students contribute order data.</p></div></>}</article>
        </section>

        <section className="insights-section-block"><div className="insights-section-heading"><div><span className="eyebrow">SOURCE TRANSPARENCY</span><h2>Where these insights come from</h2></div></div><div className="insight-source-grid">{overview.dataSources.map((source) => <article className="insight-source-card" key={source.key}><strong>{source.label}</strong><p>{source.description}</p></article>)}</div><p className="insight-updated-note"><Clock3 size={13}/> Updated {new Date(overview.generatedAt).toLocaleString('en-IN')} · Minimum group size: {overview.privacy.minimumDistinctContributors} distinct contributors.</p></section>
      </> : null}
    </section>
  );
}

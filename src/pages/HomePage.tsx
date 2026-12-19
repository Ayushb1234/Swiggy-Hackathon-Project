import { FormEvent, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, Clock3, Search, Sparkles, Wallet, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { DishCard } from '../components/DishCard';
import { FoodPreviewRail } from '../components/FoodPreviewRail';
import { MealPeriodCard } from '../components/MealPeriodCard';
import { SectionHeading } from '../components/SectionHeading';
import { dishes, mealPeriods } from '../data/food';
import { filterDishes, type DiscoveryFilter } from '../lib/discovery';

const quickFilters: Array<{ label: string; value: DiscoveryFilter }> = [
  { label: 'Everything', value: 'all' },
  { label: 'Vegetarian', value: 'veg' },
  { label: 'Under ₹100', value: 'under-100' },
  { label: 'South Indian', value: 'south-indian' },
  { label: 'Snacks', value: 'snacks' },
];

export function HomePage() {
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<DiscoveryFilter>('all');
  const reduceMotion = useReducedMotion();

  const visibleDishes = useMemo(
    () => filterDishes(dishes, { query: submittedQuery, filter: activeFilter }),
    [submittedQuery, activeFilter],
  );

  function runSearch(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setSubmittedQuery(query.trim());
    setActiveFilter('all');
    window.setTimeout(() => document.getElementById('discover-dishes')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 30);
  }

  function exploreDish(name: string) {
    setQuery(name);
    setSubmittedQuery(name);
    setActiveFilter('all');
    window.setTimeout(() => document.getElementById('discover-dishes')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 30);
  }

  function selectMeal(queryText: string) {
    setQuery(queryText);
    setSubmittedQuery(queryText);
    setActiveFilter('all');
    window.setTimeout(() => document.getElementById('discover-dishes')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }), 30);
  }

  return (
    <>
      <section className="hero-section page-container">
        <div className="hero-copy">
          <Badge tone="orange"><Sparkles size={13} /> THE FOOD PULSE OF YOUR CAMPUS</Badge>
          <h1>Your campus has cravings.<em> We have the insights.</em></h1>
          <p className="hero-description">Discover trending dishes, find hidden food gems and see what students around you are hungry for.</p>

          <form className="hero-search" onSubmit={runSearch} role="search">
            <Search size={20} aria-hidden="true" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dishes, restaurants or cravings..." aria-label="Search dishes and food ideas" />
            {query && <button type="button" className="search-clear" onClick={() => { setQuery(''); setSubmittedQuery(''); }} aria-label="Clear search">×</button>}
            <button className="button button-primary search-submit" type="submit">Explore <ArrowRight size={16} /></button>
          </form>

          <div className="hero-suggestions">
            <span>Try</span>
            {['Dosa under ₹100', 'Veg lunch', 'Late-night bites'].map((item) => (
              <button key={item} type="button" onClick={() => { setQuery(item); setSubmittedQuery(item); setActiveFilter('all'); }} className="suggestion-chip">{item}</button>
            ))}
          </div>

          <div className="hero-proof-row">
            <div className="proof-icon-stack"><span>🍜</span><span>🥗</span><span>🍕</span></div>
            <div><strong>Made for campus life</strong><span>Food discovery, powered by community</span></div>
            <span className="proof-divider" />
            <div className="proof-mini"><Zap size={15} /><span>Discover local favourites</span></div>
          </div>
        </div>

        <motion.div className="hero-visual" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
          <div className="hero-photo-main">
            <img src="https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1100&q=85" alt="Freshly prepared pizza topped with vegetables" {...{ fetchpriority: 'high' }} />
            <div className="hero-photo-shade" />
            <div className="hero-photo-caption"><span>YOUR NEXT CRAVING</span><strong>Good food. Great campus stories.</strong></div>
          </div>
          <div className="floating-note floating-note-top"><span className="floating-note-icon orange-icon"><Sparkles size={16} /></span><span><strong>Find your food mood</strong><small>Ideas that fit your day</small></span></div>
          <div className="floating-note floating-note-bottom"><span className="floating-note-icon green-icon"><Check size={16} /></span><span><strong>Local favourites</strong><small>Discover beyond the usual</small></span></div>
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
        </motion.div>
      </section>

      <div className="page-container hero-meta-strip">
        <div><span className="meta-icon"><Search size={17} /></span><span><strong>Discover food</strong><small>Search dishes and places</small></span></div>
        <div><span className="meta-icon"><Wallet size={17} /></span><span><strong>Find your budget</strong><small>Ideas for every pocket</small></span></div>
        <div><span className="meta-icon"><Clock3 size={17} /></span><span><strong>Follow your cravings</strong><small>Breakfast to late night</small></span></div>
      </div>

      <div className="page-container"><FoodPreviewRail onExplore={exploreDish} /></div>

      <section className="content-section page-container" id="discover-dishes">
        <SectionHeading
          eyebrow="A TASTE OF CAMPUSLOOP"
          title="A few cravings to get you started"
          description="Explore sample food picks. Real campus rankings will appear only when verified activity is available."
          action={<Link to="/trending" className="text-link">Explore discovery <ArrowUpRight size={16} /></Link>}
        />
        <div className="discovery-toolbar">
          <div className="filter-chips" role="group" aria-label="Filter food ideas">
            {quickFilters.map((filter) => <button key={filter.value} type="button" className={`filter-chip${activeFilter === filter.value ? ' active' : ''}`} onClick={() => setActiveFilter(filter.value)}>{filter.label}</button>)}
          </div>
          <span className="demo-label"><span /> SAMPLE FOOD PICKS</span>
        </div>
        {submittedQuery && <div className="search-result-note">Showing ideas for <strong>“{submittedQuery}”</strong><button onClick={() => { setSubmittedQuery(''); setQuery(''); }} type="button">Clear search</button></div>}
        {visibleDishes.length > 0 ? (
          <div className="dish-grid">{visibleDishes.map((dish, index) => <DishCard key={dish.id} dish={dish} index={index} />)}</div>
        ) : (
          <div className="empty-state"><span className="empty-state-icon"><Search size={22} /></span><strong>No exact match yet</strong><p>Try another dish or reset the filters to explore the sample menu.</p><button className="button button-outline" type="button" onClick={() => { setSubmittedQuery(''); setQuery(''); setActiveFilter('all'); }}>Show all food picks</button></div>
        )}
      </section>

      <section className="feature-section">
        <div className="page-container feature-inner">
          <div className="feature-copy">
            <Badge tone="light"><Sparkles size={13} /> MEET CAMPUSLOOP AI</Badge>
            <span className="eyebrow eyebrow-light">A LITTLE HELP WITH THE BIG QUESTION</span>
            <h2>“What should I eat today?”<em> We've all been there.</em></h2>
            <p>Tell CampusLoop what you're craving, how much you want to spend and what you love. Your food shortlist starts with a conversation.</p>
            <Link to="/ai" className="button button-white">Meet your food assistant <ArrowRight size={16} /></Link>
            <span className="feature-caption">Sign in to start a chat. Works in demo mode without an AI key.</span>
          </div>
          <div className="chat-mockup" aria-label="Preview of the CampusLoop AI assistant interface">
            <div className="chat-window-top"><div className="chat-avatar"><Sparkles size={18} /></div><div><strong>CampusLoop AI</strong><span>Food discovery companion</span></div><span className="chat-status"><i /> DEMO PREVIEW</span></div>
            <div className="chat-window-body">
              <div className="chat-date-label">A FOOD CHAT, JUST FOR YOU</div>
              <div className="chat-bubble chat-user">I have ₹120. Need a filling vegetarian lunch.</div>
              <div className="chat-bubble chat-assistant"><span className="assistant-mini-icon"><Sparkles size={13} /></span><span>Got it! We can look for something filling and vegetarian around your budget. Are you in the mood for South Indian or something spicy?</span></div>
              <div className="chat-quick-replies"><span>South Indian</span><span>Something spicy</span><span>Surprise me</span></div>
              <div className="chat-input-mock"><span>Tell me what you're craving...</span><span className="chat-send"><ArrowRight size={15} /></span></div>
            </div>
          </div>
        </div>
      </section>

      <section className="content-section page-container meal-section">
        <SectionHeading eyebrow="CRAVINGS HAVE A CLOCK" title="Your day, your kind of food" description="From the first chai to the late-night snack run, find an idea for every meal mood." />
        <div className="meal-grid">{mealPeriods.map((meal) => <MealPeriodCard key={meal.id} meal={meal} onSelect={selectMeal} />)}</div>
      </section>

      <section className="local-gem-banner page-container">
        <div className="gem-spark">✳</div>
        <div className="gem-banner-copy"><span className="eyebrow">GOOD FOOD DESERVES A SPOTLIGHT</span><h2>Know a hidden food gem?</h2><p>Tell your campus about that little place everyone should know.</p></div>
        <Link to="/gems" className="button button-dark">Put it on the map <ArrowUpRight size={16} /></Link>
        <div className="gem-decoration" aria-hidden="true">✳</div>
      </section>
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Filter, Leaf, Search, TrendingUp, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '../components/SectionHeading';
import { DiscoveryDishCard } from '../components/discovery/DiscoveryDishCard';
import { fetchDishes, type DiscoveryDish } from '../lib/discoveryApi';
import { useInsightsTracker } from '../hooks/useInsightsTracker';
import { budgetBucketForPrice } from '../lib/insightsMath';

const mealTabs = [
  { id: '', label: 'All day', emoji: '🍽️' },
  { id: 'breakfast', label: 'Breakfast', emoji: '☀️' },
  { id: 'lunch', label: 'Lunch', emoji: '🍱' },
  { id: 'snacks', label: 'Evening snacks', emoji: '🌤️' },
  { id: 'dinner', label: 'Dinner', emoji: '🌙' },
];

export function TrendingPage() {
  const [dishes, setDishes] = useState<DiscoveryDish[]>([]);
  const track = useInsightsTracker();
  const [query, setQuery] = useState('');
  const [mealPeriod, setMealPeriod] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [vegetarian, setVegetarian] = useState(false);
  const [sort, setSort] = useState('popular');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestKey = useMemo(() => JSON.stringify({ q: query.trim(), mealPeriod, cuisine, maxPrice, vegetarian, sort }), [query, mealPeriod, cuisine, maxPrice, vegetarian, sort]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const result = await fetchDishes({ q: query.trim(), mealPeriod, cuisine, maxPrice, vegetarian, sort });
        if (active) setDishes(result.dishes);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load food discovery right now.');
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [requestKey]);

  function resetFilters() {
    setQuery(''); setMealPeriod(''); setCuisine(''); setMaxPrice(''); setVegetarian(false); setSort('popular');
  }

  return (
    <section className="discovery-page page-container">
      <div className="discovery-page-hero">
        <div>
          <span className="eyebrow">CAMPUS FOOD DISCOVERY</span>
          <h1>What your campus <em>could be craving.</em></h1>
          <p>Explore dishes by meal time, cuisine and budget. These are seeded demo rankings until verified CampusLoop activity is available.</p>
          <div className="discovery-page-links"><Link to="/restaurants" className="button button-primary">Explore restaurants <ArrowRight size={16} /></Link><span><span className="demo-dot" /> DEMO CATALOG</span></div>
        </div>
        <div className="discovery-hero-art"><img src="https://images.unsplash.com/photo-1563379091339-03246963d96c?auto=format&fit=crop&w=1000&q=85" alt="A bowl of fragrant biryani" /><div><TrendingUp size={17} /><span><strong>Food pulse</strong><small>Illustrative demo signals</small></span></div></div>
      </div>

      <div className="discovery-notice"><span><UtensilsCrossed size={16} /></span><p><strong>Demo data, not live orders.</strong> Popularity scores and trend percentages are seeded examples. CampusLoop will show verified campus activity only after real data is collected.</p></div>

      <section className="discovery-section">
        <SectionHeading eyebrow="THE CAMPUS MENU" title="Explore trending dishes" description="Find something that fits the moment, your taste and your budget." action={<Link to="/restaurants" className="text-link">Browse restaurants <ArrowRight size={15} /></Link>} />
        <div className="meal-tabs" role="group" aria-label="Filter by meal period">
          {mealTabs.map((tab) => <button key={tab.id || 'all'} type="button" className={mealPeriod === tab.id ? 'active' : ''} onClick={() => { setMealPeriod(tab.id); if (tab.id) track({ eventType: 'meal_period_view', dimensionType: 'meal_period', dimensionValue: tab.id }); }}><span>{tab.emoji}</span>{tab.label}</button>)}
        </div>
        <div className="discovery-filter-panel">
          <label className="discovery-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dosa, momos, biryani..." aria-label="Search dishes" /></label>
          <label className="filter-select"><span>Cuisine</span><select value={cuisine} onChange={(event) => { const value = event.target.value; setCuisine(value); if (value) track({ eventType: 'filter_selection', dimensionType: 'cuisine', dimensionValue: value }); }}><option value="">All cuisines</option><option value="south-indian">South Indian</option><option value="north-indian">North Indian</option><option value="street-food">Street food</option><option value="indo-chinese">Indo-Chinese</option><option value="biryani">Biryani</option></select></label>
          <label className="filter-select"><span>Budget</span><select value={maxPrice} onChange={(event) => { const value = event.target.value ? Number(event.target.value) : ''; setMaxPrice(value); const bucket = budgetBucketForPrice(value); if (bucket) track({ eventType: 'filter_selection', dimensionType: 'budget_bucket', dimensionValue: bucket }); }}><option value="">Any price</option><option value="100">Under ₹100</option><option value="150">Under ₹150</option><option value="200">Under ₹200</option></select></label>
          <label className="filter-select"><span>Sort by</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="popular">Popularity</option><option value="trending">Trending up</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
          <button type="button" className={`veg-filter${vegetarian ? ' active' : ''}`} onClick={() => setVegetarian((value) => !value)} aria-pressed={vegetarian}><Leaf size={15} /> Veg only</button>
          <button type="button" className="reset-filter" onClick={resetFilters}><Filter size={14} /> Reset</button>
        </div>

        {loading ? <div className="discovery-loading"><span /><span /><span /><span /></div> : error ? <div className="discovery-empty"><strong>We couldn't load the catalog.</strong><p>{error}</p><button className="button button-outline" onClick={resetFilters}>Reset filters</button></div> : dishes.length ? <><div className="discovery-results-line"><span>{dishes.length} dishes found</span><span>Demo popularity ranking</span></div><div className="discovery-dish-grid">{dishes.map((dish, index) => <DiscoveryDishCard key={dish._id} dish={dish} rank={index + 1} />)}</div></> : <div className="discovery-empty"><strong>No dishes match these filters.</strong><p>Try a different cuisine, budget or meal period.</p><button className="button button-outline" onClick={resetFilters}>Clear all filters</button></div>}
      </section>
    </section>
  );
}

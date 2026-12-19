import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SectionHeading } from '../components/SectionHeading';
import { RestaurantCard } from '../components/discovery/RestaurantCard';
import { fetchRestaurants, type DiscoveryRestaurant } from '../lib/discoveryApi';
import { useInsightsTracker } from '../hooks/useInsightsTracker';

export function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState<DiscoveryRestaurant[]>([]);
  const track = useInsightsTracker();
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [sort, setSort] = useState('popular');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestKey = useMemo(() => JSON.stringify({ q: query.trim(), cuisine, maxPrice, sort }), [query, cuisine, maxPrice, sort]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const result = await fetchRestaurants({ q: query.trim(), cuisine, maxPrice, sort });
        if (active) setRestaurants(result.restaurants);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load restaurants.');
      } finally {
        if (active) setLoading(false);
      }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [requestKey]);

  return (
    <section className="discovery-page page-container">
      <div className="restaurants-page-heading"><span className="eyebrow">LOCAL FOOD DIRECTORY</span><h1>Find your next <em>favourite place.</em></h1><p>Browse restaurants around the sample campus, compare cuisines and explore their menu ideas.</p><div className="discovery-page-links"><Link to="/trending" className="button button-outline">Explore dishes <ArrowRight size={15} /></Link><span><span className="demo-dot" /> DEMO CATALOG</span></div></div>
      <div className="discovery-notice"><span><Store size={16} /></span><p><strong>Restaurant directory preview.</strong> Listings, sample popularity scores and Swiggy indicators are seeded demo data, not verified live business information.</p></div>
      <section className="discovery-section">
        <SectionHeading eyebrow="PLACES TO EXPLORE" title="Popular around campus" description="Find quick bites, comfort food and neighbourhood favourites." />
        <div className="restaurant-filter-row">
          <label className="discovery-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search restaurant or locality..." /></label>
          <label className="filter-select"><span>Cuisine</span><select value={cuisine} onChange={(event) => { const value = event.target.value; setCuisine(value); if (value) track({ eventType: 'filter_selection', dimensionType: 'cuisine', dimensionValue: value }); }}><option value="">All cuisines</option><option value="south-indian">South Indian</option><option value="north-indian">North Indian</option><option value="street-food">Street food</option><option value="indo-chinese">Indo-Chinese</option><option value="biryani">Biryani</option></select></label>
          <label className="filter-select"><span>Budget for two</span><select value={maxPrice} onChange={(event) => setMaxPrice(event.target.value ? Number(event.target.value) : '')}><option value="">Any budget</option><option value="200">Up to ₹200</option><option value="250">Up to ₹250</option><option value="300">Up to ₹300</option></select></label>
          <label className="filter-select"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="popular">Popularity</option><option value="budget">Budget first</option><option value="new">Recently added</option></select></label>
        </div>
        {loading ? <div className="discovery-loading"><span /><span /><span /></div> : error ? <div className="discovery-empty"><strong>Unable to load restaurants.</strong><p>{error}</p></div> : restaurants.length ? <><div className="discovery-results-line"><span>{restaurants.length} places found</span><span>Sample campus directory</span></div><div className="restaurant-grid">{restaurants.map((restaurant, index) => <RestaurantCard key={restaurant._id} restaurant={restaurant} rank={index + 1} />)}</div></> : <div className="discovery-empty"><strong>No restaurants match these filters.</strong><p>Try a wider budget or another cuisine.</p><button className="button button-outline" onClick={() => { setQuery(''); setCuisine(''); setMaxPrice(''); setSort('popular'); }}>Clear filters</button></div>}
      </section>
    </section>
  );
}

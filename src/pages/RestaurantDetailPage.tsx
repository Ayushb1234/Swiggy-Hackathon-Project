import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Clock3, MapPin, Store } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { DiscoveryDishCard } from '../components/discovery/DiscoveryDishCard';
import { fetchRestaurant, type DiscoveryDish, type DiscoveryRestaurant } from '../lib/discoveryApi';
import { useInsightsTracker } from '../hooks/useInsightsTracker';

export function RestaurantDetailPage() {
  const { slug = '' } = useParams();
  const track = useInsightsTracker();
  const [restaurant, setRestaurant] = useState<DiscoveryRestaurant | null>(null);
  const [dishes, setDishes] = useState<Array<DiscoveryDish & { restaurant: DiscoveryDish['restaurant'] }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    fetchRestaurant(slug).then((result) => {
      if (!active) return;
      setRestaurant(result.restaurant);
      track({ eventType: 'restaurant_view', dimensionType: 'restaurant', dimensionValue: result.restaurant.slug });
      const restaurantSummary = { name: result.restaurant.name, slug: result.restaurant.slug, locality: result.restaurant.locality, isSwiggyListed: result.restaurant.isSwiggyListed };
      setDishes(result.dishes.map((dish) => ({ ...dish, restaurant: dish.restaurant ?? restaurantSummary })) as Array<DiscoveryDish & { restaurant: DiscoveryDish['restaurant'] }>);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'Unable to load this restaurant.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug, track]);

  if (loading) return <div className="page-container discovery-empty detail-state">Loading restaurant details…</div>;
  if (error || !restaurant) return <div className="page-container discovery-empty detail-state"><strong>Restaurant not found</strong><p>{error || 'This restaurant is not in the current demo catalog.'}</p><Link to="/restaurants" className="button button-outline">Back to restaurants</Link></div>;

  return (
    <section className="restaurant-detail-page page-container">
      <Link to="/restaurants" className="back-link"><ArrowLeft size={15} /> All restaurants</Link>
      <div className="restaurant-detail-hero">
        <img src={restaurant.coverImage} alt={`${restaurant.name} cover`} />
        <div className="restaurant-detail-shade" />
        <div className="restaurant-detail-copy"><span className="badge badge-light">DEMO LISTING</span><h1>{restaurant.name}</h1><p>{restaurant.description}</p><div><span><MapPin size={14} /> {restaurant.locality}</span><span><Store size={14} /> {restaurant.priceBand}</span></div></div>
      </div>
      <div className="restaurant-detail-meta-grid">
        <div><span>CUISINE</span><strong>{restaurant.cuisines.map((item) => item.replaceAll('-', ' ')).join(' · ')}</strong></div>
        <div><span>ADDRESS</span><strong>{restaurant.address}</strong></div>
        <div><span>OPENING INFO</span><strong><Clock3 size={14} /> {restaurant.openingNote}</strong></div>
        <div><span>SWIGGY STATUS</span><strong>{restaurant.isSwiggyListed ? 'Demo indicator: listed' : 'Not confirmed in demo catalog'}</strong></div>
      </div>
      <div className="discovery-notice"><span><Store size={16} /></span><p><strong>Sample restaurant profile.</strong> Contact, hours, availability, prices and Swiggy listing status must be verified before users rely on them.</p></div>
      <section className="discovery-section restaurant-menu-section">
        <div className="section-heading"><div><span className="eyebrow">MENU IDEAS</span><h2>Popular picks to explore</h2><p>Illustrative dish cards from this demo restaurant.</p></div><Link to="/trending" className="text-link">All trending dishes <ArrowUpRight size={15} /></Link></div>
        {dishes.length ? <div className="discovery-dish-grid">{dishes.map((dish, index) => <DiscoveryDishCard key={dish._id} dish={dish} rank={index + 1} />)}</div> : <div className="discovery-empty">No dishes have been added to this demo restaurant yet.</div>}
      </section>
    </section>
  );
}

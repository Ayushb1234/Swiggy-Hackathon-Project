import { ArrowUpRight, MapPin, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DiscoveryRestaurant } from '../../lib/discoveryApi';

export function RestaurantCard({ restaurant, rank }: { restaurant: DiscoveryRestaurant; rank: number }) {
  return (
    <article className="discovery-restaurant-card">
      <Link to={`/restaurants/${restaurant.slug}`} className="restaurant-cover-link" aria-label={`View ${restaurant.name}`}>
        <img src={restaurant.coverImage} alt={`${restaurant.name} food and restaurant`} loading="lazy" />
        <span className="discovery-rank">#{rank}</span>
        <span className="restaurant-cover-arrow"><ArrowUpRight size={17} /></span>
      </Link>
      <div className="restaurant-card-body">
        <div className="restaurant-card-title"><div><h3><Link to={`/restaurants/${restaurant.slug}`}>{restaurant.name}</Link></h3><span><MapPin size={12} /> {restaurant.locality}</span></div><span className="restaurant-score">{restaurant.samplePopularityScore}<small>demo score</small></span></div>
        <p>{restaurant.description}</p>
        <div className="restaurant-cuisines">{restaurant.cuisines.slice(0, 3).map((cuisine) => <span key={cuisine}>{cuisine.replaceAll('-', ' ')}</span>)}</div>
        <div className="restaurant-card-bottom"><span><Store size={13} /> {restaurant.priceBand}</span><Link to={`/restaurants/${restaurant.slug}`}>Explore <ArrowUpRight size={14} /></Link></div>
      </div>
    </article>
  );
}

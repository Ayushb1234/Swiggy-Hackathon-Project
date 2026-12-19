import { ArrowUpRight, Leaf, TrendingDown, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DiscoveryDish } from '../../lib/discoveryApi';

export function DiscoveryDishCard({ dish, rank }: { dish: DiscoveryDish; rank: number }) {
  return (
    <article className="discovery-dish-card">
      <Link to={`/restaurants/${dish.restaurant.slug}`} className="discovery-dish-image-link" aria-label={`Explore ${dish.name} at ${dish.restaurant.name}`}>
        <img src={dish.image} alt={dish.name} loading="lazy" />
        <span className="discovery-rank">#{rank}</span>
        <span className="discovery-image-arrow"><ArrowUpRight size={17} /></span>
      </Link>
      <div className="discovery-dish-content">
        <div className="discovery-card-kicker"><span>{dish.category}</span>{dish.isVegetarian && <span className="veg-indicator" title="Vegetarian"><Leaf size={13} /></span>}</div>
        <h3><Link to={`/restaurants/${dish.restaurant.slug}`}>{dish.name}</Link></h3>
        <p>{dish.description}</p>
        <div className="discovery-dish-meta"><strong>₹{dish.price}</strong><span>{dish.sampleTrendChange < 0 ? <TrendingDown size={13} /> : <TrendingUp size={13} />} {dish.sampleTrendChange > 0 ? '+' : ''}{dish.sampleTrendChange}% sample trend</span></div>
        <Link className="discovery-restaurant-link" to={`/restaurants/${dish.restaurant.slug}`}>{dish.restaurant.name} <ArrowUpRight size={13} /></Link>
      </div>
    </article>
  );
}

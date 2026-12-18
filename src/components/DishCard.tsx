import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Leaf } from 'lucide-react';
import type { Dish } from '../data/food';

export function DishCard({ dish, index }: { dish: Dish; index: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.article
      className="dish-card"
      initial={reduceMotion ? false : { opacity: 0, y: 14 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.28, delay: index * 0.045 }}
      whileHover={reduceMotion ? undefined : { y: -5 }}
    >
      <div className="dish-image-wrap">
        <img src={dish.image} alt={dish.name} loading="lazy" decoding="async" />
        <span className="dish-category">{dish.category}</span>
        <span className="dish-image-arrow" aria-hidden="true"><ArrowUpRight size={17} /></span>
      </div>
      <div className="dish-card-body">
        <div className="dish-name-row">
          <h3>{dish.name}</h3>
          {dish.vegetarian && <span className="veg-indicator" title="Vegetarian"><Leaf size={13} /></span>}
        </div>
        <p>{dish.description}</p>
        <div className="dish-card-bottom">
          <span className="dish-price">{dish.priceLabel}</span>
          <span className="dish-source">Sample pick</span>
        </div>
      </div>
    </motion.article>
  );
}

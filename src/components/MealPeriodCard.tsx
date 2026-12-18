import { ArrowUpRight } from 'lucide-react';
import type { MealPeriod } from '../data/food';

export function MealPeriodCard({ meal, onSelect }: { meal: MealPeriod; onSelect: (query: string) => void }) {
  return (
    <button type="button" className="meal-card" onClick={() => onSelect(meal.searchTerm)}>
      <span className="meal-card-top"><span className="meal-emoji">{meal.emoji}</span><span className="meal-time">{meal.time}</span></span>
      <span className="meal-card-title">{meal.name}</span>
      <span className="meal-card-description">{meal.description}</span>
      <span className="meal-card-link">Explore ideas <ArrowUpRight size={15} /></span>
    </button>
  );
}

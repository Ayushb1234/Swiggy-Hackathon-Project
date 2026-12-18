import { ArrowRight, Bookmark, Flame, MapPin, Sparkles, Utensils } from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { DishCard } from '../components/DishCard';
import { SectionHeading } from '../components/SectionHeading';
import { useAuth } from '../context/AuthContext';
import { dishes, mealPeriods } from '../data/food';

export function DashboardPage() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!user.onboardingCompleted) return <Navigate to="/onboarding" replace />;

  const matchedDishes = dishes.filter((dish) => {
    const typeMatches = user.preferences.foodType === 'all' || (user.preferences.foodType === 'vegetarian' ? dish.vegetarian : !dish.vegetarian);
    const budgetMatches = dish.price <= user.preferences.budgetPerMeal;
    return typeMatches && budgetMatches;
  }).slice(0, 4);
  const recommendations = matchedDishes.length ? matchedDishes : dishes.filter((dish) => dish.vegetarian).slice(0, 4);

  return (
    <div className="student-dashboard page-container">
      <section className="dashboard-welcome">
        <div><span className="badge badge-green"><span className="live-dot" /> YOUR CAMPUS SPACE</span><h1>Hey, {user.fullName.split(' ')[0]} <span>👋</span></h1><p>Ready to discover what your campus is craving?</p><div className="dashboard-location"><MapPin size={14} />{user.college} · {user.campusLocation}</div></div>
        <Link to="/profile" className="dashboard-avatar" aria-label="Open profile">{user.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</Link>
      </section>

      <section className="dashboard-pulse-grid">
        <article className="pulse-card pulse-card-featured"><div className="pulse-card-top"><span className="pulse-icon"><Flame size={19} /></span><span className="badge badge-light">DEMO PREVIEW</span></div><span className="pulse-label">TODAY'S FOOD PULSE</span><h2>Your campus food story starts here.</h2><p>As students explore and contribute activity, real campus trends will appear here. No sample order counts are presented as real data.</p><Link to="/trending">Explore food discovery <ArrowRight size={15} /></Link></article>
        <article className="pulse-card"><span className="pulse-icon pulse-icon-cream"><Bookmark size={18} /></span><span className="pulse-label">YOUR FOOD BUDGET</span><strong className="pulse-number">₹{user.preferences.budgetPerMeal}</strong><p>Preferred budget per meal</p><Link to="/profile">Edit preferences <ArrowRight size={14} /></Link></article>
        <article className="pulse-card"><span className="pulse-icon pulse-icon-green"><Utensils size={18} /></span><span className="pulse-label">FOOD PREFERENCE</span><strong className="pulse-text-value">{user.preferences.foodType === 'all' ? 'Everything' : user.preferences.foodType === 'vegetarian' ? 'Vegetarian' : 'Non-vegetarian'}</strong><p>{user.preferences.cuisines.length ? user.preferences.cuisines.slice(0, 2).join(' · ') : 'Add favourite cuisines'}</p><Link to="/profile">Update profile <ArrowRight size={14} /></Link></article>
      </section>

      <section className="dashboard-section"><SectionHeading eyebrow="PICKS FOR YOUR TASTE" title="A few ideas to get you started" description="Illustrative food suggestions matched to your preferences—not live restaurant availability." action={<Link to="/trending" className="text-link">Explore all <ArrowRight size={15} /></Link>} /><div className="dish-grid dashboard-dish-grid">{recommendations.map((dish, index) => <DishCard key={dish.id} dish={dish} index={index} />)}</div></section>

      <section className="dashboard-section"><SectionHeading eyebrow="YOUR CAMPUS RHYTHM" title="Cravings by time" description="Jump into the meal moments you selected during onboarding." /><div className="meal-grid">{mealPeriods.filter((meal) => user.preferences.preferredMealPeriods.includes(meal.id)).map((meal) => <Link to="/trending" key={meal.id} className="meal-card"><div className="meal-card-top"><span className="meal-emoji">{meal.emoji}</span><span className="meal-time">{meal.time}</span></div><div className="meal-card-title">{meal.name}</div><div className="meal-card-description">{meal.description}</div><span className="meal-card-link">Explore ideas <ArrowRight size={13} /></span></Link>)}</div></section>

      <section className="dashboard-ai-banner"><span><Sparkles size={20} /></span><div><strong>Need help deciding what to eat?</strong><p>CampusLoop AI will help you find food ideas around your budget and preferences.</p></div><Link to="/ai" className="button button-white">Meet CampusLoop AI <ArrowRight size={15} /></Link></section>
    </div>
  );
}

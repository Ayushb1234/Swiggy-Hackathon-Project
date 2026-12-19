import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const cuisineOptions = ['South Indian', 'North Indian', 'Street Food', 'Indo-Chinese', 'Italian', 'Biryani', 'Cafe & Bakery', 'Healthy'];
const dietOptions = ['Jain', 'Vegan', 'Gluten-free', 'Dairy-free', 'No onion / garlic'];
const mealOptions = [{ id: 'breakfast', label: 'Breakfast', icon: '☀️' }, { id: 'lunch', label: 'Lunch', icon: '🍱' }, { id: 'snacks', label: 'Evening snacks', icon: '🌤️' }, { id: 'dinner', label: 'Dinner / late night', icon: '🌙' }];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { user, completeOnboarding } = useAuth();
  const [foodType, setFoodType] = useState<'all' | 'vegetarian' | 'non-vegetarian'>(user?.preferences.foodType ?? 'all');
  const [cuisines, setCuisines] = useState<string[]>(user?.preferences.cuisines ?? []);
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>(user?.preferences.dietaryPreferences ?? []);
  const [preferredMealPeriods, setPreferredMealPeriods] = useState<string[]>(user?.preferences.preferredMealPeriods.length ? user.preferences.preferredMealPeriods : ['lunch', 'dinner']);
  const [budgetPerMeal, setBudgetPerMeal] = useState(user?.preferences.budgetPerMeal ?? 150);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function toggle(list: string[], value: string, setter: (value: string[]) => void) { setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]); }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (preferredMealPeriods.length === 0) { setError('Choose at least one meal period.'); return; }
    setBusy(true);
    try {
      await completeOnboarding({ foodType, cuisines, budgetPerMeal, dietaryPreferences, preferredMealPeriods });
      navigate('/dashboard', { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save your preferences.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="onboarding-page page-container">
      <div className="onboarding-heading"><span className="badge badge-orange">STEP 2 OF 2 · PERSONALISE YOUR FEED</span><h1>Let's get your food vibe.</h1><p>Tell us what you enjoy. CampusLoop will use these preferences to make discovery more relevant.</p></div>
      <form className="onboarding-card" onSubmit={handleSubmit}>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <div className="preference-section"><div><span className="preference-step">01</span><div><h2>What's your food preference?</h2><p>Choose the options you usually eat.</p></div></div><div className="choice-row">{([{ value: 'all', label: 'I eat everything', emoji: '🍽️' }, { value: 'vegetarian', label: 'Vegetarian', emoji: '🥬' }, { value: 'non-vegetarian', label: 'Non-vegetarian', emoji: '🍗' }] as const).map((item) => <button type="button" key={item.value} onClick={() => setFoodType(item.value)} className={`choice-card${foodType === item.value ? ' selected' : ''}`}><span>{item.emoji}</span><strong>{item.label}</strong>{foodType === item.value && <Check size={15} />}</button>)}</div></div>
        <div className="preference-section"><div><span className="preference-step">02</span><div><h2>Which cuisines do you love?</h2><p>Select as many as you like.</p></div></div><div className="chip-select-grid">{cuisineOptions.map((item) => <button type="button" key={item} className={`select-chip${cuisines.includes(item) ? ' selected' : ''}`} onClick={() => toggle(cuisines, item, setCuisines)}>{item}{cuisines.includes(item) && <Check size={13} />}</button>)}</div></div>
        <div className="preference-section"><div><span className="preference-step">03</span><div><h2>Your budget per meal</h2><p>We'll prioritise food ideas around this amount.</p></div></div><div className="budget-control"><strong>₹{budgetPerMeal}</strong><input aria-label="Budget per meal" type="range" min="50" max="500" step="10" value={budgetPerMeal} onChange={(e) => setBudgetPerMeal(Number(e.target.value))} /><div><span>₹50</span><span>₹500+</span></div></div></div>
        <div className="preference-section"><div><span className="preference-step">04</span><div><h2>Any dietary preferences?</h2><p>Optional. Choose what we should keep in mind.</p></div></div><div className="chip-select-grid">{dietOptions.map((item) => <button type="button" key={item} className={`select-chip${dietaryPreferences.includes(item) ? ' selected' : ''}`} onClick={() => toggle(dietaryPreferences, item, setDietaryPreferences)}>{item}{dietaryPreferences.includes(item) && <Check size={13} />}</button>)}</div></div>
        <div className="preference-section"><div><span className="preference-step">05</span><div><h2>When do you usually order?</h2><p>Pick at least one meal period.</p></div></div><div className="meal-choice-grid">{mealOptions.map((item) => <button type="button" key={item.id} className={`meal-choice${preferredMealPeriods.includes(item.id) ? ' selected' : ''}`} onClick={() => toggle(preferredMealPeriods, item.id, setPreferredMealPeriods)}><span>{item.icon}</span><strong>{item.label}</strong>{preferredMealPeriods.includes(item.id) && <Check size={14} />}</button>)}</div></div>
        <div className="onboarding-footer"><span>You can edit these preferences anytime in your profile.</span><button className="button button-primary" disabled={busy}>{busy ? 'Saving preferences…' : <>Save preferences <ArrowRight size={16} /></>}</button></div>
      </form>
    </section>
  );
}

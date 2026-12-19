import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../middleware/requireAuth.js';
import { publicUser } from './auth.js';

const router = Router();
router.use(requireAuth);

function asyncRoute(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => handler(req, res, next).catch(next);
}

const allowedMealPeriods = ['breakfast', 'lunch', 'snacks', 'dinner'];
const allowedFoodTypes = ['all', 'vegetarian', 'non-vegetarian'];

router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.patch('/me/onboarding', asyncRoute(async (req, res) => {
  const user = req.user!;
  const { foodType, cuisines, budgetPerMeal, dietaryPreferences, preferredMealPeriods } = req.body ?? {};

  if (!allowedFoodTypes.includes(foodType)) {
    res.status(400).json({ message: 'Choose a valid food preference.' }); return;
  }
  if (!Array.isArray(cuisines) || !Array.isArray(dietaryPreferences) || !Array.isArray(preferredMealPeriods)) {
    res.status(400).json({ message: 'Please complete all preference selections.' }); return;
  }
  if (!Number.isFinite(Number(budgetPerMeal)) || Number(budgetPerMeal) < 30 || Number(budgetPerMeal) > 5000) {
    res.status(400).json({ message: 'Set a meal budget between ₹30 and ₹5,000.' }); return;
  }
  if (preferredMealPeriods.some((period: string) => !allowedMealPeriods.includes(period))) {
    res.status(400).json({ message: 'One of the meal periods is invalid.' }); return;
  }

  user.preferences = {
    foodType,
    cuisines: cuisines.map((value: unknown) => String(value).slice(0, 40)).slice(0, 12),
    budgetPerMeal: Number(budgetPerMeal),
    dietaryPreferences: dietaryPreferences.map((value: unknown) => String(value).slice(0, 40)).slice(0, 12),
    preferredMealPeriods: [...new Set(preferredMealPeriods as string[])],
    favouriteRestaurants: user.preferences?.favouriteRestaurants ?? [],
  } as typeof user.preferences;
  user.onboardingCompleted = true;
  await user.save();

  res.json({ user: publicUser(user) });
}));

router.patch('/me', asyncRoute(async (req, res) => {
  const user = req.user!;
  const { fullName, college, campusLocation } = req.body ?? {};

  if (fullName !== undefined) {
    if (typeof fullName !== 'string' || fullName.trim().length < 2 || fullName.trim().length > 80) {
      res.status(400).json({ message: 'Full name must be between 2 and 80 characters.' }); return;
    }
    user.fullName = fullName.trim();
  }
  if (college !== undefined) {
    if (typeof college !== 'string' || !college.trim() || college.trim().length > 120) {
      res.status(400).json({ message: 'Enter a valid college name.' }); return;
    }
    user.college = college.trim();
  }
  if (campusLocation !== undefined) {
    if (typeof campusLocation !== 'string' || !campusLocation.trim() || campusLocation.trim().length > 120) {
      res.status(400).json({ message: 'Enter a valid campus location.' }); return;
    }
    user.campusLocation = campusLocation.trim();
  }

  await user.save();
  res.json({ user: publicUser(user) });
}));

export default router;

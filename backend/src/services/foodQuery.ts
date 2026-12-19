// Plain-language parsing for the demo assistant and the campus catalog search.

export function getMealPeriod(text: string): string | undefined {
  const value = text.toLowerCase();
  if (/breakfast|morning|nashta|subah|dosa|idli/.test(value)) return 'breakfast';
  if (/lunch|afternoon|noon|dopahar|thali/.test(value)) return 'lunch';
  if (/snack|evening|tea time|shaam|momo|\brolls?\b/.test(value)) return 'snacks';
  if (/dinner|night|raat/.test(value)) return 'dinner';
  return undefined;
}

export function getBudget(text: string, defaultBudget = 150) {
  const match = text.match(/(?:\b(?:under|below|within|upto|up to|less than|max|budget(?:\s+(?:of|is))?)\s*(?:₹|rs\.?|inr)?|₹|\brs\.?|\binr)\s*(\d{2,5})\b/i)
    || text.match(/\b(\d{2,5})\s*(?:rupees|rs\b|inr\b|₹|\/-)/i);
  if (!match) return defaultBudget;
  const amount = Number(match[1]);
  return Number.isFinite(amount) ? Math.max(30, Math.min(5000, amount)) : defaultBudget;
}

export function inferCuisine(text: string) {
  const value = text.toLowerCase();
  const options = [
    ['south-indian', /south indian|dosa|idli|uttapam|sambar/],
    ['biryani', /biryani/],
    ['north-indian', /north indian|paneer|chole|bhature|paratha|thali/],
    ['street-food', /street food|chaat|pani puri|golgappa|vada pav|momo/],
    ['indo-chinese', /chinese|noodles|hakka|manchurian|fried rice/],
    ['pizza', /pizza/],
    ['burgers', /burger/],
  ] as const;
  return options.find(([, pattern]) => pattern.test(value))?.[0];
}

export function inferVegetarian(text: string, preference?: string) {
  const value = text.toLowerCase();
  if (/\b(?:no|without)\s+(?:meat|chicken|mutton|fish|eggs?)\b/.test(value)) return true;
  // Word boundaries matter: "veggie" contains the letters "egg".
  if (/\bnon[\s-]?veg|\b(?:chicken|mutton|fish|eggs?)\b/.test(value)) return false;
  if (/\b(?:veg|veggie|veggies|vegan|vegetarian)\b/.test(value)) return true;
  return preference === 'vegetarian' ? true : undefined;
}

export function isFoodRecommendationIntent(text: string) {
  return /\beat|food|dish|restaurant|cuisine|crav|hungry|\border|recommend|suggest|lunch|dinner|breakfast|snack|biryani|dosa|idli|momo|pizza|burger|noodle|paneer|chicken|thali|chaat|\broll|\bveg|budget|swiggy|₹|rupees/i.test(text);
}

// Words that describe the request rather than the food itself.
const STOP_WORDS = new Set((
  'a an the and or of for in on at to with without from by as is are am be was it its this that these those there here '
  + 'i me my we us our you your he she they some any all something anything someone none no not '
  + 'what which where when who how why do does did can could should would will shall may might must have has had need want wanna like love prefer '
  + 'give get find show tell suggest suggestion suggestions recommend recommendation recommendations search look looking help please try explore '
  + 'good great best nice tasty yummy delicious filling light quick fast cheap affordable popular trending top new fresh favourite favorite '
  + 'food foods dish dishes meal meals menu item items option options idea ideas pick picks choice choices restaurant restaurants place places cuisine cuisines '
  + 'eat eating order ordering hungry crave craving cravings mood feel feeling '
  + 'breakfast lunch dinner snack snacks morning afternoon noon evening night late time tonight today tomorrow now currently current '
  + 'veg veggie veggies vegan vegetarian non nonveg pure meat '
  + 'under below within upto up less than max maximum around about near nearby close budget price rupees rs inr '
  + 'campus college hostel saved address live open available delivery swiggy campusloop '
  + 'mujhe kuch khana khaana hai hain chahiye ke andar mein liye accha achha batao nashta subah dopahar shaam raat '
  + 'hi hello hey thanks thank ok okay yes just also really very more other another so if but'
).split(/\s+/));

export function extractSearchTerms(text: string): string[] {
  const words = text.toLowerCase().normalize('NFKC').match(/[\p{L}\p{M}]+/gu) ?? [];
  const terms = words
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
    // "momos" and "momo", "rolls" and "roll" should find the same dishes.
    .map((word) => (word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word));
  return [...new Set(terms)].slice(0, 8);
}

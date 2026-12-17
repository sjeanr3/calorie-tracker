// nutrition.js — turning USDA data into calories for a chosen amount.
//
// Key idea: USDA reports nutrients PER 100 GRAMS. So:
//     calories = (calories per 100 g) × (grams eaten) ÷ 100

// Nutrient IDs that mean "Energy in kcal" in USDA data.
// 1008 is the standard one; 2047/2048 are the Atwater estimates that
// Foundation foods often use instead.
const ENERGY_IDS = [1008, 2047, 2048];

// Find calories-per-100g in one search result. Returns a number, or null.
export function kcalPer100g(food) {
  const nutrients = food.foodNutrients || [];
  for (const id of ENERGY_IDS) {
    const n = nutrients.find(
      (x) => (x.nutrientId ?? x.nutrient?.id) === id && (x.unitName || '').toUpperCase() === 'KCAL'
    );
    if (n && typeof n.value === 'number') return n.value;
  }
  // Last resort: any nutrient called Energy measured in kcal.
  const any = nutrients.find(
    (x) => /^energy/i.test(x.nutrientName || '') && (x.unitName || '').toUpperCase() === 'KCAL'
  );
  return any && typeof any.value === 'number' ? any.value : null;
}

// Turn a raw USDA search result into the small object our app uses.
export function simplifyFood(food) {
  const kcal100 = kcalPer100g(food);
  if (kcal100 === null) return null; // can't use a food with no calorie data

  // Branded foods may list a labeled serving, e.g. 30 g ("1 cup").
  // We can only use it if it's in grams (or ml, treated ~1 g per ml).
  const unit = (food.servingSizeUnit || '').toLowerCase();
  let serving = null;
  if (food.servingSize > 0 && (unit === 'g' || unit === 'grm' || unit === 'ml' || unit === 'mlt')) {
    serving = {
      grams: food.servingSize,
      label: food.householdServingFullText || `${food.servingSize} ${unit === 'g' || unit === 'grm' ? 'g' : 'ml'}`,
    };
  }

  return {
    fdcId: food.fdcId,
    name: titleCase(food.description || 'Unknown food'),
    brand: food.brandName || food.brandOwner || '',
    kcal100,
    serving,
  };
}

// grams eaten → calories (whole number)
export function caloriesFor(kcal100, grams) {
  if (!(grams > 0)) return 0;
  return Math.round((kcal100 * grams) / 100);
}

// USDA names are often ALL CAPS ("BANANA, RAW"); make them readable.
function titleCase(s) {
  if (s !== s.toUpperCase()) return s; // already mixed case: leave it
  return s.toLowerCase().replace(/(^|[\s,(-])([a-z])/g, (_, p, c) => p + c.toUpperCase());
}

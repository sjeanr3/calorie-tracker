// api.js — talking to the USDA FoodData Central API.
// Docs: https://fdc.nal.usda.gov/api-guide.html
// The API allows requests straight from the browser (CORS), so no server needed.

import { simplifyFood } from './nutrition.js';

const BASE = 'https://api.nal.usda.gov/fdc/v1/foods/search';

// Search for foods. Returns a list of simplified foods.
// Throws an Error with a friendly message if something goes wrong.
export async function searchFoods(query, apiKey) {
  const params = new URLSearchParams({
    api_key: apiKey,
    query,
    pageSize: '30',
    // Generic foods first (Foundation, SR Legacy), then packaged/branded foods.
    dataType: 'Foundation,SR Legacy,Branded',
  });

  let res;
  try {
    res = await fetch(`${BASE}?${params}`);
  } catch {
    throw new Error('Could not reach USDA. Check your internet connection.');
  }

  if (res.status === 403 || res.status === 401) {
    throw new Error('USDA rejected the API key. Check it in Settings.');
  }
  if (res.status === 429) {
    throw new Error('Too many searches for now (USDA rate limit). Try again in a bit.');
  }
  if (!res.ok) {
    throw new Error(`USDA returned an error (${res.status}). Try again.`);
  }

  const data = await res.json();
  return (data.foods || []).map(simplifyFood).filter(Boolean);
}

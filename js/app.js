// app.js — connects the screens (index.html) to the data (storage.js) and USDA (api.js).

import { searchFoods } from './api.js';
import { caloriesFor } from './nutrition.js';
import * as store from './storage.js';

// Shortcut for document.getElementById
const $ = (id) => document.getElementById(id);

// ---------- Small helpers ----------

// Build an element safely. We use textContent (never innerHTML) so food names
// from the internet can't inject HTML into the page.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

let toastTimer;
function toast(message) {
  const t = $('toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

// Show one screen, hide the others.
function show(name) {
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== `view-${name}`;
  window.scrollTo(0, 0);
}

// ---------- TODAY screen ----------

function renderToday() {
  const entries = store.getEntries();
  const goal = store.getGoal();
  const total = entries.reduce((sum, e) => sum + e.kcal, 0);

  $('today-date').textContent = new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric',
  });
  $('total-kcal').textContent = total.toLocaleString();
  $('goal-kcal').textContent = goal.toLocaleString();

  // Progress bar (capped at 100% width) + remaining/over message
  const pct = goal > 0 ? Math.min(100, (total / goal) * 100) : 0;
  $('bar-fill').style.width = `${pct}%`;
  const over = total - goal;
  $('bar-fill').classList.toggle('over', goal > 0 && over > 0);
  $('remaining').textContent =
    goal <= 0 ? '' : over > 0 ? `${over.toLocaleString()} kcal over your goal`
                              : `${(-over).toLocaleString()} kcal remaining`;
  $('remaining').classList.toggle('over', goal > 0 && over > 0);

  // The list of logged foods
  const list = $('log-list');
  list.replaceChildren();
  for (const e of entries) {
    const li = el('li', 'row');
    const info = el('div', 'row-info');
    info.append(el('div', 'row-title', e.name), el('div', 'muted small', e.amountText));
    const kcal = el('div', 'row-kcal', `${e.kcal}`);
    const del = el('button', 'icon-btn danger', '✕');
    del.setAttribute('aria-label', `Remove ${e.name}`);
    del.addEventListener('click', () => {
      store.removeEntry(e.id);
      renderToday();
    });
    li.append(info, kcal, del);
    list.append(li);
  }
  $('log-empty').hidden = entries.length > 0;
}

// ---------- SEARCH screen ----------

let results = [];

function openSearch() {
  show('search');
  if (!store.getApiKey()) {
    $('search-status').textContent = 'Add your USDA API key in Settings (⚙️) first.';
  }
  $('search-input').focus();
}

$('search-form').addEventListener('submit', async (event) => {
  event.preventDefault(); // stop the page from reloading
  const query = $('search-input').value.trim();
  const key = store.getApiKey();
  if (!query) return;
  if (!key) {
    $('search-status').textContent = 'Add your USDA API key in Settings (⚙️) first.';
    return;
  }

  $('search-status').textContent = 'Searching…';
  $('search-results').replaceChildren();
  $('search-input').blur(); // closes the phone keyboard

  try {
    results = await searchFoods(query, key);
  } catch (err) {
    $('search-status').textContent = err.message;
    return;
  }

  $('search-status').textContent = results.length ? '' : 'No foods found. Try a simpler word.';
  const list = $('search-results');
  results.forEach((food, i) => {
    const li = el('li');
    const btn = el('button', 'row result');
    const info = el('div', 'row-info');
    info.append(el('div', 'row-title', food.name));
    if (food.brand) info.append(el('div', 'muted small', food.brand));
    btn.append(info, el('div', 'row-kcal small', `${Math.round(food.kcal100)} kcal/100g`));
    btn.addEventListener('click', () => openDetail(results[i]));
    li.append(btn);
    list.append(li);
  });
});

// ---------- DETAIL (serving size) screen ----------

let current = null; // the food being added

function openDetail(food) {
  current = food;
  $('detail-name').textContent = food.name;
  $('detail-brand').textContent = food.brand;
  $('detail-per100').textContent = `${Math.round(food.kcal100)} kcal per 100 g`;

  // Unit choices: grams always; "serving" only if the food has a labeled serving.
  const unit = $('detail-unit');
  unit.replaceChildren(new Option('grams (g)', 'g'));
  if (food.serving) {
    unit.append(new Option(`serving (${food.serving.label})`, 'serving'));
    unit.value = 'serving';
    $('detail-amount').value = 1;
  } else {
    unit.value = 'g';
    $('detail-amount').value = 100;
  }
  updateDetail();
  show('detail');
}

// Work out how many grams the current amount + unit means.
function currentGrams() {
  const amount = parseFloat($('detail-amount').value);
  if (!(amount > 0)) return 0;
  return $('detail-unit').value === 'serving' ? amount * current.serving.grams : amount;
}

function updateDetail() {
  const grams = currentGrams();
  $('detail-kcal').textContent = caloriesFor(current.kcal100, grams);
  $('detail-grams').textContent = grams > 0 ? `≈ ${Math.round(grams * 10) / 10} g total` : '';
}

$('detail-amount').addEventListener('input', updateDetail);

// When switching between grams and serving, pick a sensible default amount.
$('detail-unit').addEventListener('change', () => {
  $('detail-amount').value = $('detail-unit').value === 'serving' ? 1 : Math.round(current.serving?.grams || 100);
  updateDetail();
});

$('btn-confirm-add').addEventListener('click', () => {
  const grams = currentGrams();
  if (!(grams > 0)) {
    toast('Enter an amount first');
    return;
  }
  const amount = parseFloat($('detail-amount').value);
  const unit = $('detail-unit').value;
  const amountText = unit === 'serving'
    ? `${amount} serving${amount === 1 ? '' : 's'} · ${current.serving.label} each · ${Math.round(grams)} g`
    : `${amount} g`;

  // We save the calories at this moment, so history never changes later.
  store.addEntry({
    fdcId: current.fdcId,
    name: current.name,
    amountText,
    grams,
    kcal: caloriesFor(current.kcal100, grams),
  });
  toast('Added ✓');
  renderToday();
  show('today');
});

// ---------- SETTINGS screen ----------

function openSettings() {
  $('goal-input').value = store.getGoal();
  $('key-input').value = store.getApiKey();
  show('settings');
}

$('btn-save-settings').addEventListener('click', () => {
  const goal = parseInt($('goal-input').value, 10);
  if (!(goal >= 0)) {
    toast('Enter a valid calorie goal');
    return;
  }
  store.setGoal(goal);
  store.setApiKey($('key-input').value.trim());
  renderToday();
  toast('Settings saved');
  show('today');
});

$('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(store.exportAll(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `calorie-backup-${store.dateKey()}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

// ---------- Navigation wiring ----------

$('btn-add').addEventListener('click', openSearch);
$('btn-settings').addEventListener('click', openSettings);

// Buttons with data-go="today" / "search" go to that screen.
for (const btn of document.querySelectorAll('[data-go]')) {
  btn.addEventListener('click', () => {
    if (btn.dataset.go === 'today') renderToday();
    show(btn.dataset.go);
  });
}

// ---------- Start up ----------

renderToday();
show('today');

// If the phone was left open overnight, refresh "today" when the app comes back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('view-today').hidden) renderToday();
});

// Register the service worker (offline support + installability).
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Service worker failed:', err));
}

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
    // The whole row is a button: tap it to edit, swap or delete the entry.
    const li = el('li');
    const btn = el('button', 'row result');
    const info = el('div', 'row-info');
    info.append(el('div', 'row-title', e.name), el('div', 'muted small', e.amountText));
    btn.append(info, el('div', 'row-kcal', `${e.kcal}`));
    btn.addEventListener('click', () => openEdit(e));
    li.append(btn);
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
    btn.addEventListener('click', () => pickFood(results[i]));
    li.append(btn);
    list.append(li);
  });
});

// ---------- DETAIL (serving size) screen ----------
// One screen, used three ways:
//   "add"  – logging a new food
//   "edit" – changing a food that is already logged (amount, swap, delete)
// Swapping a food = pick a different food from search while still in "edit".

let current = null;    // the food on screen: { name, brand, kcal100, serving, fdcId }
let mode = 'add';      // 'add' | 'edit'
let editing = null;    // the logged entry being edited (edit mode)
let swapping = false;  // true while choosing a replacement food from search
let swapped = false;   // true once a replacement was picked (not saved yet)

// A tap on a search result: either start adding it, or use it as the replacement.
function pickFood(food) {
  if (swapping) {
    swapping = false;
    swapped = true;
    // Keep the same weight; the user can adjust it before saving.
    openDetail(food, { mode: 'edit', amount: editing.grams, unit: 'g' });
  } else {
    openDetail(food, { mode: 'add' });
  }
}

// Open the editor for an entry that is already in today's log.
function openEdit(entry) {
  editing = entry;
  swapping = false;
  swapped = false;
  // Entries logged before this version don't store calories-per-100g; work it out.
  const kcal100 = entry.kcal100 ?? (entry.grams > 0 ? (entry.kcal / entry.grams) * 100 : 0);
  const food = { fdcId: entry.fdcId, name: entry.name, brand: entry.brand || '', kcal100, serving: entry.serving || null };
  const useServing = entry.unit === 'serving' && food.serving;
  openDetail(food, {
    mode: 'edit',
    amount: useServing ? entry.amount : entry.grams,
    unit: useServing ? 'serving' : 'g',
  });
}

function openDetail(food, opts = {}) {
  current = food;
  mode = opts.mode || 'add';
  $('detail-name').textContent = food.name;
  $('detail-brand').textContent = food.brand;
  $('detail-per100').textContent = `${Math.round(food.kcal100)} kcal per 100 g`;

  // Unit choices: grams always; "serving" only if the food has a labeled serving.
  const unit = $('detail-unit');
  unit.replaceChildren(new Option('grams (g)', 'g'));
  if (food.serving) unit.append(new Option(`serving (${food.serving.label})`, 'serving'));

  if (opts.amount !== undefined) {
    unit.value = opts.unit;
    $('detail-amount').value = Math.round(opts.amount * 100) / 100;
  } else if (food.serving) {
    unit.value = 'serving';
    $('detail-amount').value = 1;
  } else {
    unit.value = 'g';
    $('detail-amount').value = 100;
  }

  const editMode = mode === 'edit';
  $('detail-title').textContent = editMode ? 'Edit entry' : 'Serving';
  $('btn-confirm-add').textContent = editMode ? 'Save changes' : 'Add to today';
  $('edit-actions').hidden = !editMode;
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

// Back: while adding → search results. While editing → back to Today
// (or to search if we're in the middle of swapping the food).
$('detail-back').addEventListener('click', () => {
  if (mode === 'add') {
    show('search');
  } else if (swapped) {
    show('search'); // a replacement was picked but not saved yet
  } else {
    renderToday();
    show('today');
  }
});

// The fields that describe an entry. We save kcal100 + serving so it can be edited again later.
function entryFields() {
  const grams = currentGrams();
  const amount = parseFloat($('detail-amount').value);
  const unit = $('detail-unit').value;
  const amountText = unit === 'serving'
    ? `${amount} serving${amount === 1 ? '' : 's'} · ${current.serving.label} each · ${Math.round(grams)} g`
    : `${amount} g`;
  return {
    fdcId: current.fdcId,
    name: current.name,
    brand: current.brand || '',
    kcal100: current.kcal100,
    serving: current.serving || null,
    amount,
    unit,
    amountText,
    grams,
    // We save the calories at this moment, so history never changes later.
    kcal: caloriesFor(current.kcal100, grams),
  };
}

$('btn-confirm-add').addEventListener('click', () => {
  if (!(currentGrams() > 0)) {
    toast('Enter an amount first');
    return;
  }
  if (mode === 'edit') {
    store.updateEntry(editing.id, entryFields());
    toast('Saved ✓');
  } else {
    store.addEntry(entryFields());
    toast('Added ✓');
  }
  editing = null;
  renderToday();
  show('today');
});

$('btn-swap').addEventListener('click', () => {
  swapping = true;
  $('search-input').value = '';
  $('search-results').replaceChildren();
  $('search-status').textContent = `Search for the food to use instead of “${editing.name}”.`;
  show('search');
  $('search-input').focus();
});

$('btn-delete-entry').addEventListener('click', () => {
  if (!confirm(`Delete “${editing.name}” from today?`)) return;
  store.removeEntry(editing.id);
  editing = null;
  toast('Deleted');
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
    if (btn.dataset.go === 'today') {
      swapping = false;
      editing = null;
      renderToday();
    }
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

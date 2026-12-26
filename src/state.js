// The saved progress of the player who is logged in. It lives only in this browser's local storage.
import { DECK_SIZE, TYPES, makeCard, starter, typesOf } from './game/engine.js';

const EARLY_KEY = 'blr-raid-v1'; // where progress was kept before there were accounts
let storageKey = '';

function freshState() {
  const cards = starter();
  return {
    cards,
    deck: cards.map((c) => c.id),
    collected: 0,
    fusions: 0,
    wins: 0,
    xp: 0,
    defeated: {},
    rewards: {},
    rooms: {},
  };
}

// Cards from older versions carry an emoji, and some fused ones have another name.
const renewed = ({ id, name, level, values }) => ({
  id,
  name: name.includes(' + ')
    ? typesOf([{ values }])
        .map((type) => TYPES[type])
        .join(' + ')
    : name.replace('Ultra Super ', 'Ultra '),
  level,
  values,
});

function readSaved() {
  try {
    const early = localStorage.getItem(EARLY_KEY);
    // The first player without progress of their own takes over the early one.
    if (early && !localStorage.getItem(storageKey)) {
      localStorage.setItem(storageKey, early);
      localStorage.removeItem(EARLY_KEY);
    }
    return JSON.parse(localStorage.getItem(storageKey));
  } catch {
    return null;
  }
}

function loadState() {
  const saved = readSaved();
  if (!saved || !Array.isArray(saved.cards)) return freshState();
  const owned = new Set(saved.cards.map((c) => c.id));
  const deck = Array.isArray(saved.deck) ? saved.deck : saved.cards.map((c) => c.id);
  const loaded = {
    ...freshState(),
    ...saved,
    cards: saved.cards.map(renewed),
    deck: [...new Set(deck)].filter((id) => owned.has(id)).slice(0, DECK_SIZE),
    // Older saves kept a list of collected ids instead of a count.
    collected: Array.isArray(saved.collected) ? saved.collected.length : Number(saved.collected) || 0,
    viewMode: saved.viewMode === 'art' ? 'art' : 'city',
  };
  // Settings of features that no longer exist.
  for (const old of ['key', 'quality', 'tutorialReward']) delete loaded[old];
  return loaded;
}

export const state = {};
function replaceState(next) {
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, next);
}

// Every player has their own progress. It is loaded once, right after they log in.
export function openProgress(playerId) {
  storageKey = `${EARLY_KEY}-${playerId}`;
  replaceState(loadState());
}

let onSaveFailed = () => {};
export const setSaveWarning = (handler) => (onSaveFailed = handler);

export function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    onSaveFailed();
  }
}

// When another tab saves newer progress, start again from it. Otherwise this tab would later write
// its older copy over it.
export function followOtherTabs() {
  let outdated = false;
  const catchUp = () => {
    if (outdated && !document.hidden) location.reload();
  };
  addEventListener('storage', (e) => {
    outdated ||= e.key === storageKey;
    catchUp();
  });
  document.addEventListener('visibilitychange', catchUp);
}

// Clears progress but keeps the player's map and display choices.
export function resetProgress() {
  const { customMap, night, viewMode } = state;
  replaceState({ ...freshState(), customMap, night, viewMode });
  save();
}

export const currentDeck = () => state.deck.map((id) => state.cards.find((c) => c.id === id)).filter(Boolean);

export function addCard(name, level = 1) {
  const card = makeCard(name, level);
  state.cards.push(card);
  if (state.deck.length < DECK_SIZE) state.deck.push(card.id);
  return card;
}

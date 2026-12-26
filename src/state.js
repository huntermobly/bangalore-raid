// Everything the player who is logged in has: cards, XP, the raid they are in, their map and settings.
// The database keeps one record of it per player.
import { DECK_SIZE, TYPES, makeCard, starter, typesOf } from './game/engine.js';

const EARLY_KEY = 'blr-raid-v1'; // where local storage kept progress in older versions
let store = null;
let player = ''; // the id of their account
let stored = ''; // what the database has of the state, as text
let otherTabs = null;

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

// Fills in what a save does not have, and drops what is no longer used.
function completed(saved) {
  if (!Array.isArray(saved?.cards)) return freshState();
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

let onSaveFailed = () => {};
export const setSaveWarning = (handler) => (onSaveFailed = handler);

const write = () => store.put('progress', { player, state });

// Progress of an older version: this player's own, or for the first player without any, the progress
// from before there were accounts.
function readEarly() {
  try {
    const key = [`${EARLY_KEY}-${player}`, EARLY_KEY].find((name) => localStorage.getItem(name));
    return key ? { key, state: JSON.parse(localStorage.getItem(key)) } : null;
  } catch {
    return null; // storage is blocked, or the text is damaged
  }
}

// Loads the progress of a player who logs in. From then on, `state` is theirs.
export async function openProgress(openedStore, playerId) {
  store = openedStore;
  player = playerId;
  const record = await store.get('progress', player);
  const early = record ? null : readEarly();
  replaceState(completed((record || early)?.state));
  stored = JSON.stringify(state);
  if (!store.lasting) return onSaveFailed();
  if (record) return;
  try {
    await write(); // the first record of this player
    if (early) localStorage.removeItem(early.key); // only now that the database has it
  } catch {
    onSaveFailed();
  }
}

// Call this after every change.
export function save() {
  const now = JSON.stringify(state);
  if (now === stored) return;
  stored = now;
  write().then(() => otherTabs?.postMessage(player), onSaveFailed);
}

// When another tab saves newer progress, start again from it. Otherwise this tab would later write
// its older copy over it.
export function followOtherTabs() {
  let outdated = false;
  const catchUp = () => {
    if (outdated && !document.hidden) location.reload();
  };
  otherTabs = new BroadcastChannel('bangalore-raid');
  otherTabs.onmessage = ({ data }) => {
    outdated ||= data === player;
    catchUp();
  };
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

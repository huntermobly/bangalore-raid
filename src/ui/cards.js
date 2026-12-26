// Deck building, the card book, the 3D model gallery and fusion.
import { DECK_SIZE, TYPES, extraOf, fuse, typesOf } from '../game/engine.js';
import { state, save } from '../state.js';
import { ASSETS, art, cardArt, model } from './assets.js';
import { dialog, head, show } from './dialog.js';
import { $, esc, refill, toast, typeIcon } from './dom.js';
import { refreshHud } from './hud.js';

export const EFFECTS = {
  attack: 'Damage the boss',
  shield: 'Block incoming damage',
  heal: 'Restore your health',
};

// One card. With an action it is a button, without one it only shows the card.
export function cardHTML(card, action = '', selected = false) {
  const types = typesOf([card]);
  const classes = `gamecard ${types.length > 1 ? `${types[0]} hybrid` : types[0]} ${selected ? 'selected' : ''}`;
  const values = types.map((t) => `<span class="${t}">${typeIcon(t)} ${TYPES[t]} ${card.values[t]}</span>`);
  const face = `<span class="level">LV ${card.level}</span><span class="card-art">${cardArt(card)}</span>
    <b>${esc(card.name)}</b><span class="value">${values.join('')}</span>
    <span class="card-description">${types.map((t) => EFFECTS[t]).join(' + ')}</span>`;
  return action
    ? `<button class="${classes}" data-action="${action}" data-id="${esc(card.id)}" aria-pressed="${selected}">${face}</button>`
    : `<div class="${classes}">${face}</div>`;
}

// Marks the chosen cards in place. Drawing them again would make pictures flicker and lose the focus.
export function markSelected(box, ids) {
  for (const card of box.querySelectorAll('.gamecard')) {
    const selected = ids.includes(card.dataset.id);
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', String(selected));
  }
}

// ---- Deck ------------------------------------------------------------------

export function collection() {
  show(
    'collection',
    head(
      'Your deck',
      'Choose 8 cards to take into battle. Attack, Shield and Heal each serve a different purpose.',
    ) +
      `<div class="deckbar"><b id="deckCount"></b>
        <button class="primary" data-action="auto-deck">Pick for me</button></div>
      <div class="card-grid" id="deckCards">${state.cards.map((c) => cardHTML(c, 'toggle-deck')).join('')}</div>`,
  );
  markDeck();
}

function markDeck() {
  $('#deckCount').textContent = `Active deck · ${state.deck.length}/${DECK_SIZE}`;
  markSelected($('#deckCards'), state.deck);
}

function toggleDeck(id) {
  if (state.deck.includes(id)) state.deck = state.deck.filter((x) => x !== id);
  else if (state.deck.length < DECK_SIZE) state.deck.push(id);
  else return toast('Remove a card from your deck first.');
  save();
  markDeck();
}

function pickStrongestDeck() {
  const extra = (card) => Math.max(...typesOf([card]).map((type) => extraOf(card, type)));
  state.deck = [...state.cards]
    .sort((a, b) => b.level - a.level || extra(b) - extra(a))
    .slice(0, DECK_SIZE)
    .map((c) => c.id);
  save();
  markDeck();
  toast('Deck built with your strongest cards.');
}

// ---- Card book and model gallery -------------------------------------------

function book() {
  const known = new Map(state.cards.map((card) => [card.name + card.level, card]));
  const section = (type) => `
    <section class="book-section"><h3 class="legend-${type}">${typeIcon(type)} ${TYPES[type]}</h3>
      <p class="sub">${EFFECTS[type]}</p>
      <div class="card-grid">${[...known.values()]
        .filter((card) => card.values[type])
        .map((card) => cardHTML(card))
        .join('')}</div></section>`;
  show(
    'book',
    head('Card book', 'Discover everyday objects and their fused forms.') +
      `<button class="primary" data-action="gallery">Explore ${ASSETS.length} 3D models</button>` +
      Object.keys(TYPES).map(section).join(''),
  );
}

function gallery() {
  const groups = [...new Set(ASSETS.map((a) => a.category))];
  const tile = ({ id, label }) =>
    `<button class="asset-tile" data-action="inspect-model" data-id="${id}">${art(id)}<b>${label}</b></button>`;
  const section = (group) => `
    <section class="book-section"><h3>${group}</h3><div class="gallery-grid">${ASSETS.filter(
      (a) => a.category === group,
    )
      .map(tile)
      .join('')}</div></section>`;
  show(
    'gallery',
    head('3D asset collection', 'Select any model to turn it around and see its animation.') +
      groups.map(section).join('') +
      '<button class="text-button" data-action="book">Back to card book</button>',
  );
}

function inspectModel(id) {
  const asset = ASSETS.find((a) => a.id === id);
  show(
    'model',
    head(asset.label, 'Drag to rotate the 3D model.') +
      `<div class="model-inspect">${model(id)}</div>
      <p class="sub model-hint">Animated 3D asset · drag to rotate</p>
      <button class="primary full" data-action="gallery">Back to models</button>`,
    true,
  );
}

// ---- Fusion ----------------------------------------------------------------

let picked = []; // ids of up to two cards on the fusion table
let keep = []; // the two types to keep when a pair has three

const ownedCard = (id) => state.cards.find((c) => c.id === id);

export function clearFusion() {
  picked = [];
  keep = [];
}

function fusion() {
  const cards = state.cards.filter((c) => c.level < 3);
  const listed = cards.map((c) => c.id).join();
  if (dialog.name !== 'fusion' || $('#fusionCards').dataset.listed !== listed) {
    show(
      'fusion',
      head('Fusion station', 'Pick two cards of the same level to make one stronger card. Maximum level 3.') +
        `<div id="fusionTable"></div>
        <div class="card-grid" id="fusionCards" data-listed="${listed}">${cards
          .map((c) => cardHTML(c, 'fusion-select'))
          .join('')}</div>`,
    );
  }
  markSelected($('#fusionCards'), picked);

  const pair = picked.map(ownedCard);
  const types = typesOf(pair);
  let result = null;
  try {
    result = fuse(pair[0], pair[1], keep);
  } catch {}
  let hint = 'Select two matching-level cards.';
  if (result) hint = 'Both original cards are consumed.';
  if (result && state.cards.length <= DECK_SIZE) hint = 'Fusion will leave you short of 8 cards for battle.';
  if (types.length > 2 && !result) hint = 'Choose two types to keep.';
  const slot = (card) =>
    `<div class="slot">${card ? cardHTML(card, 'fusion-select', true) : 'Select card'}</div>`;
  const chip = (type) =>
    `<button class="chip ${keep.includes(type) ? 'on' : ''}" data-action="keep-type" data-id="${type}"
      aria-pressed="${keep.includes(type)}">${TYPES[type]}</button>`;
  refill(
    $('#fusionTable'),
    `<div class="fusion-slots">${slot(pair[0])}<span class="fusion-symbol">+</span>${slot(pair[1])}
      <span class="fusion-symbol">→</span><div class="slot">${result ? cardHTML(result) : 'Fusion result'}</div></div>
    ${types.length > 2 ? `<p class="sub">Choose two types to keep:</p><div class="type-choice">${types.map(chip).join('')}</div>` : ''}
    <div class="fusion-actions"><span>${hint}</span>
      <button class="primary" data-action="do-fuse" ${result ? '' : 'disabled'}>Fuse cards</button></div>`,
  );
}

function selectForFusion(id) {
  if (picked.includes(id)) picked = picked.filter((x) => x !== id);
  else {
    const first = ownedCard(picked[0]);
    if (first && first.level !== ownedCard(id).level) return toast('Both cards must share a level.');
    picked = [...picked, id].slice(-2);
  }
  keep = [];
  fusion();
}

function toggleKeptType(type) {
  if (keep.includes(type)) keep = keep.filter((t) => t !== type);
  else keep = [...keep, type].slice(-2);
  fusion();
}

function fusePicked() {
  const fused = fuse(ownedCard(picked[0]), ownedCard(picked[1]), keep);
  state.cards = state.cards.filter((c) => !picked.includes(c.id)).concat(fused);
  state.deck = state.deck.filter((id) => !picked.includes(id));
  // The new card takes a freed deck slot first, then other spare cards fill the rest.
  for (const card of [fused, ...state.cards]) {
    if (state.deck.length < DECK_SIZE && !state.deck.includes(card.id)) state.deck.push(card.id);
  }
  state.fusions++;
  clearFusion();
  refreshHud();
  fusion();
  toast(`Created ${fused.name} · Level ${fused.level}!`);
}

export const actions = {
  collection,
  'toggle-deck': toggleDeck,
  'auto-deck': pickStrongestDeck,
  book,
  gallery,
  'inspect-model': inspectModel,
  fusion,
  'fusion-select': selectForFusion,
  'keep-type': toggleKeptType,
  'do-fuse': fusePicked,
};

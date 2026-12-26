// Deck building, the card book, the 3D model gallery and fusion.
import { TYPE, fuse } from '../game/engine.js';
import { state, save } from '../state.js';
import { ASSETS, art, model } from './assets.js';
import { esc, toast, typeIcon } from './dom.js';
import { head, show } from './dialog.js';
import { refreshHud } from './hud.js';

export const EFFECTS = {
  attack: 'Damage the boss',
  shield: 'Block incoming damage',
  heal: 'Restore your health',
};

export function cardHTML(card, action, selected = false) {
  const types = Object.keys(card.values);
  const live = action !== 'none';
  const tag = live ? 'button' : 'div';
  const classes = ['gamecard', types[0], types.length > 1 && 'hybrid', selected && 'selected'];
  const attributes = live
    ? ` data-action="${action}" data-id="${esc(card.id)}" aria-pressed="${selected}"`
    : '';
  const values = types.map(
    (t) => `<span class="${t}">${typeIcon(t)} ${TYPE[t].label} ${card.values[t]}</span>`,
  );
  return (
    `<${tag} class="${classes.filter(Boolean).join(' ')}"${attributes}>` +
    `<span class="level">LV ${card.level}</span>` +
    (selected ? '<span class="selected-badge">✓</span>' : '') +
    `<span class="card-art">${art(card.name, card.icon)}</span><b>${esc(card.name)}</b>` +
    `<span class="value">${values.join('')}</span>` +
    `<span class="card-description">${types.map((t) => EFFECTS[t]).join(' + ')}</span></${tag}>`
  );
}

// ---- Deck ------------------------------------------------------------------

export function collection() {
  show(
    'collection',
    head(
      'Your deck',
      'Choose 8 cards to take into battle. Attack, Shield and Heal each serve a different purpose.',
    ) +
      `<div class="deckbar"><b>Active deck · ${state.deck.length}/8</b>
        <button class="primary" data-action="auto-deck">Pick for me</button></div>
      <div class="card-grid">${state.cards
        .map((c) => cardHTML(c, 'toggle-deck', state.deck.includes(c.id)))
        .join('')}</div>`,
  );
}

function toggleDeck(id) {
  if (state.deck.includes(id)) state.deck = state.deck.filter((x) => x !== id);
  else if (state.deck.length < 8) state.deck.push(id);
  else return toast('Remove a card from your deck first.');
  save();
  collection();
}

function pickStrongestDeck() {
  state.deck = [...state.cards]
    .sort((a, b) => b.level - a.level)
    .slice(0, 8)
    .map((c) => c.id);
  save();
  collection();
  toast('Deck built with your strongest cards.');
}

// ---- Card book and model gallery -------------------------------------------

function book() {
  const sections = Object.keys(TYPE).map((type) => {
    const known = new Map();
    for (const card of state.cards) if (card.values[type]) known.set(card.name + card.level, card);
    return `<section class="book-section"><h3 class="legend-${type}">${typeIcon(type)} ${TYPE[type].label}</h3>
      <p class="sub">${EFFECTS[type]}</p>
      <div class="card-grid">${[...known.values()].map((c) => cardHTML(c, 'none')).join('')}</div></section>`;
  });
  show(
    'book',
    head('Card book', 'Discover everyday objects and their fused forms.') +
      `<button class="primary" data-action="gallery">Explore ${ASSETS.length} 3D models</button>${sections.join('')}`,
  );
}

function gallery() {
  const groups = [...new Set(ASSETS.map((a) => a.category))];
  const tile = (a) =>
    `<button class="asset-tile" data-action="inspect-model" data-id="${a.id}">${art(a.id)}<b>${a.label}</b></button>`;
  show(
    'book',
    head('3D asset collection', 'Select any model to turn it around and see its animation.') +
      groups
        .map(
          (group) => `<section class="book-section"><h3>${group}</h3><div class="gallery-grid">
            ${ASSETS.filter((a) => a.category === group)
              .map(tile)
              .join('')}</div></section>`,
        )
        .join('') +
      '<button class="text-button" data-action="book">Back to card book</button>',
  );
}

function inspectModel(id) {
  const asset = ASSETS.find((a) => a.id === id);
  if (!asset) return;
  show(
    'book',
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
  const pair = picked.map(ownedCard);
  const types = [...new Set(pair.flatMap((c) => Object.keys(c.values)))];
  let preview = null;
  try {
    preview = fuse(pair[0], pair[1], keep);
  } catch {}
  const slot = (card) =>
    `<div class="slot">${card ? cardHTML(card, 'fusion-select', true) : 'Select card'}</div>`;
  const hint = !preview
    ? 'Select two matching-level cards.'
    : state.cards.length <= 8
      ? 'Fusion will leave you short of 8 cards for battle.'
      : 'Both original cards are consumed.';
  const typeChoice =
    types.length > 2
      ? `<p class="sub">Choose two types to keep:</p><div class="type-choice">${types
          .map(
            (t) =>
              `<button class="chip ${keep.includes(t) ? 'on' : ''}" data-action="keep-type" data-id="${t}">${TYPE[t].label}</button>`,
          )
          .join('')}</div>`
      : '';
  show(
    'fusion',
    head('Fusion station', 'Pick two cards of the same level to make one stronger card. Maximum level 3.') +
      `<div class="fusion-slots">${slot(pair[0])}<span class="fusion-symbol">+</span>${slot(pair[1])}
        <span class="fusion-symbol">→</span>
        <div class="slot">${preview ? cardHTML(preview, 'none') : 'Fusion result'}</div></div>${typeChoice}
      <div class="fusion-actions"><span>${hint}</span>
        <button class="primary" data-action="do-fuse" ${preview ? '' : 'disabled'}>Fuse cards</button></div>
      <div class="card-grid">${state.cards
        .filter((c) => c.level < 3)
        .map((c) => cardHTML(c, 'fusion-select', picked.includes(c.id)))
        .join('')}</div>`,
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
  else if (keep.length < 2) keep.push(type);
  fusion();
}

function fusePicked() {
  let fused;
  try {
    fused = fuse(ownedCard(picked[0]), ownedCard(picked[1]), keep);
  } catch (error) {
    return toast(error.message);
  }
  state.cards = state.cards.filter((c) => !picked.includes(c.id)).concat(fused);
  state.deck = state.deck.filter((id) => !picked.includes(id));
  // The new card takes a freed deck slot first, then other spare cards fill the rest.
  for (const card of [fused, ...state.cards]) {
    if (state.deck.length < 8 && !state.deck.includes(card.id)) state.deck.push(card.id);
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

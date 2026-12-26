// The Adventure view. It opens at the last boss, and zooms out to the player at the start of a line of
// objects. Going forward brings them into focus one by one. adventure.css draws all of it from one
// number, --walked.
import { BOSSES, TYPES } from '../game/engine.js';
import { STEPS, newStreet, take, walk } from '../game/street.js';
import { bossNow, cardFor, save, state, today } from '../state.js';
import { art, model } from './assets.js';
import { EFFECTS } from './cards.js';
import { close, head, show } from './dialog.js';
import { $, toast, typeIcon } from './dom.js';
import { gain } from './hud.js';

const BOSS = BOSSES.find((boss) => boss.final).id;

// Every day has a new street. The first press after midnight only brings it up.
const isOver = () => state.street?.day !== today();

export function openStreet() {
  if (isOver()) state.street = newStreet(today());
  save();
  const { objects } = state.street;
  const dots = objects.map((_, i) => `<i style="${place(i + 0.35)}"></i><i style="${place(i + 0.65)}"></i>`);
  $('#streetLine').innerHTML = objects.map(objectButton).join('') + bossButton() + dots.join('');
  showPlace();
}

// How many steps something is from the start, and how far to the side: the line winds a little, so
// that no object hides the ones behind it.
const place = (steps) => `--i:${steps};--side:${Math.sin(steps * 0.8).toFixed(2)}`;

function objectButton(item, i) {
  const [type] = Object.keys(cardFor(item).values);
  return `<button class="art-beacon ${type}" style="${place(i)}" data-action="look">
    <span class="beacon-beam"></span><span class="beacon-orb">${art(item)}</span>
    <span class="beacon-label"><b>${item}</b><small></small></span></button>`;
}

function bossButton() {
  const { name, hp } = bossNow(BOSS);
  return `<button class="art-beacon boss-beacon" style="--i:${STEPS}" data-action="fight" data-id="${BOSS}">
    <span class="beacon-label"><b>${name}</b><small>Boss · ${hp} HP · Tap to raid</small></span></button>`;
}

// Moves the view to where the player stands. The button in front of them is the only one that works.
function showPlace() {
  const { objects, step, took } = state.street;
  $('#adventureWorld').style.setProperty('--walked', step);
  const buttons = document.querySelectorAll('#streetLine button');
  buttons.forEach((button, i) => (button.disabled = i !== step));
  objects.forEach((item, i) => {
    const [[type, points]] = Object.entries(cardFor(item).values);
    buttons[i].classList.toggle('taken', i === took);
    buttons[i].querySelector('small').innerHTML =
      i === took ? 'Taken today' : `${typeIcon(type)} ${TYPES[type]} · ${points}`;
  });
  $('#streetCount').textContent = step === STEPS ? 'You reached the boss' : `Object ${step + 1} of ${STEPS}`;
  $('#streetNote').textContent = took === null ? 'Take 1 object today' : `Taken today: ${objects[took]}`;
  $('#streetBack').disabled = step === 0;
  $('#streetForward').disabled = step === STEPS;
}

export function goAlong(steps) {
  if (isOver()) return openStreet();
  walk(state.street, steps);
  save();
  showPlace();
}

function look() {
  if (isOver()) return openStreet();
  const { objects, step, took } = state.street;
  if (took !== null) return toast(`You took ${objects[took]} today. Collect more on the city map.`);
  const item = objects[step];
  const [[type, points]] = Object.entries(cardFor(item).values);
  const effect = state.found[item]
    ? `You know this one. Taking it makes all your ${item} cards 1 point stronger.`
    : 'Use this card in battle, or fuse it with another level 1 card.';
  show(
    'object',
    head('Object discovered', 'You can take one object a day from this street.') +
      `<div class="collect-hero"><div class="card-art model-pickup">${model(item)}</div><h2>${item}</h2>
        <p class="legend-${type}">${typeIcon(type)} ${TYPES[type]} ${points} · Level 1</p>
        <p>${EFFECTS[type]}</p></div>
      <p class="sub">${effect}</p>
      <button class="primary full" data-action="claim">Take this one today</button>`,
    true,
  );
}

function claim() {
  const item = take(state.street); // the street of the open window, even if midnight has just passed
  close();
  if (item) gain(item);
  showPlace();
}

export const actions = {
  'street-forward': () => goAlong(1),
  'street-back': () => goAlong(-1),
  look,
  claim,
};

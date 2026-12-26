// Entry point: connects the screens, the city and the tutorial to the page.
import { fuse, makeCard } from './game/engine.js';
import { state, save, addCard, followOtherTabs, resetProgress, setSaveWarning } from './state.js';
import { actions as cardActions, cardHTML, clearFusion } from './ui/cards.js';
import { close, dialog } from './ui/dialog.js';
import { $, toast } from './ui/dom.js';
import { refreshHud } from './ui/hud.js';
import { actions as officeActions } from './ui/office.js';
import { abandonRaid, actions as raidActions } from './ui/raid.js';
import { actions as settingsActions, loadMapFile } from './ui/settings.js';
import { initTutorial } from './ui/tutorial.js';
import { actions as worldActions, press, release, releaseAll, restart, startWorld } from './ui/world.js';
import './ui/model-renderer.js';

const tutorial = initTutorial({
  getState: () => state,
  saveState: save,
  cardHTML,
  lock(on) {
    if (on) close();
    $('#app').inert = on;
  },
  finish(completed) {
    if (!state.tutorialReward) giveTutorialReward();
    state.tutorialReward = true;
    state.tutorialDone = true;
    delete state.tutorial;
    refreshHud();
    toast(
      completed
        ? 'Training complete! Twin Quill and Filter Coffee added.'
        : 'Welcome to Bangalore! Your starter cards are ready.',
    );
  },
});

function giveTutorialReward() {
  const quill = fuse(makeCard('Pen'), makeCard('Pencil'));
  state.cards.push(quill);
  const coffee = addCard('Filter coffee');
  // A player who has not touched their deck yet gets the new cards swapped in.
  if (state.wins || state.fusions || state.collected || state.deck.length !== 8) return;
  for (const [type, card] of [
    ['attack', quill],
    ['heal', coffee],
  ]) {
    const slot = state.deck.findIndex((id) => state.cards.find((c) => c.id === id)?.values[type]);
    if (slot >= 0) state.deck[slot] = card.id;
  }
}

const actions = {
  ...cardActions,
  ...officeActions,
  ...raidActions,
  ...settingsActions,
  ...worldActions,
  close,
  world: close,
  tutorial: () => tutorial.start(true),
  reset() {
    resetProgress();
    abandonRaid();
    clearFusion();
    restart();
    refreshHud();
    close();
    tutorial.start();
  },
};

document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-action]');
  if (button && !button.disabled) actions[button.dataset.action]?.(button.dataset.id);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  actions[e.target.dataset.submit]();
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'mapFile') return;
  const [file] = e.target.files;
  e.target.value = ''; // so that choosing the same file again counts as a change
  loadMapFile(file);
});

const STEPS = {
  arrowup: [0, -1],
  arrowdown: [0, 1],
  arrowleft: [-1, 0],
  arrowright: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
};
document.addEventListener('keydown', (e) => {
  if (tutorial.isOpen()) return;
  if (dialog.name) {
    if (e.key === 'Escape') close();
    return;
  }
  const step = STEPS[e.key.toLowerCase()];
  if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  press(step);
});
document.addEventListener('keyup', (e) => release(STEPS[e.key.toLowerCase()]));
addEventListener('blur', releaseAll);

setSaveWarning(() => {
  $('#saveNote').textContent = 'Progress is not being saved: this browser’s storage is full or blocked.';
});
followOtherTabs();
refreshHud();
startWorld(tutorial.isOpen);
if (!state.tutorialDone || state.tutorial) tutorial.start();

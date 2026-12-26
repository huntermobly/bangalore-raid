// Entry point: connects the page's buttons, keys and saved progress to the screens and the city.
import { state, followOtherTabs, resetProgress, setSaveWarning } from './state.js';
import { actions as adventureActions } from './ui/adventure.js';
import { actions as cardActions, clearFusion } from './ui/cards.js';
import { close, dialog } from './ui/dialog.js';
import { $ } from './ui/dom.js';
import { refreshHud } from './ui/hud.js';
import { actions as loginActions, login, startLogin } from './ui/login.js';
import { actions as officeActions } from './ui/office.js';
import { abandonRaid, actions as raidActions } from './ui/raid.js';
import { actions as settingsActions, loadMapFile } from './ui/settings.js';
import { actions as lessonActions, lesson, startLesson } from './ui/tutorial.js';
import { actions as worldActions, press, release, releaseAll, restart, startWorld } from './ui/world.js';
import './ui/model-renderer.js';

// A button names its action in data-action, and what it acts on in data-id.
const actions = {
  ...adventureActions,
  ...cardActions,
  ...lessonActions,
  ...loginActions,
  ...officeActions,
  ...raidActions,
  ...settingsActions,
  ...worldActions,
  close,
  world: close,
  reset() {
    resetProgress();
    abandonRaid();
    clearFusion();
    restart();
    startLesson();
  },
};

document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-action]');
  if (button && !button.disabled) actions[button.dataset.action](button.dataset.id);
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
  if (login.open || lesson.open) return;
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
startLogin(() => {
  followOtherTabs();
  refreshHud();
  startWorld();
  if (!state.tutorialDone || state.tutorial) startLesson();
});

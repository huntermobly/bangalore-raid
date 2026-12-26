// The one dialog window that every menu and raid uses.
import { $, refill } from './dom.js';

export const dialog = { name: '' }; // the open screen, or '' when none is open
const TAB_OF = { battle: 'bosses', gallery: 'book', model: 'book' }; // screens inside another tab
let scrolls = {}; // how far down each screen was, for coming back to it
let opener = null; // the button that opened the window: it gets the keyboard focus back

const markTab = (action) =>
  document
    .querySelectorAll('nav button')
    .forEach((b) => b.classList.toggle('navactive', b.dataset.action === action));

export const head = (title, subtitle = '') => `
  <div class="dialog-head">
    <div><h2 id="dialogTitle">${title}</h2>${subtitle && `<p class="sub">${subtitle}</p>`}</div>
    <button class="close" data-action="close" aria-label="Close">×</button>
  </div>`;

// Opens a screen, or draws it again if it is already open.
export function show(name, html, narrow = false) {
  const box = $('#dialog');
  if (dialog.name) scrolls[dialog.name] = box.scrollTop;
  else opener = document.activeElement;

  dialog.name = name;
  box.dataset.panel = name;
  box.classList.toggle('narrow', narrow);
  $('#modal').hidden = false;
  refill($('#dialogContent'), html);
  if (!box.contains(document.activeElement)) box.focus({ preventScroll: true });
  $('#app').inert = true;
  markTab(TAB_OF[name] || name);
  box.scrollTop = scrolls[name] || 0;
}

export function close() {
  dialog.name = '';
  scrolls = {};
  $('#modal').hidden = true;
  $('#dialogContent').replaceChildren(); // also stops a 3D model that is still turning
  $('#app').inert = false;
  markTab('world');
  opener?.focus({ preventScroll: true });
  opener = null;
}

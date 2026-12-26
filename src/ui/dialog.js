// The one dialog window that every menu and raid uses.
import { $ } from './dom.js';

export const dialog = { name: '' }; // the open screen, or '' when none is open
const NAV_FOR = { battle: 'bosses' };

const markNav = (action) =>
  document
    .querySelectorAll('nav button')
    .forEach((b) => b.classList.toggle('navactive', b.dataset.action === action));

export const head = (title, subtitle = '') => `
  <div class="dialog-head">
    <div><h2>${title}</h2>${subtitle ? `<p class="sub" style="margin-bottom:0">${subtitle}</p>` : ''}</div>
    <button class="close" data-action="close" aria-label="Close">×</button>
  </div>`;

// Re-rendering the open screen keeps its scroll position and keyboard focus.
export function show(name, html, narrow = false) {
  const box = $('#dialog');
  const same = dialog.name === name && !$('#modal').hidden;
  const scroll = same ? box.scrollTop : 0;
  const active = document.activeElement;
  const focused = same && box.contains(active) ? { ...active.dataset } : null;

  dialog.name = name;
  box.dataset.panel = name;
  box.classList.toggle('narrow', narrow);
  $('#dialogContent').innerHTML = html;
  $('#modal').hidden = false;
  $('#app').inert = true;
  markNav(NAV_FOR[name] || name);

  if (focused?.action) {
    const next = [...box.querySelectorAll('[data-action]')].find(
      (b) => b.dataset.action === focused.action && b.dataset.id === focused.id,
    );
    next?.focus({ preventScroll: true });
  }
  box.scrollTop = scroll;
}

export function close() {
  dialog.name = '';
  $('#modal').hidden = true;
  $('#app').inert = false;
  markNav('world');
}

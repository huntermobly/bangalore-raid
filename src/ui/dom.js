// Small helpers shared by every screen.
export const $ = (selector) => document.querySelector(selector);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ESCAPES[c]);

// Icons come from the SVG sprite in index.html, so they also show on systems without an emoji font.
export const icon = (name) => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const TYPE_ICONS = { attack: 'sword', shield: 'shield', heal: 'heart' };
export const typeIcon = (type) => icon(TYPE_ICONS[type]);

let toastTimer = 0;
export function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 2600);
}

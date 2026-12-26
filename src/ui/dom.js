// Small helpers shared by every screen.
export const $ = (selector) => document.querySelector(selector);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text) => String(text).replace(/[&<>"']/g, (c) => ESCAPES[c]);
export const capital = (text) => text[0].toUpperCase() + text.slice(1);

// Icons come from the SVG sprite in index.html, so they also show on systems without an emoji font.
export const icon = (name) => `<svg class="ico" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
const TYPE_ICONS = { attack: 'sword', shield: 'shield', heal: 'heart' };
export const typeIcon = (type) => icon(TYPE_ICONS[type]);

// Fills a box with new content. The keyboard focus stays on the same button if it is still there.
export function refill(box, html) {
  const { action, id } = box.contains(document.activeElement) ? document.activeElement.dataset : {};
  box.innerHTML = html;
  if (!action) return;
  const same = [...box.querySelectorAll('[data-action]')].find(
    (button) => button.dataset.action === action && button.dataset.id === id,
  );
  same?.focus({ preventScroll: true });
}

let toastTimer = 0;
export function toast(message) {
  const box = $('#toast');
  box.textContent = message;
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove('show'), 2600);
}

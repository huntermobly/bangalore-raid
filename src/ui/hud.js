// Header counters and the first-raid checklist.
import { $ } from './dom.js';
import { state, save } from '../state.js';

export function refreshHud() {
  $('#cardCount').textContent = $('#navCount').textContent = state.cards.length;
  $('#winCount').textContent = state.wins;
  const steps = [
    [`Collect 3 objects (${Math.min(state.collected, 3)}/3)`, state.collected >= 3],
    ['Fuse two cards', state.fusions > 0],
    ['Defeat a boss', state.wins > 0],
  ];
  const done = steps.filter(([, ok]) => ok).length;
  $('#missionNum').textContent = done + ' / 3';
  $('#missionBar').style.width = (done / 3) * 100 + '%';
  $('#missionSteps').innerHTML = steps
    .map(
      ([text, ok], i) =>
        `<div class="step ${ok ? 'done' : ''}"><span class="check">${ok ? '✓' : i + 1}</span>${text}</div>`,
    )
    .join('');
  save();
}

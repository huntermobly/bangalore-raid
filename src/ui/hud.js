// Header counters, the first-raid checklist, and collecting objects.
import { levelOf } from '../game/engine.js';
import { state, save, collect } from '../state.js';
import { $, toast } from './dom.js';

// Shows the current progress and saves it.
export function refreshHud() {
  $('#cardCount').textContent = $('#navCount').textContent = state.cards.length;
  $('#winCount').textContent = state.wins;
  const { level, xp, limit } = levelOf(state.xp);
  $('#levelText').textContent = `Level ${level}`;
  $('#xpText').textContent = `${xp} / ${limit} XP`;
  $('#xpBar').style.width = (xp / limit) * 100 + '%';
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

// Turns an object found in the city, the office or the Adventure street into a card.
export function gain(item, level = 1) {
  collect(item, level);
  refreshHud();
  const found = `${level > 1 ? `Gold! Level ${level} ` : ''}${item}`;
  toast(
    state.found[item] > 1
      ? `${found} again! All your ${item} cards are 1 point stronger.`
      : `${found} added to your collection.`,
  );
}
